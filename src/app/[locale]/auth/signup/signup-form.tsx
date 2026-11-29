"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";
import {
  AuthCommunityText,
  AuthEntry,
  AuthEntryTitle,
  AuthPasswordField,
  authPrimaryAction,
  authTextLink,
  type AuthCommunitySource,
} from "@/components/auth/auth-entry";
import { authReturnContext } from "@/lib/communities/join-auth-context";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SocialOAuthButtons } from "@/components/auth/social-oauth-buttons";
import type { OAuthProvider } from "@/lib/oauth-providers";
import { authClient } from "@/server/better-auth/client";
import {
  getPostAuthLandingPath,
  getPostAuthRedirect,
} from "@/lib/auth-redirect";
import {
  getAuthClientErrorMessage,
  isExistingAccountError,
} from "@/lib/auth-errors";
import { toast } from "sonner";

export function SignUpForm({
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
  const [formError, setFormError] = useState<{
    message: string;
    existingEmail?: string;
  } | null>(null);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(
    null,
  );
  const [resending, setResending] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState(params.get("email") ?? "");
  const [password, setPassword] = useState("");

  const target = getPostAuthRedirect(params, getPostAuthLandingPath(locale));

  useEffect(() => {
    if (session.data?.user) router.replace(target);
  }, [session.data?.user, target, router]);

  function showError(error: unknown) {
    if (!redesign) {
      toast.error(getAuthClientErrorMessage(error, "Sign up failed"));
    } else if (isExistingAccountError(error)) {
      setFormError({ message: entry("accountExists"), existingEmail: email });
    } else {
      setFormError({
        message: getAuthClientErrorMessage(error, entry("signupError")),
      });
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    if (redesign) setFormError(null);
    try {
      const { data, error } = await authClient.signUp.email({
        name,
        email,
        password,
        callbackURL: target,
      });
      if (error) {
        showError(error);
        return;
      }
      // When verification is required there is no session yet — stay here
      // instead of sending them to a gated target. If verification is off
      // (no Resend), the session effect below continues to the target.
      if (!redesign) toast.success(t("checkEmailToVerify"));
      else if (data?.token) router.replace(target);
      else setVerificationEmail(email);
    } catch (error) {
      showError(error);
    } finally {
      setLoading(false);
    }
  }

  async function resendVerification() {
    if (!verificationEmail) return;
    setResending(true);
    try {
      const { error } = await authClient.sendVerificationEmail({
        email: verificationEmail,
        callbackURL: target,
      });
      if (error) toast.error(t("verificationEmailFailed"));
      else toast.success(t("verificationEmailSent"));
    } catch {
      toast.error(t("verificationEmailFailed"));
    } finally {
      setResending(false);
    }
  }

  const signInHref = params.toString()
    ? `/auth/signin?${params.toString()}`
    : "/auth/signin";
  const existingAccountParams = new URLSearchParams(params.toString());
  if (formError?.existingEmail) {
    existingAccountParams.set("email", formError.existingEmail);
  }

  const { destination, communitySlug, joining } = authReturnContext(
    target,
    params,
  );
  const preview = communitySlug ? community : undefined;
  const continuation = destination
    ? entry(`destination.${destination}`)
    : entry("signupDescription");
  const description =
    joining && preview ? (
      <AuthCommunityText community={preview} fallback={continuation}>
        {({ joinPolicy }) =>
          joinPolicy === "approval_required"
            ? entry("approvalContinuation")
            : continuation
        }
      </AuthCommunityText>
    ) : (
      continuation
    );
  if (redesign && verificationEmail) {
    return (
      <AuthEntry
        community={preview}
        title={entry("verifyTitle")}
        focusTitle
        description={entry("verifyBody", { email: verificationEmail })}
      >
        <p className="text-muted-foreground text-sm" role="status">
          {destination ? description : entry("verifyNext")}
        </p>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full shadow-none"
          disabled={resending}
          onClick={resendVerification}
        >
          {t(resending ? "resendingVerification" : "resendVerification")}
        </Button>
        <div className="flex flex-wrap items-center justify-between gap-x-4 text-sm">
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 px-0"
            onClick={() => setVerificationEmail(null)}
          >
            {entry("editEmail")}
          </Button>
          <Link href={signInHref} className={authTextLink}>
            {entry("signIn")}
          </Link>
        </div>
      </AuthEntry>
    );
  }
  if (redesign) {
    return (
      <AuthEntry
        community={preview}
        title={
          <AuthEntryTitle community={preview} joining={joining} mode="signup" />
        }
        description={
          joining && preview ? (
            <span className="block min-h-[3lh] sm:min-h-[2lh]">
              {description}
            </span>
          ) : (
            description
          )
        }
      >
        <SocialOAuthButtons
          callbackURL={target}
          enabledProviders={oauthProviders}
          redesign
        />
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">{entry("fullName")}</Label>
            <Input
              id="name"
              autoComplete="name"
              required
              value={name}
              className="h-11"
              onChange={(e) => setName(e.target.value)}
            />
          </div>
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
          <div className="space-y-2">
            <Label htmlFor="password">{t("password")}</Label>
            <AuthPasswordField
              id="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p className="text-muted-foreground text-sm">
              {entry("passwordHelp")}
            </p>
          </div>

          {formError && (
            <div>
              <p role="alert" className="text-destructive text-sm">
                {formError.message}
              </p>
              {formError.existingEmail && (
                <Link
                  href={`/auth/signin?${existingAccountParams}`}
                  className={`${authTextLink} text-sm`}
                >
                  {entry("signIn")}
                </Link>
              )}
            </div>
          )}
          <Button
            type="submit"
            className={authPrimaryAction}
            disabled={loading}
            aria-busy={loading}
          >
            {loading ? t("signingUp") : entry("signUp")}
            <ArrowRight aria-hidden="true" />
          </Button>
        </form>

        {!formError?.existingEmail && (
          <p className="border-border text-muted-foreground border-t text-sm">
            {t("hasAccount")}{" "}
            <Link href={signInHref} className={authTextLink}>
              {entry("signIn")}
            </Link>
          </p>
        )}
      </AuthEntry>
    );
  }

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">
            {t("signUp")}
          </h1>
          <p className="text-muted-foreground text-sm">
            {t.rich("signUpTagline", {
              dot: (chunks) => <span className="text-primary">{chunks}</span>,
            })}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name" className="font-mono text-xs tracking-wider">
              {t("name").toUpperCase()}
            </Label>
            <Input
              id="name"
              type="text"
              placeholder="Jane Doe"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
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
            <Label
              htmlFor="password"
              className="font-mono text-xs tracking-wider"
            >
              {t("password").toUpperCase()}
            </Label>
            <Input
              id="password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? t("signingUp") : t("signUp")}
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
          {t("hasAccount")}{" "}
          <Link
            href={signInHref}
            className="text-foreground font-medium underline-offset-4 hover:underline"
          >
            {t("signIn")}
          </Link>
        </p>
      </div>
    </div>
  );
}
