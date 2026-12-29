import { sql, type SQL } from "drizzle-orm";

/**
 * The community row each check below is about. Written out, because
 * Drizzle drops the table name from columns in a single-table select's
 * fields, and a bare "id" inside a subquery would mean the subquery's own.
 */
const COMMUNITY_ID = sql.raw(`"app"."community"."id"`);

/**
 * Whether a community has started: someone besides its creator joined, or
 * something was published in it. An empty community is a name and a
 * description, which is all an advert needs, so discovery waits for the
 * first sign of life. Its owner needs no approval: a first post is enough.
 * A post hidden for review does not count, on purpose: a reported advert
 * leaves discovery until a moderator restores it. Room messages do not
 * count either, or an owner could start a community by talking alone.
 *
 * For queries that select from `communities` under its own name.
 */
export function communityStartedSql(): SQL {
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
