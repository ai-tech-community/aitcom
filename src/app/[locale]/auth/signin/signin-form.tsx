"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";

import { ArrowRight, MailIcon } from "lucide-react";
import {
  AuthEntry,
  AuthEntryTitle,
  AuthPasswordField,
  authPrimaryAction,
  authTextLink,
  type AuthCommunitySource,
} from "@/components/auth/auth-entry";
import {
  authContinuationHref,
  authReturnContext,
} from "@/lib/communities/join-auth-context";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SocialOAuthButtons } from "@/components/auth/social-oauth-buttons";
import type { OAuthProvider } from "@/lib/oauth-providers";
import { authClient } from "@/server/better-auth/client";
import { pinVerifyRedirectLocation } from "@/server/better-auth/base-url";
import {
  getPostAuthLandingPath,
  getPostAuthRedirect,
} from "@/lib/auth-redirect";
import {
  getAuthClientErrorMessage,
  isEmailNotVerifiedError,
} from "@/lib/auth-errors";
import { toast } from "sonner";

function pinPostAuthTarget(target: string) {
  if (typeof window === "undefined") return target;
  return pinVerifyRedirectLocation(target, window.location.href);
}

export function SignInForm({
  oauthProviders,
  community,
  redesign = false,
}: {
  oauthProviders: Record<OAuthProvider, boolean>;
  community?: AuthCommunitySource;
  redesign?: boolean;
}) {
  const t = useTranslations("auth");
  const entry = useTranslations("redesign.join.auth");
  const locale = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const session = authClient.useSession();
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);

  // Target is a full, locale-prefixed path — push with the plain router so the
  // locale isn't prefixed twice. See lib/auth-redirect. On www/apex, pin to
  // absolute www so Vercel primary-domain cannot send the landing to apex.
  const target = getPostAuthRedirect(params, getPostAuthLandingPath(locale));
  const pinnedTarget = pinPostAuthTarget(target);

  // Already signed in (e.g. landed here via a stale link) → skip the form.
  useEffect(() => {
    if (session.data?.user) router.replace(pinnedTarget);
  }, [session.data?.user, pinnedTarget, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setNeedsVerification(false);
    if (redesign) setFormError(null);
    const landing = pinPostAuthTarget(target);
    try {
      const { error } = await authClient.signIn.email({
        email,
        password,
        callbackURL: landing,
      });
      setLoading(false);
      if (error) {
        if (isEmailNotVerifiedError(error)) {
          setNeedsVerification(true);
          return;
        }
        // A successful www redirect can surface as a parse error after Set-Cookie.
        const redirected =
          !error.code &&
          landing.startsWith("https://") &&
          error.status >= 200 &&
          error.status < 400;
        if (redesign && !redirected) {
          const message = getAuthClientErrorMessage(
            error,
            entry("signinError"),
          );
          setFormError(
            error.code === "INVALID_EMAIL_OR_PASSWORD" ||
              message === "Invalid email or password"
              ? entry("signinError")
              : message,
          );
          return;
        }
        if (error.code) {
          toast.error(error.message ?? "Sign in failed");
          return;
        }
      }
      if (landing.startsWith("https://")) {
        window.location.assign(landing);
        return;
      }
      router.push(landing);
      router.refresh();
    } catch (error) {
      if (!redesign) throw error;
      setFormError(getAuthClientErrorMessage(error, entry("signinError")));
    } finally {
      if (redesign) setLoading(false);
    }
  }

  async function handleResendVerification() {
    if (!email) return;
    setResending(true);
    try {
      const { error } = await authClient.sendVerificationEmail({
        email,
        callbackURL: target,
      });
      setResending(false);
      if (error) {
        toast.error(error.message ?? t("verificationEmailFailed"));
        return;
      }
      toast.success(t("verificationEmailSent"));
    } catch (error) {
      if (!redesign) throw error;
      toast.error(t("verificationEmailFailed"));
    } finally {
      if (redesign) setResending(false);
    }
  }

  const signUpHref = params.toString()
    ? `/auth/signup?${params.toString()}`
    : "/auth/signup";

  const verificationNotice = needsVerification ? (
    <div
      role="alert"
      className="border-border bg-card space-y-3 rounded-lg border px-4 py-3"
    >
      <div className="flex items-start gap-3">
        <MailIcon
          className="text-warning mt-0.5 size-4 shrink-0"
          aria-hidden="true"
        />
        <div className="space-y-1">
          <p className="text-sm font-medium">{t("emailNotVerified")}</p>
          <p className="text-muted-foreground text-sm">
            {t("emailNotVerifiedDescription")}
          </p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={resending || !email}
        onClick={handleResendVerification}
      >
        {resending ? t("resendingVerification") : t("resendVerification")}
      </Button>
    </div>
  ) : null;
  if (redesign) {
    const { destination, communitySlug, joining } = authReturnContext(
      target,
      params,
    );
    const preview = communitySlug ? community : undefined;
    return (
      <AuthEntry
        community={preview}
        title={
          <AuthEntryTitle community={preview} joining={joining} mode="signin" />
        }
        description={
          destination
            ? entry(`destination.${destination}`)
            : entry("signinDescription")
        }
      >
        <SocialOAuthButtons
          callbackURL={target}
          enabledProviders={oauthProviders}
          redesign
        />
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">{t("email")}</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              className="h-11"
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <Label htmlFor="password">{t("password")}</Label>
              <Link
                href={authContinuationHref("/auth/forgot-password", target)}
                className={`${authTextLink} text-sm`}
              >
                {entry("forgotPassword")}
              </Link>
            </div>
            <AuthPasswordField
              id="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {verificationNotice}
          {formError && (
            <p role="alert" className="text-destructive text-sm">
              {formError}
            </p>
          )}
          <Button
            type="submit"
            className={authPrimaryAction}
            disabled={loading}
            aria-busy={loading}
          >
            {loading ? t("signingIn") : entry("signIn")}
            <ArrowRight aria-hidden="true" />
          </Button>
        </form>
        <p className="border-border text-muted-foreground border-t text-sm">
          {t("noAccount")}{" "}
          <Link href={signUpHref} className={authTextLink}>
            {entry("signUp")}
          </Link>
        </p>
      </AuthEntry>
    );
  }

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">
            {t("signIn")}
          </h1>
          <p className="text-muted-foreground text-sm">
            AIT<span className="text-primary">.</span> Community
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email" className="font-mono text-xs tracking-wider">
              {t("email").toUpperCase()}
            </Label>
            <Input
              id="email"
              type="email"
              placeholder="engineer@company.nl"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label
                htmlFor="password"
                className="font-mono text-xs tracking-wider"
              >
                {t("password").toUpperCase()}
              </Label>
              <Link
                href="/auth/forgot-password"
                className="text-muted-foreground text-xs underline-offset-4 hover:underline"
              >
                {t("forgotPassword")}
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {verificationNotice}
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? t("signingIn") : t("signIn")}
          </Button>
        </form>

        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="border-border w-full border-t" />
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-background text-muted-foreground px-2 font-mono">
              {t("orContinueWith").toUpperCase()}
            </span>
          </div>
        </div>

        <SocialOAuthButtons
          callbackURL={target}
          enabledProviders={oauthProviders}
        />

        <p className="text-muted-foreground text-center text-sm">
          {t("noAccount")}{" "}
          <Link
            href={signUpHref}
            className="text-foreground font-medium underline-offset-4 hover:underline"
          >
            {t("signUp")}
          </Link>
        </p>
      </div>
    </div>
  );
}
