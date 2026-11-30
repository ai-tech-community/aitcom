import { getLocale, getTranslations } from "next-intl/server";
import { OwnerOnlyNotice } from "@/components/members/owner-only-notice";
import { PROFILE_SETTINGS_HREF } from "@/lib/dashboard-routes";
import { loadProfileGate } from "@/server/members/profile-access";
import { db } from "@/server/db";
import { getPathname, Link } from "@/i18n/navigation";
import { readPortfolio } from "@/server/members/portfolio";
import { PieceEditor } from "./piece-editor";
import { PieceInquiry } from "./piece-inquiry";

export async function PortfolioList({
  ownerId,
  available = false,
  pageValue,
}: {
  ownerId?: string;
  available?: boolean;
  pageValue?: string;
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
  if (ownerId && !isOwner && !pieces.length && page === 1) return null;
  const base = ownerId ? `/members/${ownerId}/work` : "/work";
  const href = (n: number) =>
    base +
    "?" +
    new URLSearchParams({ ...(available && { hire: "1" }), page: String(n) });
  const signIn =
    "/auth/signin?redirect=" +
    encodeURIComponent(
      getPathname({ locale: await getLocale(), href: href(page) }),
    );
  const viewerGate =
    !ownerId && viewerId
      ? await loadProfileGate(db, { userId: viewerId, viewerId })
      : null;
  return (
    <section aria-label={t("portfolio")} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {ownerId ? (
          <>
            <h2 className="text-2xl font-semibold">{t("portfolio")}</h2>
            <Link className="underline" href="/work">
              {t("explore")}
            </Link>
          </>
        ) : (
          <nav className="flex gap-2" aria-label={t("filter")}>
            {(
              [
                [false, t("all")],
                [true, t("hire")],
              ] as const
            ).map(([value, label]) => (
              <Link
                key={label}
                href={value ? "/work?hire=1" : "/work"}
                aria-current={value === available ? "page" : undefined}
                className={
                  value === available
                    ? "bg-foreground text-background rounded-full px-4 py-2"
                    : "rounded-full border px-4 py-2"
                }
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
      </div>
      {viewerGate && <OwnerOnlyNotice reach={viewerGate.reach} />}
      {(isOwner || !ownerId) &&
        (viewerId ? (
          isOwner || viewerGate ? (
            <PieceEditor />
          ) : (
            <Link className="underline" href={PROFILE_SETTINGS_HREF}>
              {t("setup")}
            </Link>
          )
        ) : (
          <Link className="underline" href={signIn}>
            {t("signInShare")}
          </Link>
        ))}
      {!pieces.length && (
        <p className="text-muted-foreground py-8">
          {t(available ? "emptyHire" : "empty")}
        </p>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        {pieces.map((piece) => (
          <article
            key={piece.id}
            className="bg-card min-w-0 space-y-3 rounded-xl border p-5"
          >
            {piece.images.length > 0 && (
              <div className="grid gap-2">
                {piece.images.map((url, i) => (
                  <img
                    key={i}
                    src={url}
                    loading="lazy"
                    alt={t("imageAlt", { title: piece.title, number: i + 1 })}
                    className="max-h-72 w-full rounded object-contain"
                  />
                ))}
              </div>
            )}
            {ownerId && piece.featured && (
              <p className="text-xs font-semibold uppercase">{t("featured")}</p>
            )}
            <h3 className="text-xl font-semibold break-words">{piece.title}</h3>
            {!ownerId && (
              <Link
                className="text-sm underline"
                href={`/members/${piece.ownerId}/work`}
              >
                {piece.name}
              </Link>
            )}
            <p className="break-words whitespace-pre-wrap">
              {piece.description}
            </p>
            {piece.link && (
              <a
                className="block underline"
                href={piece.link}
                rel="ugc noopener noreferrer"
                target="_blank"
              >
                {t("visit")}
              </a>
            )}
            {piece.available && (
              <p className="text-sm font-medium">{t("available")}</p>
            )}
            {piece.ownerId === viewerId ? (
              <PieceEditor piece={piece} />
            ) : (
              piece.available &&
              (viewerId ? (
                <PieceInquiry ownerId={piece.ownerId} title={piece.title} />
              ) : (
                <Link className="underline" href={signIn}>
                  {t("ask")}
                </Link>
              ))
            )}
          </article>
        ))}
      </div>
      <div className="flex gap-4">
        {page > 1 && (
          <Link className="underline" href={href(page - 1)}>
            {t("previous")}
          </Link>
        )}
        {more && (
          <Link className="underline" href={href(page + 1)}>
            {t("next")}
          </Link>
        )}
      </div>
    </section>
  );
}
