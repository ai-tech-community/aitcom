import { Suspense } from "react";

import { getTranslations } from "next-intl/server";
import { AuthEntrySkeleton } from "@/components/auth/auth-entry";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { enabledOAuthProviders, OAUTH_PROVIDERS } from "@/lib/oauth-providers";
import {
  loadAuthCommunity,
  type AuthSearchParams,
} from "../_community-context";

import { SignUpForm } from "./signup-form";

export const dynamic = "force-dynamic";

export default async function SignUpPage({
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
          <AuthEntrySkeleton
            providers={providers}
            title={t("signupTitle")}
            fields={3}
          />
        ) : null
      }
    >
      <SignUpForm
        community={community}
        oauthProviders={oauthProviders}
        redesign={redesign}
      />
    </Suspense>
  );
}
