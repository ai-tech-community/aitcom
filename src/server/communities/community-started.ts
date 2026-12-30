import { sql, type SQL } from "drizzle-orm";

import { HUB_SLUG } from "./hub";

/**
 * The community row each check below is about. Written out, because
 * Drizzle drops the table name from columns in a single-table select's
 * fields, and a bare "id" inside a subquery would mean the subquery's own.
 */
const COMMUNITY_ID = sql.raw(`"app"."community"."id"`);
const COMMUNITY_CREATOR = sql.raw(`"app"."community"."created_by"`);

/** How old an account must be before its word puts a community in discovery. */
export const ESTABLISHED_ACCOUNT_DAYS = 7;

/** The newest `created_at` an established account can have. */
const ESTABLISHED_SINCE = sql.raw(
  `now() - make_interval(days => ${ESTABLISHED_ACCOUNT_DAYS})`,
);

/**
 * Why discovery shows a community, or does not yet:
 * - `started`: it may show (listing still decides whether it does);
 * - `needs_first_activity`: its creator is established, nothing happened yet;
 * - `needs_established_member`: its creator's account is new, and nobody
 *   with an established account has joined.
 */
export type CommunityDiscoveryStatus =
  | "started"
  | "needs_first_activity"
  | "needs_established_member";

function creatorEstablishedSql(): SQL {
  return sql`exists (
    select 1 from "app"."user" u
    where u."id" = ${COMMUNITY_CREATOR} and u."created_at" <= ${ESTABLISHED_SINCE}
  )`;
}

/**
 * Someone with an established account, other than the creator, chose to
 * join. The membership alone does not say so: an organizer can add an
 * account by email without asking its owner, on the members screen or as
 * hackathon staff. The proof is the `community.joined` record every real
 * join leaves (`activateMembership`), by the member or by their own agent.
 * The members screen marks its records `admin_add`; adding staff leaves
 * none. A new way to join must log one, or its members do not count here.
 */
function establishedMemberJoinedSql(): SQL {
  return sql`exists (
    select 1 from "app"."community_membership" m
    join "app"."user" u on u."id" = m."user_id"
    where m."community_id" = ${COMMUNITY_ID} and m."status" = 'active'
      and m."user_id" <> ${COMMUNITY_CREATOR}
      and u."created_at" <= ${ESTABLISHED_SINCE}
      and exists (
        select 1 from "app"."activity_event" j
        where j."community_id" = ${COMMUNITY_ID}
          and j."action" = 'community.joined'
          and (
            j."actor_id" = m."user_id"
            or (j."actor_type" = 'agent' and j."metadata"->>'onBehalfOf' = m."user_id")
          )
          and j."metadata"->>'via' is distinct from 'admin_add'
      )
  )`;
}

/**
 * A second active member, or something published. A post hidden for review
 * does not count, on purpose: a reported advert leaves discovery until a
 * moderator restores it. Room messages do not count either, or an owner
 * could start a community by talking alone.
 */
function hasActivitySql(): SQL {
  return sql`(
    (
      select count(*) from "app"."community_membership" m
      where m."community_id" = ${COMMUNITY_ID} and m."status" = 'active'
    ) > 1
    or exists (
      select 1 from "public"."feed_posts" p
      where p."community_id" = ${COMMUNITY_ID}
        and p."is_deleted" is not true and p."hidden_at" is null
    )
    or exists (
      select 1 from "public"."forum_threads" t
      where t."community_id" = ${COMMUNITY_ID} and t."is_deleted" is not true
    )
    or exists (
      select 1 from "public"."events" e
      where e."community_id" = ${COMMUNITY_ID} and e."status" in ('published', 'completed')
    )
    or exists (
      select 1 from "public"."courses" c
      where c."community_id" = ${COMMUNITY_ID} and c."status" = 'published'
    )
    or exists (
      select 1 from "public"."magazine_issues" i
      where i."community_id" = ${COMMUNITY_ID} and i."status" = 'published'
    )
  )`;
}

/**
 * Whether a community has started. An empty community is a name and a
 * description, which is all an advert needs, so discovery waits for the
 * first sign of life. Its owner needs no approval: with an established
 * account a first post is enough. With a new account it takes someone
 * established to join, because a post and a second throwaway account cost
 * a spammer nothing.
 *
 * For queries that select from `communities` under its own name.
 */
export function communityStartedSql(): SQL {
  return sql`(
    ${establishedMemberJoinedSql()}
    or (${creatorEstablishedSql()} and ${hasActivitySql()})
  )`;
}

/**
 * The `CommunityDiscoveryStatus` of a community, for telling its owner. The
 * Hub always shows, as in `publicDirectoryCommunitySql`. For queries that
 * select from `communities` under its own name.
 */
export function communityDiscoveryStatusSql(): SQL<CommunityDiscoveryStatus> {
  return sql<CommunityDiscoveryStatus>`case
    when "app"."community"."slug" = ${HUB_SLUG} or ${communityStartedSql()} then 'started'
    when ${creatorEstablishedSql()} then 'needs_first_activity'
    else 'needs_established_member'
  end`;
}
