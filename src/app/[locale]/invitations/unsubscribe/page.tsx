import { EntryFrame } from "@/components/join/entry-frame";
import { Link } from "@/i18n/navigation";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { PageMain } from "@/components/page-main";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { referralSecret } from "@/server/communities/referral-email/config";
import { verifyReferralOptOut } from "@/server/communities/referral-email/tokens";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default async function UnsubscribeInvitations({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ t?: string; done?: string }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  const t = await getTranslations("referral.optout");
  let valid = false;
  try {
    valid = Boolean(verifyReferralOptOut(query.t ?? "", referralSecret()));
  } catch {
    /* Not configured: never accept an unverifiable token. */
  }
  const done = query.done === "1";
  const redesign = isOpenCommunitiesEnabled();
  const title = t(done ? "doneTitle" : valid ? "title" : "invalidTitle");
  const description = t(done ? "doneBody" : valid ? "body" : "invalidBody");
  const form = valid && !done && (
    <form action="/api/referral-invites/unsubscribe" method="post">
      <input type="hidden" name="t" value={query.t} />
      <input type="hidden" name="confirm" value="unsubscribe" />
      <input type="hidden" name="locale" value={locale} />
      <Button
        type="submit"
        className={redesign ? "min-h-11" : "text-foreground"}
      >
        {t("confirm")}
      </Button>
    </form>
  );

  if (redesign) {
    const entry = await getTranslations("redesign.join.invitation");
    return (
      <EntryFrame
        label={entry("label")}
        title={title}
        description={description}
      >
        {form || (
          <Button asChild variant="outline" className="min-h-11 shadow-none">
            <Link href="/communities">{entry("browse")}</Link>
          </Button>
        )}
      </EntryFrame>
    );
  }

  return (
    <PageMain className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center gap-5 px-6 py-16 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground text-base leading-relaxed">
        {description}
      </p>
      {form}
    </PageMain>
  );
}
