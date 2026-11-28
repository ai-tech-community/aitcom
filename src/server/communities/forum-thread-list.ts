import type { ForumThread } from "@/payload-types";
import type { Where } from "payload";
import type { getPayloadClient } from "@/server/payload";

type Payload = Awaited<ReturnType<typeof getPayloadClient>>;
type SortField = "createdAt" | "replyCount" | "viewCount" | "lastActivityAt";

/** Page the combined sequence so pins stay ahead of every sort and page. */
export async function listForumThreadPage(
  payload: Payload,
  {
    where,
    page,
    limit,
    sortField,
  }: { where: Where; page: number; limit: number; sortField: SortField },
) {
  const query = { collection: "forum-threads", depth: 0, limit } as const;
  const newest = ["-createdAt", "-id"];
  const pinGroups: Where[] = [
    { isPinned: { equals: true } },
    { isPinned: { not_equals: true } },
  ];
  // Payload's descending sort puts nulls first in Postgres. Place missing
  // sort values after populated ones within each pin group.
  const groups = pinGroups.flatMap((pinWhere) =>
    sortField === "createdAt"
      ? [{ where: pinWhere, sort: newest }]
      : [
          {
            where: { and: [pinWhere, { [sortField]: { exists: true } }] },
            sort: [`-${sortField}`, ...newest],
          },
          {
            where: { and: [pinWhere, { [sortField]: { exists: false } }] },
            sort: newest,
          },
        ],
  );

  const docs: ForumThread[] = [];
  let offset = (page - 1) * limit;
  let totalDocs = 0;
  for (const group of groups) {
    const groupWhere = { and: [where, group.where] };
    if (docs.length === limit) {
      totalDocs += (
        await payload.count({ collection: query.collection, where: groupWhere })
      ).totalDocs;
      continue;
    }
    const groupQuery = { ...query, sort: group.sort, where: groupWhere };
    const groupPage = Math.floor(offset / limit) + 1;
    const skip = offset % limit;
    const first = await payload.find({ ...groupQuery, page: groupPage });
    const remaining = limit - docs.length;
    const fromGroup = first.docs.slice(skip, skip + remaining);
    docs.push(...fromGroup);

    // Earlier groups can shift the requested range across two pages here.
    if (docs.length < limit && first.hasNextPage) {
      const next = await payload.find({ ...groupQuery, page: groupPage + 1 });
      docs.push(...next.docs.slice(0, limit - docs.length));
    }
    totalDocs += first.totalDocs;
    offset = Math.max(0, offset - first.totalDocs);
  }

  const totalPages = Math.max(1, Math.ceil(totalDocs / limit));
  return {
    docs,
    totalDocs,
    totalPages,
    page,
    hasNextPage: page < totalPages,
  };
}
