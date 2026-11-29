"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/server/better-auth/client";
import { getAuthClientErrorMessage } from "@/lib/auth-errors";
import { ArrowRight } from "lucide-react";
import {
  AuthEntry,
  AuthEntrySkeleton,
  AuthPasswordField,
  authPrimaryAction,
  authTextLink,
} from "@/components/auth/auth-entry";
import {
  authContinuationHref,
  readAuthContinuation,
} from "@/lib/communities/join-auth-context";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { toast } from "sonner";
import { useAuthCommunity } from "../_use-auth-community";

export default function ResetPasswordPage() {
  const entry = useTranslations("redesign.join.auth");
  const redesign = isOpenCommunitiesEnabled();
  return (
    <Suspense
      fallback={
        redesign ? (
          <AuthEntrySkeleton title={entry("resetPasswordTitle")} fields={1} />
        ) : null
      }
    >
      <RecoveryForm redesign={redesign} />
    </Suspense>
  );
}

function RecoveryForm({ redesign }: { redesign: boolean }) {
  const t = useTranslations("auth");
  const tc = useTranslations("common");
  const entry = useTranslations("redesign.join.auth");
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const error = searchParams.get("error");
  const target = readAuthContinuation(searchParams, locale);
  const { community, loading: communityLoading } = useAuthCommunity(
    target,
    redesign,
  );
  const signIn = authContinuationHref("/auth/signin", target);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [expired, setExpired] = useState(false);
  const requestLink = authContinuationHref("/auth/forgot-password", target);
  const [newPassword, setNewPassword] = useState("");

  if (error || !token || expired) {
    if (redesign) {
      return (
        <AuthEntry
          community={community}
          communityLoading={communityLoading}
          title={entry("resetInvalidTitle")}
          focusTitle={expired}
          description={t("invalidResetToken")}
        >
          <Button asChild className={authPrimaryAction}>
            <Link href={requestLink}>
              {entry("requestNewLink")} <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <Link href={signIn} className={`${authTextLink} text-sm`}>
            {entry("backToSignIn")}
          </Link>
        </AuthEntry>
      );
    }
    return (
      <div className="flex min-h-[80vh] items-center justify-center px-4">
        <div className="w-full max-w-sm space-y-6 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">
            {t("resetPasswordTitle")}
          </h1>
          <p className="text-muted-foreground text-sm">
            {t("invalidResetToken")}
          </p>
          <Link
            href="/auth/forgot-password"
            className="text-foreground block text-sm font-medium underline-offset-4 hover:underline"
          >
            {t("forgotPasswordTitle")}
          </Link>
        </div>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    if (redesign) setRequestError(null);
    try {
      const { error: resetError } = await authClient.resetPassword({
        newPassword,
        token: token!,
      });
      setLoading(false);
      if (resetError) {
        if (redesign) {
          if (
            resetError.code === "INVALID_TOKEN" ||
            resetError.message === "Invalid token"
          ) {
            setExpired(true);
          } else {
            setRequestError(
              getAuthClientErrorMessage(resetError, entry("resetError")),
            );
          }
        } else toast.error(resetError.message ?? tc("somethingWentWrong"));
        return;
      }
      toast.success(t("passwordResetSuccess"));
      router.push(redesign ? signIn : "/auth/signin");
    } catch (error) {
      if (!redesign) throw error;
      setRequestError(getAuthClientErrorMessage(error, entry("resetError")));
    } finally {
      if (redesign) setLoading(false);
    }
  }

  if (redesign) {
    return (
      <AuthEntry
        community={community}
        communityLoading={communityLoading}
        title={entry("resetPasswordTitle")}
        description={entry("passwordHelp")}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="newPassword">{entry("newPassword")}</Label>
            <AuthPasswordField
              id="newPassword"
              autoComplete="new-password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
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
            {entry(loading ? "resettingPassword" : "resetPassword")}
            <ArrowRight aria-hidden="true" />
          </Button>
        </form>
        <Link href={requestLink} className={`${authTextLink} text-sm`}>
          {entry("requestNewLink")}
        </Link>
      </AuthEntry>
    );
  }

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-8">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-semibold tracking-tight">
            {t("resetPasswordTitle")}
          </h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label
              htmlFor="newPassword"
              className="font-mono text-xs tracking-wider"
            >
              {t("newPassword").toUpperCase()}
            </Label>
            <Input
              id="newPassword"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? t("resettingPassword") : t("resetPassword")}
          </Button>
        </form>
      </div>
    </div>
  );
}
