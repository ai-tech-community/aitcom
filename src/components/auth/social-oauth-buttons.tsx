"use client";

import { useEffect, useState } from "react";
import { Loader2Icon } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";

import { OAuthProviderIcon } from "@/components/auth/oauth-provider-icon";
import { Button } from "@/components/ui/button";
import { oauthErrorCallbackURL, oauthErrorMessageKey } from "@/lib/auth-errors";
import { OAUTH_PROVIDERS, type OAuthProvider } from "@/lib/oauth-providers";
import { authClient } from "@/server/better-auth/client";
import { cn } from "@/lib/utils";
import { api } from "@/trpc/react";

type SocialOAuthButtonsProps = {
  callbackURL: string;
  /** Request-time snapshot from the page, used until the query settles. */
  enabledProviders: Record<OAuthProvider, boolean>;
  redesign?: boolean;
};

export function SocialOAuthButtons({
  callbackURL,
  enabledProviders,
  redesign = false,
}: SocialOAuthButtonsProps) {
  const t = useTranslations("auth");
  const entry = useTranslations("redesign.join.auth");
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pendingProvider, setPendingProvider] = useState<OAuthProvider | null>(
    null,
  );
  const [requestFailed, setRequestFailed] = useState(false);
  // A failed sign-in comes back to this page with ?error=<code>.
  const errorKey = pendingProvider
    ? null
    : requestFailed
      ? "oauthFailed"
      : oauthErrorMessageKey(searchParams.get("error"));
  const errorCallbackURL = oauthErrorCallbackURL(pathname, searchParams);
  const providers = api.members.getAuthProviders.useQuery(undefined, {
    initialData: enabledProviders,
  });
  const enabled = providers.data ?? enabledProviders;

  useEffect(() => {
    // Back from the provider can restore this page with its busy state intact.
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) setPendingProvider(null);
    }
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  async function handleSignIn(provider: OAuthProvider) {
    if (pendingProvider) return;
    setPendingProvider(provider);
    setRequestFailed(false);

    try {
      const { error } = await authClient.signIn.social({
        provider,
        callbackURL,
        errorCallbackURL,
      });
      if (!error) {
        // Better Auth starts navigation itself. Stay busy until the browser
        // leaves, including the time spent loading the provider's page.
        return;
      }
    } catch {
      // Network failures can throw instead of returning an auth error.
    }

    setRequestFailed(true);
    setPendingProvider(null);
  }

  const available = OAUTH_PROVIDERS.filter((provider) => enabled[provider]);
  if (redesign && !available.length && !errorKey) return null;
  const busyLabel = redesign ? entry("continuing") : t("signingIn");

  return (
    <div className="space-y-2">
      <span role="status" className="sr-only">
        {pendingProvider ? busyLabel : ""}
      </span>
      {errorKey && (
        <p role="alert" className="text-destructive text-sm">
          {t(errorKey)}
        </p>
      )}
      {available.map((provider) => (
        <Button
          key={provider}
          type="button"
          variant="outline"
          className={cn(
            "w-full gap-2",
            redesign && "min-h-11 justify-start whitespace-normal shadow-none",
          )}
          disabled={pendingProvider !== null}
          aria-busy={pendingProvider === provider}
          onClick={() => handleSignIn(provider)}
        >
          {pendingProvider === provider && !redesign ? (
            <Loader2Icon
              className="size-4 motion-safe:animate-spin"
              aria-hidden="true"
            />
          ) : (
            <OAuthProviderIcon provider={provider} />
          )}
          {pendingProvider === provider ? busyLabel : t(provider)}
        </Button>
      ))}
      {redesign && available.length > 0 && (
        <div className="text-muted-foreground before:bg-border after:bg-border flex items-center gap-3 pt-1 text-sm before:h-px before:flex-1 after:h-px after:flex-1">
          {entry("or")}
        </div>
      )}
    </div>
  );
}
