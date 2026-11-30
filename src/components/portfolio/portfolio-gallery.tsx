import type { ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  FolderOpen,
  Grid2X2,
  MessageCircle,
  Pin,
} from "lucide-react";
import { useTranslations } from "next-intl";

import { BlogCoverImage } from "@/components/blog/blog-cover-image";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { PortfolioPiece } from "@/server/members/portfolio";
import { PieceEditor } from "./piece-editor";
import { PieceInquiry } from "./piece-inquiry";

const focusLink =
  "focus-visible:outline-ring rounded-sm outline-offset-4 focus-visible:outline-2";

// Each text-only piece keeps its own cover when its position in the feed changes.
const coverColors = [
  "bg-[#dae8fb] text-[#263d62]",
  "bg-[#e7e0f5] text-[#42315b]",
  "bg-[#daebe1] text-[#294c42]",
  "bg-[#efdfdf] text-[#573638]",
] as const;

function TextCover({ piece }: { piece: PortfolioPiece }) {
  const sum = Array.from(piece.id).reduce(
    (value, char) => value + char.charCodeAt(0),
    0,
  );
  return (
    <div
      className={cn(
        "relative isolate flex min-h-38 items-end overflow-hidden p-5 @sm:min-h-44",
        coverColors[sum % coverColors.length],
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -top-28 -right-16 -z-10 size-60 rounded-full border-[24px] border-current opacity-[.055]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-16 -right-4 -z-10 size-36 rounded-full border border-current opacity-[.12]"
      />
      <h3 className="max-w-[18ch] text-[1.7rem] leading-[1.08] font-semibold tracking-[-.045em] [overflow-wrap:anywhere]">
        {piece.title}
      </h3>
    </div>
  );
}

function PieceCard({
  piece,
  viewerId,
  signIn,
  featured,
}: {
  piece: PortfolioPiece;
  viewerId?: string;
  signIn: string;
  featured: boolean;
}) {
  const t = useTranslations("portfolio");
  const coverImage = piece.images[0];
  return (
    <article
      className={cn(
        "bg-card @container/card flex min-w-0 flex-col overflow-hidden rounded-2xl border",
        featured && "@2xl:col-span-full @2xl:grid @2xl:grid-cols-[1.1fr_1fr]",
      )}
    >
      {coverImage ? (
        <div
          className={cn(
            "bg-muted relative min-w-0",
            featured && "@2xl:min-h-56",
          )}
        >
          <a
            href={coverImage}
            target="_blank"
            rel="noreferrer"
            aria-label={t("viewImage", { number: 1, title: piece.title })}
            className="focus-visible:outline-ring block outline-offset-[-4px] focus-visible:outline-2"
          >
            <BlogCoverImage
              src={coverImage}
              width={800}
              height={400}
              sizes="(max-width: 720px) 100vw, (max-width: 1100px) 50vw, 33vw"
              alt={t("imageAlt", { title: piece.title, number: 1 })}
              className={cn(
                "aspect-[2/1] w-full object-cover",
                featured && "@2xl:absolute @2xl:inset-0 @2xl:h-full",
              )}
            />
          </a>
          {piece.images.length > 1 && (
            <div className="absolute right-3 bottom-3 flex gap-1">
              {piece.images.slice(1).map((url, i) => (
                <a
                  key={i}
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="bg-card focus-visible:outline-ring rounded-md border-2 border-white shadow-sm outline-offset-2 focus-visible:outline-2"
                  aria-label={t("viewImage", {
                    number: i + 2,
                    title: piece.title,
                  })}
                >
                  <BlogCoverImage
                    src={url}
                    width={80}
                    height={80}
                    sizes="40px"
                    alt=""
                    className="size-10 rounded-sm object-cover"
                  />
                </a>
              ))}
            </div>
          )}
        </div>
      ) : (
        <TextCover piece={piece} />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 sm:p-5">
        {featured && (
          <span className="text-muted-foreground flex items-center gap-1.5 text-xs font-medium">
            <Pin aria-hidden className="size-3.5" />
            {t("featured")}
          </span>
        )}
        {coverImage && (
          <h3 className="text-foreground text-xl leading-tight font-semibold tracking-tight [overflow-wrap:anywhere]">
            {piece.title}
          </h3>
        )}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link
            href={`/members/${piece.ownerId}/work`}
            className={cn(
              focusLink,
              "inline-flex min-w-0 items-center gap-2 text-sm font-medium underline-offset-4 hover:underline",
            )}
          >
            {piece.avatarUrl ? (
              <BlogCoverImage
                src={piece.avatarUrl}
                width={56}
                height={56}
                sizes="28px"
                alt=""
                className="size-7 shrink-0 rounded-full object-cover"
              />
            ) : (
              <span
                aria-hidden
                className="bg-muted text-muted-foreground grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold"
              >
                {Array.from(piece.name.trim())[0]?.toLocaleUpperCase()}
              </span>
            )}
            <span className="truncate">{piece.name}</span>
          </Link>
          {piece.available && (
            <span className="text-success inline-flex items-center gap-1.5 text-xs font-medium">
              <span aria-hidden className="bg-success size-1.5 rounded-full" />
              {t("hire")}
            </span>
          )}
        </div>
        {piece.description.length > 180 ? (
          <details className="group text-sm leading-relaxed">
            <summary
              className={cn(
                focusLink,
                "cursor-pointer list-none [&::-webkit-details-marker]:hidden",
              )}
            >
              <span className="text-muted-foreground line-clamp-3 [overflow-wrap:anywhere] whitespace-pre-wrap group-open:hidden">
                {piece.description}
              </span>
              <span className="font-medium underline underline-offset-4">
                {t("readMore")}
              </span>
            </summary>
            <p className="text-muted-foreground [overflow-wrap:anywhere] whitespace-pre-wrap">
              {piece.description}
            </p>
          </details>
        ) : (
          <p className="text-muted-foreground text-sm leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap">
            {piece.description}
          </p>
        )}
        {(piece.link !== null ||
          piece.ownerId === viewerId ||
          piece.available) && (
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            {piece.link && (
              <a
                href={piece.link}
                target="_blank"
                rel="ugc noopener noreferrer"
                className={cn(
                  focusLink,
                  "inline-flex min-h-10 items-center gap-1 text-sm font-medium underline-offset-4 hover:underline",
                )}
              >
                {t("visit")}
                <ArrowUpRight aria-hidden className="size-3.5" />
              </a>
            )}
            {piece.ownerId === viewerId ? (
              <PieceEditor piece={piece} />
            ) : (
              piece.available &&
              (viewerId ? (
                <PieceInquiry
                  ownerId={piece.ownerId}
                  title={piece.title}
                  makerName={piece.name}
                />
              ) : (
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="min-h-10 rounded-full"
                >
                  <Link href={signIn}>
                    <MessageCircle aria-hidden />
                    {t("ask")}
                  </Link>
                </Button>
              ))
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export function PortfolioGallery({
  pieces,
  ownerId,
  viewerId,
  available = false,
  signIn = "/auth/signin",
  shareAction,
  notice,
  pagination,
}: {
  pieces: PortfolioPiece[];
  ownerId?: string;
  viewerId?: string;
  available?: boolean;
  signIn?: string;
  shareAction?: ReactNode;
  notice?: ReactNode;
  pagination?: ReactNode;
}) {
  const t = useTranslations("portfolio");
  return (
    <section aria-label={t("portfolio")} className="@container min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        {ownerId ? (
          <h2 className="text-2xl leading-tight font-semibold tracking-tight">
            {pieces[0]
              ? t("portfolioBy", { name: pieces[0].name })
              : t("portfolio")}
          </h2>
        ) : (
          <div>
            <h1 className="text-[2rem] leading-tight font-semibold tracking-[-.045em] sm:text-[2.5rem]">
              {t("explore")}
            </h1>
            <p className="text-muted-foreground mt-1.5 max-w-xl text-sm leading-relaxed sm:text-base">
              {t("intro")}
            </p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          {ownerId && (
            <Link
              className={cn(
                focusLink,
                "text-muted-foreground hover:text-foreground inline-flex min-h-10 items-center gap-1.5 text-sm font-medium",
              )}
              href="/work"
            >
              {t("explore")}
              <ArrowRight aria-hidden className="size-4" />
            </Link>
          )}
          {shareAction}
        </div>
      </div>
      {notice}
      {!ownerId && (
        <nav aria-label={t("filter")} className="mt-5 flex gap-5 border-b">
          {(
            [
              { active: false, href: "/work", label: t("all"), Icon: Grid2X2 },
              {
                active: true,
                href: "/work?hire=1",
                label: t("hire"),
                Icon: BriefcaseBusiness,
              },
            ] as const
          ).map(({ active, href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={available === active ? "page" : undefined}
              className={cn(
                focusLink,
                "-mb-px inline-flex min-h-11 items-center gap-2 rounded-none border-b-2 px-0.5 text-sm font-medium",
                available === active
                  ? "border-foreground text-foreground"
                  : "text-muted-foreground hover:text-foreground border-transparent",
              )}
            >
              <Icon aria-hidden className="size-4" />
              {label}
            </Link>
          ))}
        </nav>
      )}
      {pieces.length ? (
        <div
          className={cn(
            "mt-5 grid grid-cols-1 gap-4 @2xl:grid-cols-2",
            !ownerId && "@5xl:grid-cols-3",
          )}
        >
          {pieces.map((piece) => (
            <PieceCard
              key={piece.id}
              piece={piece}
              featured={!!ownerId && piece.featured}
              viewerId={viewerId}
              signIn={signIn}
            />
          ))}
        </div>
      ) : (
        <div className="bg-muted/35 mt-5 flex flex-col items-center gap-3 rounded-2xl border border-dashed px-5 py-10 text-center">
          <FolderOpen aria-hidden className="text-muted-foreground size-7" />
          <p className="text-muted-foreground text-sm">
            {t(available ? "emptyHire" : "empty")}
          </p>
          {available && (
            <Link
              href="/work"
              className={cn(
                focusLink,
                "text-sm font-medium underline underline-offset-4",
              )}
            >
              {t("all")}
            </Link>
          )}
        </div>
      )}
      {pagination}
    </section>
  );
}
