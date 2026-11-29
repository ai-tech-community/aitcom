// Shared rendering for registry-derived tool-catalog groups (gate badges +
// per-surface sections). Server component — used by /agents and the hackathon
// pre-lock briefing. Tool names/descriptions come from the MCP registry and
// are not translated; surface/gate labels come from the agentsCatalog
// namespace.
import { getTranslations } from "next-intl/server";

import { Badge } from "@/components/ui/badge";
import { SectionLabel } from "@/components/ui/section-label";

import type { CatalogGroup, ToolGate } from "@/server/mcp/catalog-meta";

const gateStyles: Record<ToolGate, string> = {
  collect: "text-muted-foreground border-border",
  public: "text-green-700 border-green-200 bg-green-50",
  read: "text-zinc-500 border-zinc-200",
  contribute: "text-primary border-primary/30 bg-primary/5",
  "self-profile": "text-zinc-600 border-zinc-300",
  commission: "text-amber-700 border-amber-200 bg-amber-50",
};

const hubGateVariants = {
  collect: "outline",
  public: "success",
  read: "secondary",
  contribute: "info",
  "self-profile": "outline",
  commission: "warning",
} as const satisfies Record<
  ToolGate,
  React.ComponentProps<typeof Badge>["variant"]
>;

export async function ToolCatalogList({
  groups,
  hubExtras = false,
}: {
  groups: CatalogGroup[];
  hubExtras?: boolean;
}) {
  const t = await getTranslations("agentsCatalog");
  const hubCopy = hubExtras
    ? await getTranslations("redesign.hubExtras.agentCatalog")
    : null;

  return (
    <>
      {groups.map((group) => (
        <div key={group.surface} className="mt-8">
          {hubExtras ? (
            <SectionLabel as="h3">
              {hubCopy &&
              (group.surface === "magazines" || group.surface === "classroom")
                ? hubCopy(group.surface)
                : t(`surfaces.${group.surface}`)}
            </SectionLabel>
          ) : (
            <h3 className="text-muted-foreground border-b pb-2 font-mono text-xs font-semibold tracking-widest uppercase">
              / {t(`surfaces.${group.surface}`)}
            </h3>
          )}
          <ul className="divide-border mt-1 divide-y">
            {group.tools.map((tool) => (
              <li
                key={tool.name}
                className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:gap-4"
              >
                <div
                  className={
                    hubExtras
                      ? "flex min-w-0 flex-wrap items-center gap-2 sm:w-64 sm:shrink-0"
                      : "flex shrink-0 items-center gap-2 sm:w-64"
                  }
                >
                  <code className="font-mono text-xs font-semibold">
                    {tool.name}
                  </code>
                  {hubExtras ? (
                    <Badge variant={hubGateVariants[tool.gate]}>
                      {t(`gates.${tool.gate}`)}
                    </Badge>
                  ) : (
                    <span
                      className={`rounded border px-1.5 py-0.5 font-mono text-xs font-semibold tracking-wider uppercase ${gateStyles[tool.gate]}`}
                    >
                      {t(`gates.${tool.gate}`)}
                    </span>
                  )}
                </div>
                <p className="text-muted-foreground min-w-0 text-xs leading-relaxed">
                  {tool.description}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}
