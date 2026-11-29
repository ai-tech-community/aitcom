import { useTranslations } from "next-intl";
import { ArrowUpRight, Pencil } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/badge";
import { useHubExtras } from "@/components/hub-extras/hub-extras-frame";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StartupsFounders } from "@/components/investigations/startups-founders";
import { StartupUsesAiBadge } from "@/components/investigations/startup-uses-ai-badge";
import { StartupLogo } from "@/components/investigations/startups-logo";
import { StartupsSourceChips } from "@/components/investigations/startups-source-chips";
import {
  STARTUP_CATEGORY_LABELS,
  buildStartupJobsPath,
  buildStartupProfilePath,
  displayStartupFounders,
  displayStartupSourceChips,
  formatStartupExitBadge,
  presentText,
  sanitizeStartupDescription,
  type StartupLocale,
  type StartupPublicCard,
} from "@/lib/investigations/startups";
import { cn } from "@/lib/utils";

const stickyCompany =
  "bg-background group-hover:bg-muted/50 sticky left-0 z-10 max-w-sm min-w-52 whitespace-normal sm:min-w-64";
const columnHead =
  "text-muted-foreground font-mono text-xs tracking-wider uppercase";
const cell = "py-3 align-top";

export type StartupsDirectoryTableCopy = {
  companyColumn: string;
  categoryColumn: string;
  regionColumn: string;
  statusColumn: string;
  sourcesColumn: string;
  linksColumn: string;
  foundersColumn: string;
  openRoles: (count: number) => string;
  openHomepage: string;
  edit: string;
  caption: string;
  usesAi: string;
  pendingReview: string;
};

function companyFacts(card: StartupPublicCard, locale: StartupLocale) {
  const region = presentText(card.region);
  const stage = presentText(card.stage);
  const exitBadge = formatStartupExitBadge(card, locale);
  return {
    region,
    stage,
    exitBadge,
    status:
      stage != null ||
      exitBadge != null ||
      card.openRoleCount > 0 ||
      card.listingStatus === "pending",
    sources: displayStartupSourceChips(card.sources, locale).length > 0,
  };
}

const optionalColumns = ["region", "status", "sources"] as const;
export function StartupsDirectoryTable({
  companies,
  locale,
  isModerator,
  copy,
  onEdit,
}: {
  companies: StartupPublicCard[];
  locale: StartupLocale;
  isModerator: boolean;
  copy: StartupsDirectoryTableCopy;
  onEdit?: (card: StartupPublicCard) => void;
}) {
  const redesigned = useHubExtras();
  const list = useTranslations("redesign.hubExtras.list");
  const headingClass = redesigned ? "border-border border-b" : columnHead;
  const rows = companies.map((card) => ({
    card,
    facts: companyFacts(card, locale),
  }));
  const columns = optionalColumns.filter(
    (key) => !redesigned || rows.some(({ facts }) => Boolean(facts[key])),
  );
  return (
    <div className="border-border overflow-hidden rounded-xl border">
      <Table className="border-separate border-spacing-0">
        <TableCaption className="sr-only">{copy.caption}</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead
              scope="col"
              className={cn(
                stickyCompany,
                !redesigned && "border-r",
                headingClass,
              )}
            >
              {copy.companyColumn}
            </TableHead>
            <TableHead scope="col" className={headingClass}>
              {copy.categoryColumn}
            </TableHead>
            {columns.includes("region") ? (
              <TableHead
                scope="col"
                className={headingClass}
                title={redesigned ? list("regionMeaning") : undefined}
              >
                {copy.regionColumn}
              </TableHead>
            ) : null}
            {columns.includes("status") ? (
              <TableHead
                scope="col"
                className={headingClass}
                title={redesigned ? list("statusMeaning") : undefined}
              >
                {copy.statusColumn}
              </TableHead>
            ) : null}
            {columns.includes("sources") ? (
              <TableHead
                scope="col"
                className={headingClass}
                title={redesigned ? list("sourcesMeaning") : undefined}
              >
                {copy.sourcesColumn}
              </TableHead>
            ) : null}
            <TableHead
              scope="col"
              className={redesigned ? headingClass : undefined}
            >
              <span className="sr-only">{copy.linksColumn}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ card, facts }) => (
            <CompanyRow
              key={card.id}
              card={card}
              facts={facts}
              columns={columns}
              locale={locale}
              isModerator={isModerator}
              copy={copy}
              onEdit={onEdit}
            />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function CompanyRow({
  card,
  facts,
  columns,
  locale,
  isModerator,
  copy,
  onEdit,
}: {
  card: StartupPublicCard;
  facts: ReturnType<typeof companyFacts>;
  columns: readonly (typeof optionalColumns)[number][];
  locale: StartupLocale;
  isModerator: boolean;
  copy: StartupsDirectoryTableCopy;
  onEdit?: (card: StartupPublicCard) => void;
}) {
  const redesigned = useHubExtras();
  const list = useTranslations("redesign.hubExtras.list");
  const firstMissing = redesigned
    ? columns.find((key) => !facts[key])
    : undefined;
  const missing = (
    <span className="text-muted-foreground">{list("notListed")}</span>
  );
  const { region, stage, exitBadge } = facts;
  const founders = displayStartupFounders(card.founders);
  const description = sanitizeStartupDescription(card.description);

  return (
    <TableRow id={card.id} data-startup-card={card.id} className="group">
      <TableCell className={cn(stickyCompany, !redesigned && "border-r", cell)}>
        <div className="flex items-start gap-3">
          <StartupLogo card={card} size="sm" />
          <div className="flex min-w-0 flex-col gap-1">
            {card.listingStatus === "pending" ? (
              <span className="font-medium">{card.name}</span>
            ) : (
              <Link
                href={buildStartupProfilePath(card.slug)}
                data-startup-profile=""
                className="w-fit font-medium underline-offset-4 hover:underline"
              >
                {card.name}
              </Link>
            )}
            {description ? (
              <span
                data-startup-description=""
                className="text-muted-foreground line-clamp-2 text-sm"
              >
                {description}
              </span>
            ) : null}
            {founders.length > 0 ? (
              <div className="pt-1">
                <StartupsFounders
                  founders={founders}
                  label={copy.foundersColumn}
                  compact
                />
              </div>
            ) : null}
          </div>
        </div>
      </TableCell>
      <TableCell className={cell}>
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary">
            {STARTUP_CATEGORY_LABELS[card.category][locale]}
          </Badge>
          <StartupUsesAiBadge usesAi={card.usesAi} label={copy.usesAi} />
        </div>
      </TableCell>
      {columns.includes("region") ? (
        <TableCell className={cn(cell, "min-w-40 whitespace-normal")}>
          {region ? (
            <span data-startup-region={region}>{region}</span>
          ) : firstMissing === "region" ? (
            missing
          ) : null}
        </TableCell>
      ) : null}
      {columns.includes("status") ? (
        <TableCell className={cn(cell, "min-w-32 whitespace-normal")}>
          <div className="flex flex-wrap items-center gap-1.5">
            {card.listingStatus === "pending" ? (
              <Badge variant="warning" data-startup-pending="">
                {copy.pendingReview}
              </Badge>
            ) : null}
            {exitBadge ? (
              <Badge
                variant="outline"
                data-startup-exit={card.exitStatus ?? ""}
              >
                {exitBadge}
              </Badge>
            ) : null}
            {card.openRoleCount > 0 ? (
              <Badge asChild variant="outline">
                <Link
                  href={buildStartupJobsPath({ company: card.slug })}
                  data-startup-jobs=""
                  data-hub-touch=""
                >
                  {copy.openRoles(card.openRoleCount)}
                </Link>
              </Badge>
            ) : null}
            {firstMissing === "status" ? missing : null}
            {stage ? (
              <span
                data-startup-stage={stage}
                className="text-muted-foreground text-sm"
              >
                {stage}
              </span>
            ) : null}
          </div>
        </TableCell>
      ) : null}
      {columns.includes("sources") ? (
        <TableCell className={cn(cell, "min-w-48 whitespace-normal")}>
          <StartupsSourceChips
            sources={card.sources}
            locale={locale}
            empty={firstMissing === "sources" ? missing : null}
          />
        </TableCell>
      ) : null}
      <TableCell className={cn(cell, "w-0")}>
        <div className="flex items-center justify-end gap-0.5">
          <Button asChild variant="ghost" size="icon-sm">
            <a
              href={card.homepage}
              rel="noopener noreferrer"
              data-startup-homepage=""
              title={copy.openHomepage}
            >
              <ArrowUpRight aria-hidden="true" />
              <span className="sr-only">{copy.openHomepage}</span>
            </a>
          </Button>
          {isModerator ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              title={copy.edit}
              onClick={() => onEdit?.(card)}
            >
              <Pencil aria-hidden="true" />
              <span className="sr-only">{copy.edit}</span>
            </Button>
          ) : null}
        </div>
      </TableCell>
    </TableRow>
  );
}
