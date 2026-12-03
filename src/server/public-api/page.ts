import { PUBLIC_API_PAGE_SIZE } from "@/lib/public-api/contract";

/** One page of results. A page past the end is empty, not the last page. */
export function pageOf<T>(data: T[], page: number, total: number) {
  const totalPages = Math.ceil(total / PUBLIC_API_PAGE_SIZE);
  return {
    data: page > totalPages ? [] : data,
    pagination: {
      page,
      pageSize: PUBLIC_API_PAGE_SIZE,
      total,
      totalPages,
      hasMore: page < totalPages,
    },
  };
}

export function pageSlice<T>(items: readonly T[], page: number): T[] {
  const start = (page - 1) * PUBLIC_API_PAGE_SIZE;
  return items.slice(start, start + PUBLIC_API_PAGE_SIZE);
}
