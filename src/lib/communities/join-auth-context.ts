import type { JoinPolicy } from "@/server/communities/invite-policy";
import { isRosterPublic } from "@/server/communities/content-visibility";
import { isValidCommunitySlug } from "@/server/communities/slug-utils";
import type { LabelableSpace } from "@/server/communities/space-defaults";
import type { CommunityThemeId } from "@/lib/communities/themes";
import { stripLocalePrefix } from "@/i18n/locale-path";
import { HUB_SLUG } from "@/server/communities/hub";
import { JOIN_COMMUNITY_PARAM } from "@/components/communities/join-community-link";
import {
  getPostAuthLandingPath,
  getPostAuthRedirect,
} from "@/lib/auth-redirect";

export type AuthCommunity = {
  name: string;
  logoUrl: string | null;
  description?: string;
  joinPolicy: JoinPolicy;
  bannerUrl: string | null;
  bannerAlt: string | null;
  themeId: CommunityThemeId;
  memberCount: number | null;
  spaces?: LabelableSpace[];
};

export const AUTH_JOIN_ENTRY_PARAM = "fromJoin";

/** Project the identity and public count for the account-entry companion. */
export function authCommunityIdentity({
  slug,
  isListedInDirectory,
  name,
  logoUrl,
  joinPolicy,
  description,
  bannerUrl,
  bannerAlt,
  themeId,
  memberCount,
}: Omit<AuthCommunity, "description" | "spaces"> & {
  slug: string;
  isListedInDirectory: boolean;
  description?: string | null;
}): AuthCommunity {
  const introduction = description?.trim().split(/\r?\n/, 1)[0]?.trim();
  return {
    name,
    logoUrl,
    joinPolicy,
    bannerUrl,
    bannerAlt,
    themeId,
    memberCount: isRosterPublic({ slug, joinPolicy, isListedInDirectory })
      ? memberCount
      : null,
    description: introduction === "" ? undefined : introduction,
  };
}

export function readAuthContinuation(params: URLSearchParams, locale?: string) {
  return getPostAuthRedirect(params, getPostAuthLandingPath(locale));
}

export function authContinuationHref(
  path: "/auth/signin" | "/auth/forgot-password" | "/auth/reset-password",
  target: string,
) {
  return `${path}?${new URLSearchParams({ redirect: target })}`;
}

/** Classify display copy from the sanitized return path. Invite codes stay opaque. */
export function authReturnContext(
  target: string,
  params?: Pick<URLSearchParams, "get">,
): {
  destination: "invitation" | "checkout" | "page" | null;
  communitySlug?: string;
  joining?: boolean;
} {
  const [returnPath = ""] = target.split("#", 1);
  const [path = "", ...query] = returnPath.split("?");
  const [, family, slug, subpage] = stripLocalePrefix(path).split("/");
  const communitySlug =
    family === "communities" && slug && isValidCommunitySlug(slug)
      ? slug
      : undefined;

  if (family === "invite" || (family === "join" && slug))
    return { destination: "invitation" };
  if (communitySlug && subpage === "offers")
    return { destination: "checkout", communitySlug };

  const search = new URLSearchParams(query.join("?"));
  const joinSlug = search.get(JOIN_COMMUNITY_PARAM);
  if (joinSlug && isValidCommunitySlug(joinSlug)) {
    return { destination: "page", communitySlug: joinSlug, joining: true };
  }
  const fromHubJoin = params?.get(AUTH_JOIN_ENTRY_PARAM) === "1";
  if (family === "join" || (fromHubJoin && communitySlug === HUB_SLUG)) {
    return { destination: "page", communitySlug: HUB_SLUG, joining: true };
  }
  return {
    destination: family === "communities" && !slug ? null : "page",
    communitySlug,
  };
}
