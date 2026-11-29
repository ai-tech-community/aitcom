import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { HUB_OPEN_HREF } from "@/lib/join-path";

/**
 * Guest: hard www /en/join (plus page UTMs on `guestHref`).
 * Signed-in Hub member: Open Hub forum — never Join.
 */
export function PromoteJoinCta({
  promoteJoin,
  guestHref,
  guestLabel,
  hubLabel,
  variant = "default",
  quiet = false,
}: {
  promoteJoin: boolean;
  guestHref: string;
  guestLabel: string;
  hubLabel: string;
  variant?: "default" | "outline";
  quiet?: boolean;
}) {
  const guestIsAbsolute = /^https?:\/\//.test(guestHref);

  if (quiet) {
    const className =
      "text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline";
    if (!promoteJoin)
      return (
        <Link href={HUB_OPEN_HREF} className={className}>
          {hubLabel}
        </Link>
      );
    if (guestIsAbsolute)
      return (
        <a href={guestHref} className={className}>
          {guestLabel}
        </a>
      );
    return (
      <Link href={guestHref} className={className}>
        {guestLabel}
      </Link>
    );
  }

  return (
    <Button asChild variant={variant}>
      {promoteJoin ? (
        guestIsAbsolute ? (
          <a href={guestHref}>{guestLabel}</a>
        ) : (
          <Link href={guestHref}>{guestLabel}</Link>
        )
      ) : (
        <Link href={HUB_OPEN_HREF}>{hubLabel}</Link>
      )}
    </Button>
  );
}
