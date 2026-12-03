import { absoluteLocaleUrl } from "@/lib/metadata";
import {
  PUBLIC_API_PAGE_SIZE,
  type PublicInput,
  type PublicResult,
} from "@/lib/public-api/contract";
import {
  queryDirectory,
  toPublicDirectoryCommunity,
  type DirectoryCommunity,
} from "@/server/communities/directory";
import { loadDirectorySnapshot } from "@/server/communities/directory-queries";
import { db } from "@/server/db";
import { getPayloadClient } from "@/server/payload";

import { pageOf } from "./page";

type Lang = PublicInput<"search-communities">["lang"];

async function directory(lang: Lang) {
  return loadDirectorySnapshot(db, await getPayloadClient(), lang);
}

/** What a signed-out visitor sees on the directory card. */
function toCommunity(community: DirectoryCommunity, lang: Lang) {
  const card = toPublicDirectoryCommunity(community, false);
  return {
    slug: card.slug,
    name: card.name,
    description: card.description,
    joinPolicy: card.joinPolicy,
    memberCount: card.memberCount,
    offers: card.wants,
    nextEvent: card.nextEvent
      ? {
          date: card.nextEvent.date,
          city: card.nextEvent.city,
          online: card.nextEvent.online,
        }
      : null,
    url: absoluteLocaleUrl(lang, `/communities/${card.slug}`),
  };
}

export async function searchCommunities(
  input: PublicInput<"search-communities">,
): Promise<PublicResult<"search-communities">> {
  const { items, total } = queryDirectory(await directory(input.lang), {
    q: input.q,
    place: input.place,
    want: input.want,
    sort: input.sort,
    limit: PUBLIC_API_PAGE_SIZE,
    cursor: (input.page - 1) * PUBLIC_API_PAGE_SIZE,
  });
  return pageOf(
    items.map((community) => toCommunity(community, input.lang)),
    input.page,
    total,
  );
}

export async function getCommunity(
  input: PublicInput<"get-community">,
): Promise<PublicResult<"get-community"> | null> {
  const community = (await directory(input.lang)).find(
    ({ slug }) => slug === input.slug,
  );
  return community ? { data: toCommunity(community, input.lang) } : null;
}
