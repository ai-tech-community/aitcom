import { ArrowDown, ArrowUp, ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionLabel } from "@/components/ui/section-label";
import { Link } from "@/i18n/navigation";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { cn } from "@/lib/utils";
import { magazinePath, magazineSettingsPath } from "@/lib/magazines/paths";
import { roleCan, type MagazineRole } from "@/lib/magazines/roles";
import type { IssueStatus } from "@/lib/magazines/values";
import type {
  CommunityMagazineTabData,
  IssueCard,
} from "@/server/magazines/reading";

import { ContributorDesk } from "../editor/contributor-desk";
import { EditorDesk } from "../editor/editor-desk";
import { FeaturedIssue } from "../reading/featured-issue";
import { IssueCoverCard } from "../reading/issue-cover-card";
import { IssueVisibilityBadge } from "../reading/issue-visibility-badge";
import { SubscribeButton } from "../reading/subscribe-button";

/** Desk choice follows capabilities, so role changes stay in roles.ts. */
function deskFor(role: MagazineRole | null): "edit" | "write" | null {
  if (roleCan(role, "edit")) return "edit";
  if (roleCan(role, "write")) return "write";
  return null;
}

/** A community without a magazine, as its editors see it (preflight F8). */
function StartMagazine({ communitySlug }: { communitySlug: string }) {
  const t = useTranslations("magazineEditor.tab");
  const redesign = isOpenCommunitiesEnabled();
  return (
    <EmptyState
      className={
        redesign ? "items-start border-y px-0 text-left" : "rounded-lg border"
      }
      title={t("startTitle")}
      description={t("startDescription")}
      action={
        <Button
          variant="ink"
          size="sm"
          className={cn(redesign && "min-h-11 sm:min-h-8")}
          asChild
        >
          <Link href={magazineSettingsPath(communitySlug)}>{t("start")}</Link>
        </Button>
      }
    />
  );
}

function unpublishedStatus(status: IssueStatus): "draft" | "scheduled" | null {
  switch (status) {
    case "draft":
    case "scheduled":
      return status;
    case "published":
      return null;
  }
}

/**
 * Unpublished issues for an editor, labelled by status. Readers never get
 * this list. Covers still open the issue (editors can read a draft); the
 * desk below is where they edit it.
 */
function DraftIssues({ issues }: { issues: IssueCard[] }) {
  const t = useTranslations("magazineEditor.tab");
  const labelId = useId();
  return (
    <section aria-labelledby={labelId} className="flex flex-col gap-5">
      <SectionLabel id={labelId}>{t("drafts")}</SectionLabel>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 @xl:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-6">
        {issues.map((issue) => {
          const status = unpublishedStatus(issue.status);
          return (
            <li key={issue.id} className="min-w-0">
              <IssueCoverCard
                issue={issue}
                badge={
                  status ? (
                    <Badge variant="secondary" className="font-normal">
                      {status === "draft"
                        ? t("status.draft")
                        : t("status.scheduled")}
                    </Badge>
                  ) : null
                }
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Older published issues as a shelf of covers, newest first. */
function PastIssues({ issues }: { issues: IssueCard[] }) {
  const t = useTranslations("magazineEditor.tab");
  const labelId = useId();
  return (
    <section aria-labelledby={labelId} className="flex flex-col gap-5">
      <SectionLabel id={labelId}>{t("pastIssues")}</SectionLabel>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8 @xl:grid-cols-3 @3xl:grid-cols-4 @5xl:grid-cols-6">
        {issues.map((issue) => (
          <li key={issue.id} className="min-w-0">
            <IssueCoverCard
              issue={issue}
              badge={
                <IssueVisibilityBadge visibility={issue.effectiveVisibility} />
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The community's Magazine tab (spec flow 5): the latest issue large with
 * "Read the issue" in ink (the community frame's Join is this page's one
 * orange action, One Voice Rule), then the archive shelf
 * of older covers. Writers get their desk, chosen by capability. Server-rendered from
 * `loadCommunityMagazineTab`; a community without a magazine reaches this
 * only for editors (the page answers 404 for everyone else).
 *
 * Columns follow the tab's own width (`@container`), not the screen's: the
 * community rail takes part of the screen.
 */
export function MagazineTab({
  data,
  communitySlug,
}: {
  data: CommunityMagazineTabData;
  communitySlug: string;
}) {
  const t = useTranslations("magazineEditor.tab");
  const latestId = useId();
  const deskId = useId();
  const shelfId = useId();
  const redesign = isOpenCommunitiesEnabled();
  const tRedesign = useTranslations("redesign.magazine");
  const tEditor = useTranslations("magazineEditor");
  const { magazine, latest, issues, viewerIsEditor, viewerRole, draftIssues } =
    data;

  if (!magazine) {
    return viewerIsEditor ? (
      <StartMagazine communitySlug={communitySlug} />
    ) : null;
  }

  const desk = deskFor(viewerRole);
  const DeskArrow = redesign ? ArrowUp : ArrowDown;
  const past = latest
    ? issues.filter((issue) => issue.id !== latest.id)
    : issues;

  const deskPanel = desk && (
    <div id={deskId} tabIndex={-1} className="scroll-mt-24">
      {desk === "edit" ? (
        <EditorDesk
          slug={communitySlug}
          canManage={roleCan(viewerRole, "manage")}
        />
      ) : (
        <ContributorDesk slug={communitySlug} />
      )}
    </div>
  );
  const shelfActions = (
    <div
      className={cn(
        "flex min-w-0 flex-wrap items-start gap-x-4 gap-y-3",
        redesign
          ? "pb-5 [&_[data-slot=button]]:min-h-11 sm:[&_[data-slot=button]]:min-h-8"
          : "border-b pb-5",
      )}
    >
      <Button variant="outline" size="sm" asChild>
        <Link href={magazinePath(magazine)}>
          {t("magazinePage")}
          <ArrowUpRight aria-hidden="true" />
        </Link>
      </Button>
      <SubscribeButton
        magazineSlug={magazine.slug}
        magazineName={magazine.name}
      />
      {desk && (
        <a
          href={`#${deskId}`}
          className={cn(
            "text-muted-foreground hover:text-foreground inline-flex min-h-8 items-center gap-1.5 text-sm underline underline-offset-4",
            redesign && "min-h-11 sm:min-h-8",
          )}
        >
          {desk === "edit"
            ? tEditor("desk.label")
            : tEditor("contributorDesk.label")}
          <DeskArrow aria-hidden="true" className="size-3.5" />
        </a>
      )}
    </div>
  );
  const latestIssue = latest ? (
    <section aria-labelledby={latestId}>
      <FeaturedIssue
        issue={latest}
        labelId={latestId}
        label={t("latest")}
        variant="community"
      />
    </section>
  ) : viewerIsEditor && draftIssues.length > 0 ? null : (
    <EmptyState
      className="rounded-lg border"
      title={t("emptyTitle")}
      description={
        viewerIsEditor
          ? redesign
            ? tRedesign("emptyEditor")
            : t("emptyEditorDescription")
          : t("emptyDescription", { magazine: magazine.name })
      }
    />
  );

  const shelf = (
    <>
      {redesign ? shelfActions : latestIssue}
      {redesign ? latestIssue : shelfActions}
      {past.length > 0 && <PastIssues issues={past} />}
      {viewerIsEditor && draftIssues.length > 0 && (
        <DraftIssues issues={draftIssues} />
      )}
    </>
  );

  return (
    <div
      className={cn(
        "@container flex min-w-0 flex-col gap-7 @3xl:gap-9",
        redesign && "mx-auto w-full max-w-5xl",
      )}
    >
      <header
        className={cn(
          "flex min-w-0 flex-col gap-2",
          redesign && "border-b pb-5",
        )}
      >
        <h2 className="font-community-heading text-3xl leading-tight font-semibold tracking-tight text-balance break-words @2xl:text-4xl">
          {magazine.name}
        </h2>
        {magazine.description && (
          <p className="text-muted-foreground max-w-[65ch] text-sm leading-relaxed break-words @2xl:text-base">
            {magazine.description}
          </p>
        )}
        {redesign && desk && (
          <Button
            variant="ghost"
            size="sm"
            className="min-h-11 self-start sm:min-h-8"
            asChild
          >
            <a href={`#${shelfId}`}>
              {tRedesign("readerShelf")}
              <ArrowDown aria-hidden="true" />
            </a>
          </Button>
        )}
      </header>

      {redesign && deskPanel}
      {redesign ? (
        <section
          id={shelfId}
          tabIndex={-1}
          className="flex scroll-mt-24 flex-col gap-7 border-t pt-6 @3xl:gap-9 [&_[data-slot=button]]:min-h-11 sm:[&_[data-slot=button]]:min-h-0"
        >
          {shelf}
        </section>
      ) : (
        <>
          {shelf}
          {deskPanel}
        </>
      )}
    </div>
  );
}
