import {
  authCommunityIdentity,
  authReturnContext,
  readAuthContinuation,
  type AuthCommunity,
} from "@/lib/communities/join-auth-context";
import { isContentPublic } from "@/server/communities/content-visibility";

export type AuthSearchParams = Promise<
  Record<string, string | string[] | undefined>
>;

/** Use the same public reads as the community front door. */
export async function loadAuthCommunity(
  searchParams: AuthSearchParams,
): Promise<AuthCommunity | undefined> {
  const query = await searchParams;
  const params = new URLSearchParams();
  for (const key of ["redirect", "callbackUrl"]) {
    const value = query[key];
    const first = Array.isArray(value) ? value[0] : value;
    if (first) params.set(key, first);
  }
  const { communitySlug: slug } = authReturnContext(
    readAuthContinuation(params),
  );
  if (!slug) return;

  try {
    const { api } = await import("@/trpc/server");
    const community = await api.communities.getBySlug({ slug });
    const identity = authCommunityIdentity(community);
    if (identity.description || !isContentPublic(community)) return identity;

    const spaces = await api.spaces.list({ slug }).catch(() => undefined);
    return {
      ...identity,
      spaces: spaces
        ?.filter(({ kind }) => kind === "builtin")
        .map(({ kind, builtinSurface, name }) => ({
          kind,
          builtinSurface,
          name,
        })),
    };
  } catch {
    // A missing community or unavailable preview must not block authentication.
    return undefined;
  }
}
