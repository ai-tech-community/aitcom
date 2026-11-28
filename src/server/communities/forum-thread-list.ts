import type { Where } from "payload";
import type { getPayloadClient } from "@/server/payload";

type Payload = Awaited<ReturnType<typeof getPayloadClient>>;

/** Page the combined sequence so pins stay ahead of every sort and page. */
export async function listForumThreadPage(
  payload: Payload,
  {
    where,
    page,
    limit,
    sort,
  }: { where: Where; page: number; limit: number; sort: string },
) {
  const query = { collection: "forum-threads", depth: 0, limit } as const;
  // There is no stored pin timestamp or rank. Give this group a stable order.
  const pinned = await payload.find({
    ...query,
    page,
    sort: ["createdAt", "id"],
    where: { and: [where, { isPinned: { equals: true } }] },
  });

  const ordinaryQuery = {
    ...query,
    sort: [...new Set([sort, "-createdAt", "-id"])],
    where: { and: [where, { isPinned: { not_equals: true } }] },
  };
  const start = Math.max(0, (page - 1) * limit - pinned.totalDocs);
  const ordinaryPage = Math.floor(start / limit) + 1;
  const first = await payload.find({ ...ordinaryQuery, page: ordinaryPage });
  const skip = start % limit;
  const remaining = limit - pinned.docs.length;
  const ordinary = first.docs.slice(skip, skip + remaining);

  // The pin group can shift the combined page across two ordinary pages.
  if (ordinary.length < remaining && first.hasNextPage) {
    const next = await payload.find({
      ...ordinaryQuery,
      page: ordinaryPage + 1,
    });
    ordinary.push(...next.docs.slice(0, remaining - ordinary.length));
  }

  const totalDocs = pinned.totalDocs + first.totalDocs;
  const totalPages = Math.max(1, Math.ceil(totalDocs / limit));
  return {
    docs: [...pinned.docs, ...ordinary],
    totalDocs,
    totalPages,
    page,
    hasNextPage: page < totalPages,
  };
}
