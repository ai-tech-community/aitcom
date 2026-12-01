import {
  feedAttachmentFields,
  validateFeedContent,
} from "./feed-attachment-fields";
import type { CollectionConfig } from "payload";

import { POST_MAX_LENGTH } from "@/lib/feed-post-rules";
import { VIDEO_VISIBILITIES, VIDEO_VISIBILITY_LABELS } from "@/lib/video-rules";
import { feedPostImageUrlBeforeChange } from "@/server/communities/feed-post-image-url-hook";
import { feedPostAnnouncementAfterChange } from "@/server/communities/post-announcements";
import {
  feedPostMentionsAfterChange,
  feedPostMentionsBeforeChange,
} from "@/server/communities/post-mentions";
import { linkPreviewBeforeChange } from "@/server/link-preview/link-preview-hook";

export const FeedPosts: CollectionConfig = {
  slug: "feed-posts",
  admin: {
    useAsTitle: "content",
    defaultColumns: [
      "content",
      "authorName",
      "communityId",
      "likeCount",
      "createdAt",
    ],
    description: "Community feed posts.",
  },
  fields: [
    {
      name: "content",
      type: "text",
      required: true,
      maxLength: POST_MAX_LENGTH,
      validate: validateFeedContent,
    },
    {
      // Deprecated: the first picture, mirrored from `images` by the server
      // so the previous version (during a deploy, or after a rollback) and
      // its cleanup job still see it. Dropped by a later migration (#391).
      name: "image",
      type: "upload",
      relationTo: "media",
      unique: true,
      admin: { hidden: true },
    },
    ...feedAttachmentFields(),
    {
      name: "imageUrl",
      type: "text",
      admin: {
        readOnly: true,
        description:
          "Public URL of the first picture, written by the server so older readers (agents, MCP) get one picture without a join.",
      },
    },
    {
      name: "imageMediaId",
      type: "number",
      admin: {
        description:
          "Shared media id when the picture was chosen by id. The gallery still holds feed pictures.",
      },
    },
    {
      name: "imageAlt",
      type: "text",
      maxLength: 200,
      admin: {
        description: "Alt text for a picture attached by URL or media id.",
      },
    },
    {
      name: "authorId",
      type: "text",
      required: true,
      index: true,
      admin: { description: "Better Auth user ID (UUID)." },
    },
    { name: "authorName", type: "text", admin: { readOnly: true } },
    { name: "communityId", type: "text", index: true },
    {
      name: "topicSlug",
      type: "text",
      index: true,
      required: true,
      defaultValue: "general",
      admin: {
        description:
          "Slug of the community-topics row this post belongs to. 'general' by default.",
      },
    },
    {
      name: "isPinned",
      type: "checkbox",
      defaultValue: false,
      admin: {
        position: "sidebar",
        description: "Pinned posts appear first on the All view.",
      },
    },
    {
      name: "likeCount",
      type: "number",
      defaultValue: 0,
      admin: { readOnly: true },
    },
    {
      name: "commentCount",
      type: "number",
      defaultValue: 0,
      admin: { readOnly: true },
    },
    {
      name: "isDeleted",
      type: "checkbox",
      defaultValue: false,
      admin: { position: "sidebar" },
    },
    {
      name: "isEdited",
      type: "checkbox",
      defaultValue: false,
      admin: { position: "sidebar", readOnly: true },
    },
    {
      name: "editedAt",
      type: "date",
      admin: { position: "sidebar", readOnly: true },
    },
    {
      name: "visibility",
      type: "select",
      required: true,
      defaultValue: "community",
      index: true,
      options: VIDEO_VISIBILITIES.map((value) => ({
        label: VIDEO_VISIBILITY_LABELS[value],
        value,
      })),
      admin: {
        position: "sidebar",
        description: "Only video posts may be public. Fixed after posting.",
      },
    },
    {
      // Unique: one batch is announced by one post, however often the
      // announcement is retried. Postgres UNIQUE allows many NULLs.
      name: "galleryBatch",
      type: "relationship",
      relationTo: "gallery-batches",
      unique: true,
      index: true,
      admin: {
        readOnly: true,
        description:
          "The upload batch this post announces. Its pictures and videos live in the community gallery.",
      },
    },
    {
      name: "announcedAt",
      type: "date",
      admin: {
        readOnly: true,
        description:
          "When the post's @everyone went out to the whole community (once; owners, admins and moderators only).",
      },
    },
    {
      // Who the post's "@Name" mentions point at: [{ userId, name }],
      // checked by the server (members of the post's community only).
      name: "mentions",
      type: "json",
      admin: { readOnly: true },
    },
    {
      name: "linkPreview",
      type: "group",
      admin: {
        readOnly: true,
        description:
          "Preview of the first link in the content, read from that page when the post is saved.",
      },
      fields: [
        { name: "url", type: "text" },
        { name: "title", type: "text" },
        { name: "description", type: "text" },
        { name: "imageUrl", type: "text" },
        { name: "siteName", type: "text" },
        {
          // The author took the preview off their post; the link stays.
          // A new first link brings a preview back.
          name: "hidden",
          type: "checkbox",
          defaultValue: false,
        },
      ],
    },
    {
      name: "hiddenAt",
      type: "date",
      index: true,
      admin: {
        position: "sidebar",
        description:
          "Set by the first report; cleared when a moderator restores.",
      },
    },
    {
      name: "reportCount",
      type: "number",
      defaultValue: 0,
      admin: { position: "sidebar", readOnly: true },
    },
  ],
  hooks: {
    beforeChange: [
      feedPostImageUrlBeforeChange(),
      linkPreviewBeforeChange(),
      feedPostMentionsBeforeChange(),
    ],
    // The announcement runs first: an announced post sends no mention
    // emails on top of the announcement email.
    afterChange: [
      feedPostAnnouncementAfterChange(),
      feedPostMentionsAfterChange(),
    ],
  },
  timestamps: true,
};
