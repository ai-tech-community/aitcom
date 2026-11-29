import { Suspense } from "react";

import { getTranslations } from "next-intl/server";
import { AuthEntrySkeleton } from "@/components/auth/auth-entry";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { enabledOAuthProviders, OAUTH_PROVIDERS } from "@/lib/oauth-providers";
import {
  loadAuthCommunity,
  type AuthSearchParams,
} from "../_community-context";

import { SignInForm } from "./signin-form";

export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: AuthSearchParams;
}) {
  const oauthProviders = enabledOAuthProviders();

  const redesign = isOpenCommunitiesEnabled();
  const community = redesign ? loadAuthCommunity(searchParams) : undefined;
  const t = redesign ? await getTranslations("redesign.join.auth") : null;
  const providers = OAUTH_PROVIDERS.filter(
    (provider) => oauthProviders[provider],
  ).length;

  return (
    <Suspense
      fallback={
        t ? (
          <AuthEntrySkeleton providers={providers} title={t("signinTitle")} />
        ) : null
      }
    >
      <SignInForm
        community={community}
        oauthProviders={oauthProviders}
        redesign={redesign}
      />
    </Suspense>
  );
}
