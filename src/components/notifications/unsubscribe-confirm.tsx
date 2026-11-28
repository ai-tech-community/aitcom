import { ArrowLeft, Settings2 } from "lucide-react";
import { PageMain } from "@/components/page-main";
import type { AppLocale } from "@/i18n/messages";
import { Button, buttonVariants } from "@/components/ui/button";
import { SectionLabel } from "@/components/ui/section-label";
import { Link } from "@/i18n/navigation";
import { NOTIFICATION_SETTINGS_HREF } from "@/lib/dashboard-routes";

export type UnsubscribeCopy = {
  kicker: string;
  title: string;
  body: string;
  action: string;
  doneTitle: string;
  doneBody: string;
  invalidTitle: string;
  invalidBody: string;
  settings?: string;
  hub?: string;
};

/** Confirm page for an unsubscribe link. The POST, not this render, opts out. */
export function UnsubscribeConfirm({
  status,
  token,
  locale,
  copy,
}: {
  status: "ready" | "done" | "invalid";
  token?: string;
  locale: AppLocale;
  copy: UnsubscribeCopy;
}) {
  const title =
    status === "done"
      ? copy.doneTitle
      : status === "ready"
        ? copy.title
        : copy.invalidTitle;
  const body =
    status === "done"
      ? copy.doneBody
      : status === "ready"
        ? copy.body
        : copy.invalidBody;

  const form =
    status === "ready" && token ? (
      <form method="post" action="/api/email/unsubscribe" className="mt-6">
        <input type="hidden" name="t" value={token} />
        <input type="hidden" name="confirm" value="unsubscribe" />
        <input type="hidden" name="locale" value={locale} />
        <button
          type="submit"
          className={buttonVariants({
            className: copy.hub ? "min-h-11" : undefined,
          })}
        >
          {copy.action}
        </button>
      </form>
    ) : null;

  if (copy.hub) {
    return (
      <PageMain className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-20">
        <SectionLabel as="p">{copy.kicker}</SectionLabel>
        <h1 className="mt-5 text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
          {title}
        </h1>
        <p
          className="text-muted-foreground mt-4 max-w-prose text-base leading-relaxed text-pretty"
          role={status === "done" ? "status" : undefined}
        >
          {body}
        </p>
        {form}
        <div className="border-border mt-8 flex flex-wrap items-center gap-x-2 gap-y-1 border-t pt-3">
          {copy.settings && (
            <Button asChild variant="ghost" className="min-h-11">
              <Link href={NOTIFICATION_SETTINGS_HREF}>
                <Settings2 aria-hidden />
                {copy.settings}
              </Link>
            </Button>
          )}
          <Button asChild variant="ghost" className="min-h-11">
            <Link href="/">
              <ArrowLeft aria-hidden />
              {copy.hub}
            </Link>
          </Button>
        </div>
      </PageMain>
    );
  }

  return (
    <PageMain className="mx-auto w-full max-w-lg px-4 py-16">
      <SectionLabel as="p">{copy.kicker}</SectionLabel>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-balance">
        {title}
      </h1>
      <div className="border-border mt-6 rounded-lg border p-6">
        <p
          className="text-sm text-pretty"
          role={status === "done" ? "status" : undefined}
        >
          {body}
        </p>
        {form}
        {copy.settings ? (
          <p className="mt-6 text-sm">
            <Link
              href={NOTIFICATION_SETTINGS_HREF}
              className="underline underline-offset-4"
            >
              {copy.settings}
            </Link>
          </p>
        ) : null}
      </div>
    </PageMain>
  );
}
