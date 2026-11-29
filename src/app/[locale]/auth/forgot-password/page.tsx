"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowRight } from "lucide-react";
import {
  AuthEntry,
  AuthEntrySkeleton,
  authPrimaryAction,
  authTextLink,
} from "@/components/auth/auth-entry";
import {
  authContinuationHref,
  readAuthContinuation,
} from "@/lib/communities/join-auth-context";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { getAuthClientErrorMessage } from "@/lib/auth-errors";
import { toast } from "sonner";
import { useAuthCommunity } from "../_use-auth-community";

export default function ForgotPasswordPage() {
  return isOpenCommunitiesEnabled() ? <RedesignedRecovery /> : <RecoveryForm />;
}

function RedesignedRecovery() {
  const entry = useTranslations("redesign.join.auth");
  return (
    <Suspense
      fallback={
        <AuthEntrySkeleton title={entry("forgotPasswordTitle")} fields={1} />
      }
    >
      <RecoveryWithContinuation />
    </Suspense>
  );
}

function RecoveryWithContinuation() {
  const locale = useLocale();
  const searchParams = useSearchParams();
  const target = readAuthContinuation(searchParams, locale);
  const preview = useAuthCommunity(target, true);
  return (
    <RecoveryForm
      continuation={{
        ...preview,
        resetTo: `/${locale}${authContinuationHref("/auth/reset-password", target)}`,
        signIn: authContinuationHref("/auth/signin", target),
      }}
    />
  );
}

function RecoveryForm({
  continuation,
}: {
  continuation?: ReturnType<typeof useAuthCommunity> & {
    resetTo: string;
    signIn: string;
  };
}) {
  const t = useTranslations("auth");
  const tc = useTranslations("common");
  const entry = useTranslations("redesign.join.auth");
  const [requestError, setRequestError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    if (continuation) setRequestError(null);
    try {
      const res = await fetch("/api/auth/request-password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          redirectTo: continuation?.resetTo ?? "/auth/reset-password",
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          message?: string;
        } | null;
        throw new Error(
          body?.message ??
            (continuation ? entry("resetRequestError") : "Request failed"),
        );
      }
    } catch (err) {
      setLoading(false);
      if (continuation) {
        setRequestError(
          getAuthClientErrorMessage(err, entry("resetRequestError")),
        );
      } else
        toast.error(
          err instanceof Error ? err.message : tc("somethingWentWrong"),
        );
      return;
    }
    setLoading(false);
    setSent(true);
  }

  if (continuation) {
    return (
      <AuthEntry
        community={continuation.community}
        communityLoading={continuation.loading}
        title={sent ? entry("resetSentTitle") : entry("forgotPasswordTitle")}
        focusTitle={sent}
        description={sent ? t("resetLinkSent") : t("forgotPasswordDescription")}
      >
        {sent ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 shadow-none"
            onClick={() => setSent(false)}
          >
            {entry("editEmail")}
          </Button>
        ) : (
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
            {requestError && (
              <p role="alert" className="text-destructive text-sm">
                {requestError}
              </p>
            )}
            <Button
              type="submit"
              className={authPrimaryAction}
              disabled={loading}
              aria-busy={loading}
            >
              {entry(loading ? "sendingResetLink" : "sendResetLink")}
              <ArrowRight aria-hidden="true" />
            </Button>
          </form>
        )}
        <Link href={continuation.signIn} className={`${authTextLink} text-sm`}>
          {entry("backToSignIn")}
        </Link>
      </AuthEntry>
    );
  }

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">
            {t("forgotPasswordTitle")}
          </h1>
          <p className="text-muted-foreground text-sm">
            {t("forgotPasswordDescription")}
          </p>
        </div>

        {sent ? (
          <div className="space-y-4">
            <p className="text-muted-foreground text-center text-sm">
              {t("resetLinkSent")}
            </p>
            <Link
              href="/auth/signin"
              className="text-foreground block text-center text-sm font-medium underline-offset-4 hover:underline"
            >
              {t("backToSignIn")}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label
                htmlFor="email"
                className="font-mono text-xs tracking-wider"
              >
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
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t("sendingResetLink") : t("sendResetLink")}
            </Button>
            <p className="text-muted-foreground text-center text-sm">
              <Link
                href="/auth/signin"
                className="text-foreground font-medium underline-offset-4 hover:underline"
              >
                {t("backToSignIn")}
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
