import {
  authCommunityIdentity,
  authReturnContext,
} from "@/lib/communities/join-auth-context";
import { api } from "@/trpc/react";

/** Recovery can use the identity already cached by the visitor's community. */
export function useAuthCommunity(target: string, redesign: boolean) {
  const slug = redesign ? authReturnContext(target).communitySlug : undefined;
  const query = api.communities.getBySlug.useQuery(
    { slug: slug ?? "" },
    { enabled: !!slug, retry: false },
  );

  return {
    community:
      slug && query.data && !query.isError
        ? authCommunityIdentity(query.data)
        : undefined,
    loading: !!slug && query.isLoading,
  };
}
