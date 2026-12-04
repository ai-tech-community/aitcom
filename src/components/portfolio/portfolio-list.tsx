import { getLocale, getTranslations } from "next-intl/server";
import { OwnerOnlyNotice } from "@/components/members/owner-only-notice";
import {
  PORTFOLIOS_HREF,
  portfolioHref,
  portfolioIntentParams,
  type PortfolioIntent,
} from "@/lib/portfolio-routes";
import { PROFILE_SETTINGS_HREF } from "@/lib/dashboard-routes";
import { loadProfileGate } from "@/server/members/profile-access";
import { db } from "@/server/db";
import { getPathname, Link } from "@/i18n/navigation";
import { readPortfolio } from "@/server/members/portfolio";
import { ClearIntent } from "./clear-intent";
import { PieceEditor } from "./piece-editor";
import { PortfolioGallery } from "./portfolio-gallery";
import { Button } from "@/components/ui/button";

export async function PortfolioList({
  ownerId,
  standalone = false,
  available = false,
  pageValue,
  intent = {},
}: {
  ownerId?: string;
  standalone?: boolean;
  available?: boolean;
  pageValue?: string | string[];
  /** What the visitor came back from sign-in to do. */
  intent?: PortfolioIntent;
}) {
  const requested = Number(pageValue);
  const page =
    Number.isSafeInteger(requested) && requested > 0 && requested < 1000000
      ? requested
      : 1;
  const [{ pieces, more, viewerId }, t] = await Promise.all([
    readPortfolio({ ownerId, available, page }),
    getTranslations("portfolio"),
  ]);
  const isOwner = Boolean(ownerId && ownerId === viewerId);
  if (!standalone && ownerId && !isOwner && !pieces.length && page === 1)
    return null;
  const base =
    standalone && ownerId
      ? portfolioHref(ownerId)
      : ownerId
        ? `/members/${ownerId}/work`
        : PORTFOLIOS_HREF;
  const href = (n: number, returnIntent: PortfolioIntent = {}) =>
    base +
    "?" +
    new URLSearchParams({
      ...(available && { hire: "1" }),
      page: String(n),
      ...portfolioIntentParams(returnIntent),
    }).toString();
  const locale = await getLocale();
  const signIn = (returnIntent: PortfolioIntent) =>
    "/auth/signin?redirect=" +
    encodeURIComponent(getPathname({ locale, href: href(page, returnIntent) }));
  const askSignIn = Object.fromEntries(
    pieces.map(({ id }) => [id, signIn({ ask: id })]),
  );
  const viewerGate =
    !ownerId && viewerId
      ? await loadProfileGate(db, { userId: viewerId, viewerId })
      : null;
  const hasIntent = Boolean(intent.ask ?? intent.add);
  return (
    <>
      {hasIntent && <ClearIntent />}
      <PortfolioGallery
        standalone={standalone}
        pieces={pieces}
        ownerId={ownerId}
        viewerId={viewerId}
        available={available}
        askSignIn={askSignIn}
        askPieceId={intent.ask}
        notice={viewerGate && <OwnerOnlyNotice reach={viewerGate.reach} />}
        shareAction={
          (isOwner || !ownerId) &&
          (viewerId && (isOwner || viewerGate) ? (
            <PieceEditor defaultOpen={intent.add} />
          ) : (
            <Button asChild variant="ink" className="rounded-full">
              <Link
                href={viewerId ? PROFILE_SETTINGS_HREF : signIn({ add: true })}
              >
                {t(viewerId ? "setup" : "signInShare")}
              </Link>
            </Button>
          ))
        }
        pagination={
          (more || page > 1) && (
            <div className="mt-6 flex justify-center gap-3">
              {page > 1 && (
                <Button asChild variant="outline">
                  <Link href={href(page - 1)}>{t("previous")}</Link>
                </Button>
              )}
              {more && (
                <Button asChild variant="outline">
                  <Link href={href(page + 1)}>{t("next")}</Link>
                </Button>
              )}
            </div>
          )
        }
      />
    </>
  );
}
