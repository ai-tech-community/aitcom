import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
  requireHubOperator,
} from "@/server/api/trpc";
import { getPayloadClient } from "@/server/payload";
import {
  requireReadableCommunityBySlug,
  requireReadableContentOf,
} from "@/server/communities/content-access";
import { activeCommunityRole } from "@/server/communities/content-visibility-queries";
import { logActivity } from "@/server/agent/activity";
import { and, eq } from "drizzle-orm";
import type { db as Db } from "@/server/db";
import {
  communities,
  communityMemberships,
  notifications,
} from "@/server/db/schema";
import { awardXp, XP_AMOUNTS } from "@/lib/gamification";
import {
  mayGoWithoutWords,
  NEEDS_TEXT_MESSAGE,
  POST_MAX_LENGTH,
} from "@/lib/feed-post-rules";
import { MAX_PINS } from "@/lib/feed-sort";
import { loadCommunityActivity } from "@/server/communities/activity-feed";
import { loadHomeActivity } from "@/server/communities/home-activity";
import {
  decorateFeedPosts,
  loadImageViews,
  videoView,
  requireActiveFeedMember,
  requireFeedPoster,
  requireViewablePost,
} from "@/server/communities/feed-posts";
import {
  syncFeedPostCounters,
  toggleFeedPostLike,
} from "@/server/communities/feed-post-counters";
import { VIDEO_VISIBILITIES } from "@/lib/video-rules";
import { getVideoStorage } from "@/server/media/video-storage";
import { getObjectStorage } from "@/server/media/object-storage";
import { isModeratorRole } from "@/lib/communities/moderator-roles";
import {
  feedViewerFor,
  OUTSIDE_VIEWER,
  postVisibilityWhere,
} from "@/server/communities/post-visibility";
import { listReels } from "@/server/communities/reels";
import { REPORT_NOTE_MAX } from "@/lib/post-report-reasons";
import {
  listPostReports,
  REPORT_REASONS,
  reportPost,
  reviewReport,
} from "@/server/communities/post-reports";
import { communityModeratorIds } from "@/server/moderation/report-rules";
import {
  MAX_IMAGE_ALT_LENGTH,
  MAX_POST_IMAGES,
  claimFeedImages,
  cleanUpPostImages,
  loadImageAlts,
  imageIdsOf,
} from "@/server/communities/feed-images";

/**
 * The members a post's "@Name" mentions point at, by user id. The server
 * keeps only active members of the community whose name is in the text.
 */
const mentionIds = z.array(z.string().min(1).max(255)).max(MAX_POST_MENTIONS);

/**
 * A poll as its author sets it up: 2 to 4 answers (the post's text is the
 * question) and how many days it stays open. `pollFields` checks the rest.
 */
const pollChoice = z.object({
  options: z
    .array(z.string().max(MAX_POLL_OPTION_LENGTH))
    .min(MIN_POLL_OPTIONS)
    .max(MAX_POLL_OPTIONS),
  /** Null keeps the end of the poll being changed (edits only). */
  days: z
    .union(
      POLL_DAYS.map((days) => z.literal(days)) as [
        z.ZodLiteral<(typeof POLL_DAYS)[number]>,
        z.ZodLiteral<(typeof POLL_DAYS)[number]>,
        ...z.ZodLiteral<(typeof POLL_DAYS)[number]>[],
      ],
    )
    .nullable(),
});

/** Pictures as a member attaches them: their uploads and descriptions. */
const imageChoices = z
  .array(
    z.object({
      id: z.number().int().positive(),
      alt: z.string().max(MAX_IMAGE_ALT_LENGTH).default(""),
    }),
  )
  .min(1)
  .max(MAX_POST_IMAGES);
import {
  loadPostForMediaEdit,
  postDetailsUpdate,
  NO_VIDEO,
  requireWordsUnless,
  setPostMedia,
} from "@/server/communities/post-media";
import {
  NO_GIF,
  removedPostData,
} from "@/server/communities/post-media-fields";
import {
  releaseBatchLink,
  releaseEmptyGalleryPost,
} from "@/server/gallery/feed-post-link";
import { relationId } from "@/server/gallery/relation-id";
import { resolvePostTopic } from "@/server/communities/post-topics";
import { canBroadcast } from "@/server/communities/role-utils";
import {
  EVERYONE_CANDIDATE,
  findMentionCandidates,
  resolveMentions,
  loadMentionViews,
  notifyNewMentions,
} from "@/server/communities/post-mentions";
import { couldMeanEveryone, MAX_POST_MENTIONS } from "@/lib/post-mentions";
import {
  MAX_POLL_OPTION_LENGTH,
  MAX_POLL_OPTIONS,
  MIN_POLL_OPTIONS,
  POLL_DAYS,
} from "@/lib/poll-rules";
import {
  castPollVote,
  loadPollViews,
  pollFields,
} from "@/server/communities/post-polls";
import { getGiphyClient } from "@/server/giphy/giphy";
import { gifFields, giphyIdSchema, lookUpGif } from "@/server/giphy/gif-lookup";
import {
  CLOSED_MEMBER_CARD,
  loadMemberCards,
} from "@/server/members/member-card";
import { cleanUpPostVideoFiles } from "@/server/communities/post-video-files";
import {
  finishVideoPost,
  verifyCommentVideo,
  markGrantFinished,
  replacePostVideo,
  issueVideoUpload,
} from "@/server/communities/video-posts";

type Database = typeof Db;
type Payload = Awaited<ReturnType<typeof getPayloadClient>>;

/**
 * A community post and the caller's active role in its community, for the
 * reporting and moderation procedures. Only community posts can be
 * reported, so a missing post or a hub-wide one is NOT_FOUND, and so is a
 * post in a community whose content the caller may not read (ADR-0050).
 */
async function loadCommunityPostForCaller(
  database: Database,
  payload: Payload,
  postId: number,
  userId: string,
) {
  const post = await payload
    .findByID({ collection: "feed-posts", id: postId, depth: 0 })
    .catch(() => null);
  if (!post?.communityId) throw new TRPCError({ code: "NOT_FOUND" });
  await requireReadableContentOf(database, post.communityId, userId);
  const role = await activeCommunityRole(database, post.communityId, userId);
  return { post, viewer: feedViewerFor(userId, role ? { role } : null) };
}

/**
 * Where a moderator reviews a reported post: a video opens on its reel, a
 * text post on the community page.
 */
function reportedPostPath(
  communitySlug: string,
  post: { postId: number; isVideo: boolean },
): string {
  return post.isVideo
    ? `/communities/${communitySlug}/reels?v=${post.postId}`
    : `/communities/${communitySlug}`;
}

/** Tells the community's owners, admins and moderators a post was hidden. */
async function notifyPostReported(
  database: Database,
  input: { communityId: string; postId: number; isVideo: boolean },
) {
  const community = await database.query.communities.findFirst({
    where: eq(communities.id, input.communityId),
    columns: { slug: true, name: true },
  });
  if (!community) return;
  const moderators = await communityModeratorIds(database, input.communityId);
  if (moderators.length === 0) return;
  const path = reportedPostPath(community.slug, input);
  await database.insert(notifications).values(
    moderators.map((userId) => ({
      userId,
      type: "post_reported",
      title: "A post was reported",
      content: `A post in **${community.name}** was reported and is hidden until you review it. [Review it](${path}).`,
      communityId: input.communityId,
      metadata: { postId: input.postId, path },
    })),
  );
}

export const feedRouter = createTRPCRouter({
  // ── getFeed ─────────────────────────────────────────────────────────────────
  getFeed: protectedProcedure
    .input(
      z.object({
        communitySlug: z.string(),
        limit: z.number().min(1).max(50).default(20),
        cursor: z.object({ createdAt: z.string(), id: z.number() }).optional(),
        topicSlug: z.string().optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const community = await requireActiveFeedMember(
        ctx.db,
        input.communitySlug,
        ctx.session.user.id,
      );
      const payload = await getPayloadClient();

      const whereClause: Record<string, unknown> = {
        and: [
          { communityId: { equals: community.id } },
          { isDeleted: { not_equals: true } },
          postVisibilityWhere({
            userId: ctx.session.user.id,
            isMember: true,
            isModerator: isModeratorRole(community.role),
          }),
        ],
      };

      if (input.cursor) {
        (whereClause.and as unknown[]).push({
          or: [
            { createdAt: { less_than: input.cursor.createdAt } },
            {
              and: [
                { createdAt: { equals: input.cursor.createdAt } },
                { id: { less_than: input.cursor.id } },
              ],
            },
          ],
        });
      }

      if (input.topicSlug && input.topicSlug !== "all") {
        (whereClause.and as unknown[]).push({
          topicSlug: { equals: input.topicSlug },
        });
      }

      const { docs } = await payload.find({
        collection: "feed-posts",
        where: whereClause as Parameters<typeof payload.find>[0]["where"],
        // Pinned-first only on the unfiltered first page: the keyset cursor
        // compares (createdAt,id) only, so mixing -isPinned into paginated
        // sorts would duplicate old-but-pinned posts across "load more".
        sort:
          (!input.topicSlug || input.topicSlug === "all") && !input.cursor
            ? "-isPinned,-createdAt"
            : "-createdAt",
        limit: input.limit + 1,
        depth: 0,
      });

      const hasMore = docs.length > input.limit;
      const page = hasMore ? docs.slice(0, input.limit) : docs;
      const posts = await decorateFeedPosts(
        {
          database: ctx.db,
          payload,
          videoStorage: getVideoStorage,
          galleryStorage: getObjectStorage,
        },
        page,
        ctx.session.user.id,
      );
      const last = page.at(-1);
      const nextCursor =
        hasMore && last
          ? { createdAt: last.createdAt, id: last.id }
          : undefined;
      return { posts, nextCursor };
    }),

  // ── getActivity ─────────────────────────────────────────────────────────────
  /**
   * The community Overview: posts, forum threads, ideas, events, and joins
   * in one time-ordered stream, read from the content tables themselves.
   * Pinned posts ride on the first page. Members only, like getFeed.
   */
  getActivity: protectedProcedure
    .input(
      z.object({
        communitySlug: z.string(),
        limit: z.number().min(1).max(30).default(15),
        cursor: z.object({ at: z.string(), key: z.string() }).nullish(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const community = await requireActiveFeedMember(
        ctx.db,
        input.communitySlug,
        ctx.session.user.id,
      );
      return loadCommunityActivity({
        database: ctx.db,
        payload: await getPayloadClient(),
        community,
        viewerId: ctx.session.user.id,
        viewer: {
          userId: ctx.session.user.id,
          isMember: true,
          isModerator: isModeratorRole(community.role),
        },
        storage: getVideoStorage,
        galleryStorage: getObjectStorage,
        cursor: input.cursor ?? null,
        limit: input.limit,
      });
    }),

  // ── getHomeActivity ─────────────────────────────────────────────────────────
  /**
   * Home's "From your communities": the Overview stream across every
   * community the viewer is an active member of, each item labelled with
   * its community. Same cursor as getActivity; no pinned posts.
   */
  getHomeActivity: protectedProcedure
    .input(
      z.object({
        limit: z.number().min(1).max(30).default(15),
        cursor: z.object({ at: z.string(), key: z.string() }).nullish(),
      }),
    )
    .query(async ({ ctx, input }) =>
      loadHomeActivity({
        database: ctx.db,
        payload: await getPayloadClient(),
        userId: ctx.session.user.id,
        storage: getVideoStorage,
        galleryStorage: getObjectStorage,
        cursor: input.cursor ?? null,
        limit: input.limit,
      }),
    ),

  // ── getReels ────────────────────────────────────────────────────────────────
  /**
   * A community's videos for Reels mode. In a community whose content is
   * public, signed-out visitors see public, non-hidden videos; members see
   * what the member feed shows. A deep link the viewer may not open comes
   * back as a notice, not a video.
   */
  getReels: publicProcedure
    .input(
      z.object({
        communitySlug: z.string(),
        limit: z.number().int().min(1).max(20).default(8),
        cursor: z
          .object({ createdAt: z.string().datetime(), id: z.number().int() })
          .nullish(),
        startAtPostId: z.number().int().positive().nullish(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session?.user?.id ?? null;
      // A post's "public" visibility only widens access where the
      // community's content is public (ADR-0050): an outsider of a
      // members-only community gets NOT_FOUND, not its public videos.
      const community = await requireReadableCommunityBySlug(
        ctx.db,
        input.communitySlug,
        userId,
      );
      const role = await activeCommunityRole(ctx.db, community.id, userId);
      const viewer = userId
        ? feedViewerFor(userId, role ? { role } : null)
        : OUTSIDE_VIEWER;
      return listReels(
        {
          database: ctx.db,
          payload: await getPayloadClient(),
          storage: getVideoStorage,
          galleryStorage: getObjectStorage,
        },
        {
          community,
          viewer,
          cursor: input.cursor ?? null,
          startAtPostId: input.startAtPostId ?? null,
          limit: input.limit,
        },
      );
    }),

  // ── createPost ──────────────────────────────────────────────────────────────
  createPost: protectedProcedure
    .input(
      z
        .object({
          communitySlug: z.string(),
          /** May be empty with a GIF or described pictures (`mayGoWithoutWords`). */
          content: z.string().max(POST_MAX_LENGTH),
          /** The member's own feed post images, from `/api/upload`. */
          images: imageChoices.optional(),
          /** A GIF picked from `gifs.search`; a post has pictures or a GIF. */
          gifId: giphyIdSchema.optional(),
          topicSlug: z.string().optional(),
          mentions: mentionIds.optional(),
          /** A poll; the post's text is its question. */
          poll: pollChoice.optional(),
        })
        .refine(
          (v) =>
            [v.images, v.gifId, v.poll].filter((m) => m !== undefined).length <=
            1,
          { message: "A post has pictures, a GIF or a poll, only one." },
        )
        .refine(
          (v) =>
            v.content.trim() !== "" ||
            mayGoWithoutWords({
              gif: v.gifId !== undefined,
              pictureAlts: v.images?.map((image) => image.alt),
            }),
          { message: NEEDS_TEXT_MESSAGE },
        ),
    )
    .mutation(async ({ ctx, input }) => {
      const community = await requireFeedPoster(
        ctx.db,
        input.communitySlug,
        ctx.session.user.id,
      );

      const payload = await getPayloadClient();
      const userName = ctx.session.user.name ?? "member";
      const images = input.images
        ? await claimFeedImages(payload, {
            images: input.images,
            userId: ctx.session.user.id,
          })
        : [];
      const gif =
        input.gifId === undefined
          ? null
          : await lookUpGif(getGiphyClient, input.gifId);

      const post = await payload.create({
        collection: "feed-posts",
        data: {
          content: input.content,
          mentions: await resolveMentions(ctx.db, {
            communityId: community.id,
            content: input.content,
            userIds: input.mentions ?? [],
          }),
          images: images.map((image) => image.id),
          ...(gif ? { gif: gifFields(gif) } : {}),
          ...(input.poll ? { poll: pollFields(input.poll, new Date()) } : {}),
          authorId: ctx.session.user.id,
          authorName: userName,
          communityId: community.id,
          likeCount: 0,
          commentCount: 0,
          topicSlug: await resolvePostTopic(
            payload,
            community.id,
            input.topicSlug,
          ),
          visibility: "community",
        },
      });

      await awardXp(ctx.db, ctx.session.user.id, XP_AMOUNTS.FEED_POST_CREATE);

      await logActivity(ctx.db, {
        actorId: ctx.session.user.id,
        actorType: "member",
        action: "feed.post_created",
        targetType: "feed-posts",
        targetId: String(post.id),
        communityId: community.id,
        metadata: { communityId: community.id },
      });

      return post;
    }),

  // ── createVideoUpload ───────────────────────────────────────────────────────
  createVideoUpload: protectedProcedure
    .input(
      z.object({
        communitySlug: z.string(),
        visibility: z.enum(VIDEO_VISIBILITIES),
        commentPostId: z.number().int().positive().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      if (input.commentPostId !== undefined) {
        const payload = await getPayloadClient();
        const userId = ctx.session.user.id;
        const { post } = await requireViewablePost(
          ctx.db,
          payload,
          input.commentPostId,
          userId,
          { requireMembership: true },
        );
        if (!post.communityId) throw new TRPCError({ code: "NOT_FOUND" });
        return issueVideoUpload(
          { payload, storage: getVideoStorage() },
          {
            userId,
            communityId: post.communityId,
            visibility: "community",
            commentPostId: post.id,
          },
        );
      }
      const community = await requireFeedPoster(
        ctx.db,
        input.communitySlug,
        ctx.session.user.id,
      );
      return issueVideoUpload(
        { payload: await getPayloadClient(), storage: getVideoStorage() },
        {
          userId: ctx.session.user.id,
          communityId: community.id,
          visibility: input.visibility,
        },
      );
    }),

  // ── finishVideoPost ─────────────────────────────────────────────────────────
  finishVideoPost: protectedProcedure
    .input(
      z.object({
        communitySlug: z.string(),
        uploadId: z.string().uuid(),
        caption: z.string().trim().min(1).max(POST_MAX_LENGTH),
        topicSlug: z.string().optional(),
        mentions: mentionIds.optional(),
        durationSeconds: z.number().positive(),
        width: z.number().int().positive(),
        height: z.number().int().positive(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const community = await requireFeedPoster(
        ctx.db,
        input.communitySlug,
        ctx.session.user.id,
      );
      const post = await finishVideoPost(
        { payload: await getPayloadClient(), storage: getVideoStorage() },
        {
          userId: ctx.session.user.id,
          authorName: ctx.session.user.name ?? "member",
          communityId: community.id,
          uploadId: input.uploadId,
          caption: input.caption,
          mentions: await resolveMentions(ctx.db, {
            communityId: community.id,
            content: input.caption,
            userIds: input.mentions ?? [],
          }),
          topicSlug: await resolvePostTopic(
            await getPayloadClient(),
            community.id,
            input.topicSlug,
          ),
          durationSeconds: input.durationSeconds,
          width: input.width,
          height: input.height,
        },
      );
      await awardXp(ctx.db, ctx.session.user.id, XP_AMOUNTS.FEED_POST_CREATE);
      await logActivity(ctx.db, {
        actorId: ctx.session.user.id,
        actorType: "member",
        action: "feed.post_created",
        targetType: "feed-posts",
        targetId: String(post.id),
        communityId: community.id,
        metadata: { communityId: community.id, video: true },
      });
      return post;
    }),

  // ── mentionCandidates ───────────────────────────────────────────────────────
  /**
   * Members the post editor offers after "@": the community's active
   * members whose name has the typed text, not the caller. Members can
   * see the community's member list already, so this shows nothing new.
   * Those who may announce to the community (`canBroadcast`) are also
   * offered "@everyone", last.
   */
  mentionCandidates: protectedProcedure
    .input(
      z.object({
        communitySlug: z.string(),
        query: z.string().max(50).default(""),
      }),
    )
    .query(async ({ ctx, input }) => {
      const community = await requireActiveFeedMember(
        ctx.db,
        input.communitySlug,
        ctx.session.user.id,
      );
      const members = await findMentionCandidates(ctx.db, {
        communityId: community.id,
        authorId: ctx.session.user.id,
        query: input.query,
        limit: 8,
      });
      // "@everyone" last, never the first pick, for those who may announce.
      return canBroadcast(community.role) && couldMeanEveryone(input.query)
        ? [...members, EVERYONE_CANDIDATE]
        : members;
    }),

  // ── editPost ────────────────────────────────────────────────────────────────
  /**
   * The author edits a post's text and, optionally, its media: keep it,
   * remove it, or set an image (which replaces a video). Changing media is
   * posting new content, so it needs the same right as posting; the media
   * rules live in `setPostMedia`. Putting a new video on the post is
   * `replacePostVideo`. A gallery post's media never changes; its text may
   * be emptied.
   */
  editPost: protectedProcedure
    .input(
      z.object({
        postId: z.number(),
        communitySlug: z.string(),
        /** May be empty when the post may go without words (`mayGoWithoutWords`). */
        content: z.string().max(POST_MAX_LENGTH),
        media: z
          .discriminatedUnion("kind", [
            z.object({ kind: z.literal("keep") }),
            z.object({ kind: z.literal("none") }),
            z.object({ kind: z.literal("images"), images: imageChoices }),
            z.object({
              kind: z.literal("gif"),
              giphyId: giphyIdSchema,
            }),
            z.object({ kind: z.literal("poll"), poll: pollChoice }),
          ])
          .default({ kind: "keep" }),
        /** Move the post to another of its community's topics. */
        topicSlug: z.string().max(100).optional(),
        /** Take the link preview off the post (true) or put it back. */
        linkPreviewHidden: z.boolean().optional(),
        /**
         * Members the edited text mentions. Mentions already on the post
         * stay while their names are in the text, given here or not.
         */
        mentions: mentionIds.optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const payload = await getPayloadClient();
      // The id only: the stored post carries the video's storage keys.
      if (input.media.kind !== "keep") {
        const community = await requireFeedPoster(
          ctx.db,
          input.communitySlug,
          ctx.session.user.id,
        );
        await setPostMedia(
          {
            payload,
            getStorage: getVideoStorage,
            getGiphy: getGiphyClient,
          },
          {
            postId: input.postId,
            userId: ctx.session.user.id,
            communityId: community.id,
            content: input.content,
            mentions:
              input.mentions === undefined
                ? undefined
                : await resolveMentions(ctx.db, {
                    communityId: community.id,
                    content: input.content,
                    userIds: input.mentions,
                  }),
            media: input.media,
            details: {
              topicSlug:
                input.topicSlug === undefined
                  ? undefined
                  : await resolvePostTopic(
                      payload,
                      community.id,
                      input.topicSlug,
                    ),
              linkPreviewHidden: input.linkPreviewHidden,
            },
          },
        );
        return { id: input.postId };
      }

      const post = await payload.findByID({
        collection: "feed-posts",
        id: input.postId,
        depth: 0,
      });

      if (!post || post.isDeleted) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      if (post.authorId !== ctx.session.user.id) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      // Without words, the post's own GIF, described pictures or gallery
      // batch must say it.
      if (!input.content.trim()) {
        requireWordsUnless(input.content, {
          gif: Boolean(post.gif?.giphyId),
          gallery: post.galleryBatch != null,
          pictureAlts: await loadImageAlts(payload, post),
        });
      }
      // Moving a post or hiding its preview changes what the community
      // sees, like media: it needs the right to post, and a post under
      // review stays as it is until a moderator has looked.
      if (
        input.topicSlug !== undefined ||
        input.linkPreviewHidden !== undefined
      ) {
        const community = await requireFeedPoster(
          ctx.db,
          input.communitySlug,
          ctx.session.user.id,
        );
        await loadPostForMediaEdit(payload, {
          postId: post.id,
          userId: ctx.session.user.id,
          communityId: community.id,
        });
      }

      const topicSlug =
        input.topicSlug === undefined || !post.communityId
          ? undefined
          : await resolvePostTopic(payload, post.communityId, input.topicSlug);
      const mentions =
        input.mentions === undefined || !post.communityId
          ? undefined
          : await resolveMentions(ctx.db, {
              communityId: post.communityId,
              content: input.content,
              userIds: input.mentions,
            });
      await payload.update({
        collection: "feed-posts",
        id: input.postId,
        data: {
          content: input.content,
          ...(mentions ? { mentions } : {}),
          ...postDetailsUpdate(post, {
            topicSlug,
            linkPreviewHidden: input.linkPreviewHidden,
          }),
          isEdited: true,
          editedAt: new Date().toISOString(),
        },
      });
      // A gallery post left without words shows only its batch: once the
      // batch has no ready item left it would be an empty card, so it goes
      // (its claim re-checks the stored text and items at write time).
      const batchId = relationId(post.galleryBatch);
      if (batchId !== null && !input.content.trim()) {
        try {
          await releaseEmptyGalleryPost({ payload }, batchId);
        } catch (error) {
          // The edit is saved; a card left showing nothing is logged.
          console.error(
            "[feed.editPost] removing an emptied gallery post failed",
            { postId: post.id, batchId, error },
          );
        }
      }
      return { id: post.id };
    }),

  // ── replacePostVideo ────────────────────────────────────────────────────────
  /**
   * The author puts a newly uploaded video on an existing post (replacing
   * its image or video), with the edited caption. Upload first with
   * `createVideoUpload` for the post's own visibility.
   */
  replacePostVideo: protectedProcedure
    .input(
      z.object({
        postId: z.number(),
        communitySlug: z.string(),
        uploadId: z.string().uuid(),
        caption: z.string().trim().min(1).max(POST_MAX_LENGTH),
        durationSeconds: z.number().positive(),
        width: z.number().int().positive(),
        height: z.number().int().positive(),
        /** Topic and preview changes made in the same edit. */
        topicSlug: z.string().max(100).optional(),
        linkPreviewHidden: z.boolean().optional(),
        /** As in `editPost`. */
        mentions: mentionIds.optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const community = await requireFeedPoster(
        ctx.db,
        input.communitySlug,
        ctx.session.user.id,
      );
      return replacePostVideo(
        { payload: await getPayloadClient(), storage: getVideoStorage() },
        {
          userId: ctx.session.user.id,
          communityId: community.id,
          postId: input.postId,
          uploadId: input.uploadId,
          caption: input.caption,
          mentions:
            input.mentions === undefined
              ? undefined
              : await resolveMentions(ctx.db, {
                  communityId: community.id,
                  content: input.caption,
                  userIds: input.mentions,
                }),
          durationSeconds: input.durationSeconds,
          width: input.width,
          height: input.height,
          details: {
            topicSlug:
              input.topicSlug === undefined
                ? undefined
                : await resolvePostTopic(
                    await getPayloadClient(),
                    community.id,
                    input.topicSlug,
                  ),
            linkPreviewHidden: input.linkPreviewHidden,
          },
        },
      );
    }),

  // ── deletePost ──────────────────────────────────────────────────────────────
  deletePost: protectedProcedure
    .input(z.object({ postId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const payload = await getPayloadClient();

      const post = await payload.findByID({
        collection: "feed-posts",
        id: input.postId,
        depth: 0,
      });

      if (!post || post.isDeleted) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const isAuthor = post.authorId === ctx.session.user.id;
      let canDelete = isAuthor;

      if (!canDelete && post.communityId) {
        const membership = await ctx.db.query.communityMemberships.findFirst({
          where: and(
            eq(communityMemberships.communityId, post.communityId),
            eq(communityMemberships.userId, ctx.session.user.id),
            eq(communityMemberships.status, "active"),
          ),
        });
        if (
          membership &&
          (membership.role === "owner" ||
            membership.role === "admin" ||
            membership.role === "moderator")
        ) {
          canDelete = true;
        }
      }

      if (!canDelete) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      // A gallery post lets go of its batch, and the batch of the post; the
      // items stay in the gallery.
      const batchId = relationId(post.galleryBatch);
      await payload.update({
        collection: "feed-posts",
        id: input.postId,
        data: removedPostData(),
      });
      if (batchId !== null) {
        await releaseBatchLink({ payload }, { batchId, postId: post.id });
      }
      // Best effort: the post is already gone, so a storage failure is logged
      // rather than surfaced.
      await cleanUpPostVideoFiles(getVideoStorage, post, {
        context: "feed.deletePost",
      });
      await cleanUpPostImages(payload, post, [], {
        context: "feed.deletePost",
      });
      // The id only: the stored post carries the video's storage keys.
      return { id: post.id };
    }),

  // ── pinPost ─────────────────────────────────────────────────────────────────
  pinPost: protectedProcedure
    .input(z.object({ postId: z.number(), isPinned: z.boolean() }))
    .mutation(async ({ ctx, input }) => {
      const payload = await getPayloadClient();
      const post = await payload.findByID({
        collection: "feed-posts",
        id: input.postId,
        depth: 0,
      });
      if (!post || post.isDeleted) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Post not found" });
      }

      if (post.communityId) {
        const membership = await ctx.db.query.communityMemberships.findFirst({
          where: and(
            eq(communityMemberships.communityId, post.communityId),
            eq(communityMemberships.userId, ctx.session.user.id),
            eq(communityMemberships.status, "active"),
          ),
        });
        if (
          !membership ||
          (membership.role !== "owner" &&
            membership.role !== "admin" &&
            membership.role !== "moderator")
        ) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Only moderators can pin posts",
          });
        }
      } else {
        // Hub-wide post (communityId null): pinning is a platform-level action,
        // restricted to a root-Hub operator — never any signed-in member.
        await requireHubOperator({ db: ctx.db, session: ctx.session });
      }

      if (input.isPinned) {
        const { totalDocs } = await payload.find({
          collection: "feed-posts",
          where: {
            and: [
              { communityId: { equals: post.communityId } },
              { isPinned: { equals: true } },
              { isDeleted: { not_equals: true } },
            ],
          },
          limit: 0,
          depth: 0,
        });
        if (totalDocs >= MAX_PINS) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "PIN_CAP_REACHED",
          });
        }
      }

      await payload.update({
        collection: "feed-posts",
        id: input.postId,
        data: { isPinned: input.isPinned },
      });
      return { ok: true };
    }),

  // ── toggleLike ──────────────────────────────────────────────────────────────
  toggleLike: protectedProcedure
    .input(z.object({ postId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const payload = await getPayloadClient();
      const userId = ctx.session.user.id;

      // Only an active member who can see the post may like it.
      const { post } = await requireViewablePost(
        ctx.db,
        payload,
        input.postId,
        userId,
        { requireMembership: true },
      );

      const { liked, likeCount } = await toggleFeedPostLike(
        payload,
        input.postId,
        userId,
      );

      // Award XP to post author (only if author is different from liker)
      if (liked && post.authorId && post.authorId !== userId) {
        await awardXp(ctx.db, post.authorId, XP_AMOUNTS.FEED_RECEIVE_LIKE);
      }

      // The new count lets a list update this one post in place.
      return { liked, likeCount };
    }),

  // ── votePoll ────────────────────────────────────────────────────────────────
  /**
   * An active member who can see a post votes on its poll, changes their
   * vote (another `optionId`) or takes it back (null) while it is open.
   * Returns the poll as the feed shows it, with the new counts.
   */
  votePoll: protectedProcedure
    .input(
      z.object({
        postId: z.number(),
        optionId: z.string().min(1).max(255).nullable(),
        commentId: z.number().int().positive().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const payload = await getPayloadClient();
      const userId = ctx.session.user.id;
      const { post } = await requireViewablePost(
        ctx.db,
        payload,
        input.postId,
        userId,
        { requireMembership: true },
      );
      if (input.commentId !== undefined) {
        const comment = await payload.findByID({
          collection: "feed-comments",
          id: input.commentId,
          depth: 0,
        });
        if (
          !comment ||
          comment.isDeleted ||
          relationId(comment.post) !== post.id
        )
          throw new TRPCError({ code: "NOT_FOUND" });
        await castPollVote(
          ctx.db,
          comment,
          { userId, optionId: input.optionId },
          "comment",
        );
        return (
          await loadPollViews(ctx.db, [comment], userId, new Date(), "comment")
        )(comment);
      }
      await castPollVote(ctx.db, post, { userId, optionId: input.optionId });
      return (await loadPollViews(ctx.db, [post], userId))(post);
    }),

  // ── getComments ─────────────────────────────────────────────────────────────
  getComments: protectedProcedure
    .input(
      z.object({
        postId: z.number(),
        limit: z.number().min(1).max(200).default(50),
      }),
    )
    .query(async ({ ctx, input }) => {
      const payload = await getPayloadClient();
      // A post's comments follow the post's visibility.
      await requireViewablePost(
        ctx.db,
        payload,
        input.postId,
        ctx.session.user.id,
      );

      const { docs } = await payload.find({
        collection: "feed-comments",
        where: {
          and: [
            { post: { equals: input.postId } },
            { isDeleted: { not_equals: true } },
          ],
        },
        sort: "createdAt",
        limit: input.limit,
        depth: 0,
      });

      const authors = await loadMemberCards(
        ctx.db,
        docs.map((comment) => comment.authorId),
        ctx.session.user.id,
      );
      const [pictures, mentionsOf, pollOf] = await Promise.all([
        loadImageViews(payload, docs),
        loadMentionViews(ctx.db, docs),
        loadPollViews(ctx.db, docs, ctx.session.user.id, new Date(), "comment"),
      ]);
      return Promise.all(
        docs.map(async (comment) => ({
          ...comment,
          images: imageIdsOf(comment).flatMap((id) => pictures.get(id) ?? []),
          mentions: mentionsOf(comment),
          poll: pollOf(comment),
          video: await videoView(
            { ...comment, visibility: "community" },
            getVideoStorage,
          ),
          authorImage: authors.get(comment.authorId)?.image ?? null,
          authorCard: authors.get(comment.authorId)?.card ?? CLOSED_MEMBER_CARD,
        })),
      );
    }),

  // ── addComment ──────────────────────────────────────────────────────────────
  addComment: protectedProcedure
    .input(
      z
        .object({
          postId: z.number(),
          content: z.string().trim().max(1000),
          images: imageChoices.optional(),
          gifId: giphyIdSchema.optional(),
          poll: pollChoice.optional(),
          mentions: mentionIds.optional(),
          video: z
            .object({
              uploadId: z.string().uuid(),
              durationSeconds: z.number().positive(),
              width: z.number().int().positive(),
              height: z.number().int().positive(),
            })
            .optional(),
        })
        .refine(
          (v) =>
            [v.images, v.gifId, v.poll, v.video].filter(Boolean).length <= 1,
          { message: "Choose one attachment kind." },
        )
        .refine(
          (v) =>
            !!v.content ||
            mayGoWithoutWords({
              gif: !!v.gifId,
              pictureAlts: v.images?.map((image) => image.alt),
            }),
          { message: NEEDS_TEXT_MESSAGE },
        ),
    )
    .mutation(async ({ ctx, input }) => {
      const payload = await getPayloadClient();

      // Only an active member who can see the post may comment on it.
      const { post } = await requireViewablePost(
        ctx.db,
        payload,
        input.postId,
        ctx.session.user.id,
        { requireMembership: true },
      );

      const userName = ctx.session.user.name ?? "member";

      const userId = ctx.session.user.id;
      const images = input.images
        ? await claimFeedImages(payload, {
            images: input.images,
            userId,
            purpose: "feed-comment",
          })
        : [];
      const gif = input.gifId
        ? await lookUpGif(getGiphyClient, input.gifId)
        : null;
      const checkedVideo =
        input.video && post.communityId
          ? await verifyCommentVideo(
              { payload, storage: getVideoStorage() },
              {
                userId,
                communityId: post.communityId,
                commentPostId: post.id,
                ...input.video,
              },
            )
          : null;
      const comment = await payload.create({
        collection: "feed-comments",
        depth: 0,
        data: {
          post: input.postId,
          ...(images.length ? { images: images.map((image) => image.id) } : {}),
          ...(gif ? { gif: gifFields(gif) } : {}),
          ...(input.poll ? { poll: pollFields(input.poll, new Date()) } : {}),
          ...(checkedVideo ? { video: checkedVideo.video } : {}),
          ...(post.communityId && input.mentions?.length
            ? {
                mentions: await resolveMentions(ctx.db, {
                  communityId: post.communityId,
                  content: input.content,
                  userIds: input.mentions,
                }),
              }
            : {}),
          content: input.content,
          authorId: ctx.session.user.id,
          authorName: userName,
          communityId: post.communityId,
        },
      });
      if (checkedVideo) {
        await markGrantFinished(
          { payload, storage: getVideoStorage() },
          checkedVideo.grantId,
          new Date(),
        ).catch((error: unknown) => {
          // The comment owns these files. The grant sweep can close it later.
          console.error(
            "[feed.addComment] closing the video grant failed",
            error,
          );
        });
      }
      await syncFeedPostCounters(payload, input.postId);

      if (input.mentions?.length) {
        try {
          await notifyNewMentions(
            ctx.db,
            {
              ...post,
              authorId: userId,
              authorName: userName,
              mentions: comment.mentions,
            },
            comment.id,
          );
        } catch (error) {
          console.error("[feed.addComment] mention notification failed", error);
        }
      }

      // Award XP: commenter gets FEED_COMMENT_CREATE, post author gets FEED_RECEIVE_COMMENT
      await awardXp(
        ctx.db,
        ctx.session.user.id,
        XP_AMOUNTS.FEED_COMMENT_CREATE,
      );
      if (post.authorId && post.authorId !== ctx.session.user.id) {
        await awardXp(ctx.db, post.authorId, XP_AMOUNTS.FEED_RECEIVE_COMMENT);
      }

      await logActivity(ctx.db, {
        actorId: ctx.session.user.id,
        actorType: "member",
        action: "feed.comment_created",
        targetType: "feed-comments",
        targetId: String(comment.id),
        communityId: post.communityId ?? undefined,
        recipientId: post.authorId ?? undefined,
        metadata: { postId: input.postId },
      });

      return { ...comment, video: undefined };
    }),

  // ── editComment ─────────────────────────────────────────────────────────────
  editComment: protectedProcedure
    .input(
      z.object({
        commentId: z.number(),
        content: z.string().min(1).max(1000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const payload = await getPayloadClient();

      const comment = await payload.findByID({
        collection: "feed-comments",
        id: input.commentId,
        depth: 0,
      });

      if (!comment || comment.isDeleted) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }
      if (comment.authorId !== ctx.session.user.id) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      const updated = await payload.update({
        collection: "feed-comments",
        depth: 0,
        id: input.commentId,
        data: {
          content: input.content,
          isEdited: true,
          editedAt: new Date().toISOString(),
        },
      });
      return { ...updated, video: undefined };
    }),

  // ── deleteComment ───────────────────────────────────────────────────────────
  deleteComment: protectedProcedure
    .input(z.object({ commentId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const payload = await getPayloadClient();

      const comment = await payload.findByID({
        collection: "feed-comments",
        id: input.commentId,
        depth: 0,
      });

      if (!comment || comment.isDeleted) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      const isAuthor = comment.authorId === ctx.session.user.id;
      let canDelete = isAuthor;

      if (!canDelete && comment.communityId) {
        const membership = await ctx.db.query.communityMemberships.findFirst({
          where: and(
            eq(communityMemberships.communityId, comment.communityId),
            eq(communityMemberships.userId, ctx.session.user.id),
            eq(communityMemberships.status, "active"),
          ),
        });
        if (
          membership &&
          (membership.role === "owner" ||
            membership.role === "admin" ||
            membership.role === "moderator")
        ) {
          canDelete = true;
        }
      }

      if (!canDelete) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }

      // Soft-delete, then resync the parent post's commentCount
      await payload.update({
        collection: "feed-comments",
        id: input.commentId,
        data: {
          isDeleted: true,
          content: "",
          authorName: "",
          mentions: [],
          images: [],
          gif: NO_GIF,
          video: NO_VIDEO,
          poll: { options: [], closesAt: null },
        },
      });

      await cleanUpPostImages(payload, comment, [], {
        context: "feed.deleteComment",
        purpose: "feed-comment",
      });
      await cleanUpPostVideoFiles(getVideoStorage, comment, {
        context: "feed.deleteComment",
      });
      const postId =
        typeof comment.post === "object" ? comment.post.id : comment.post;
      if (postId) await syncFeedPostCounters(payload, postId);

      return { deleted: true };
    }),

  // ── reportPost ──────────────────────────────────────────────────────────────
  reportPost: protectedProcedure
    .input(
      z.object({
        postId: z.number(),
        reason: z.enum(REPORT_REASONS),
        note: z.string().max(REPORT_NOTE_MAX).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const payload = await getPayloadClient();
      const { viewer } = await loadCommunityPostForCaller(
        ctx.db,
        payload,
        input.postId,
        ctx.session.user.id,
      );
      return reportPost(
        {
          payload,
          storage: getVideoStorage,
          notifyModerators: (args) => notifyPostReported(ctx.db, args),
        },
        {
          postId: input.postId,
          reporterId: ctx.session.user.id,
          reason: input.reason,
          note: input.note ?? "",
          viewer,
        },
      );
    }),

  // ── getPostReports ──────────────────────────────────────────────────────────
  /** Why a hidden post was reported, for the community's moderators only. */
  getPostReports: protectedProcedure
    .input(z.object({ postId: z.number() }))
    .query(async ({ ctx, input }) => {
      const payload = await getPayloadClient();
      const { post, viewer } = await loadCommunityPostForCaller(
        ctx.db,
        payload,
        input.postId,
        ctx.session.user.id,
      );
      // Moderators first, so no one else can probe whether a post exists.
      if (!viewer.isModerator) throw new TRPCError({ code: "FORBIDDEN" });
      if (post.isDeleted) throw new TRPCError({ code: "NOT_FOUND" });
      return listPostReports(payload, post.id);
    }),

  // ── reviewReport ────────────────────────────────────────────────────────────
  reviewReport: protectedProcedure
    .input(
      z.object({ postId: z.number(), action: z.enum(["restore", "remove"]) }),
    )
    .mutation(async ({ ctx, input }) => {
      const payload = await getPayloadClient();
      const { viewer } = await loadCommunityPostForCaller(
        ctx.db,
        payload,
        input.postId,
        ctx.session.user.id,
      );
      if (!viewer.isModerator) throw new TRPCError({ code: "FORBIDDEN" });
      await reviewReport(
        {
          payload,
          storage: getVideoStorage,
          galleryStorage: getObjectStorage,
          notifyModerators: async () => undefined,
        },
        input,
      );
      return { ok: true };
    }),
});
