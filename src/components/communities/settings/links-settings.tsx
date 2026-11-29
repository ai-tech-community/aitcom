"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { ErrorState } from "@/components/ui/error-state";
import { SettingsSaveBar, useSettingsSaveFeedback } from "./settings-save-bar";
import { SettingsLoading } from "./settings-loading";
import { useSettingsExitWarning } from "./use-settings-exit-warning";
import { api } from "@/trpc/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Trash2, Plus } from "lucide-react";

interface LinkRow {
  label: string;
  url: string;
  emoji?: string;
}

export function LinksSettings({ slug }: { slug: string }) {
  const labels = useTranslations("redesign.adminSettings.labels");
  const t = useTranslations("communities.settings.links");
  const redesigned = isOpenCommunitiesEnabled();
  const status = useTranslations("redesign.adminSettings.general");
  const utils = api.useUtils();
  const { data, isLoading, isError, refetch } = api.links.list.useQuery({
    communitySlug: slug,
  });
  const [rows, setRows] = useState<LinkRow[]>([]);
  const [baseline, setBaseline] = useState<LinkRow[]>([]);
  const dirty = JSON.stringify(rows) !== JSON.stringify(baseline);
  useSettingsExitWarning(dirty);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (data && !initialized) {
      const current = data.map((link) => ({
        label: link.label,
        url: link.url,
        emoji: link.emoji ?? undefined,
      }));
      setRows(current);
      setBaseline(current);
      setInitialized(true);
    }
  }, [data, initialized]);

  const feedback = useSettingsSaveFeedback();
  const save = api.links.setAll.useMutation({
    onSuccess: () => {
      if (redesigned) {
        const savedRows = rows.filter(
          (row) => row.label.trim() && row.url.trim(),
        );
        setRows(savedRows);
        setBaseline(savedRows);
        feedback.markSaved();
      } else {
        toast.success(t("saved"));
      }
      void utils.links.list.invalidate();
    },
    onError: () => {
      if (!redesigned) toast.error(t("saveFailed"));
    },
  });

  const saveLinks = () =>
    save.mutate({
      communitySlug: slug,
      links: rows.filter((row) => row.label.trim() && row.url.trim()),
    });

  const update = (i: number, patch: Partial<LinkRow>) =>
    setRows((r) =>
      r.map((row, idx) => (idx === i ? { ...row, ...patch } : row)),
    );

  if (redesigned && isLoading) return <SettingsLoading />;
  if (redesigned && isError) return <ErrorState onRetry={refetch} />;

  const RowGroup = redesigned ? "fieldset" : "div";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-community-heading text-lg font-semibold">
          {redesigned ? labels("links") : t("title")}
        </h1>
        <p className="text-muted-foreground text-sm">{t("subtitle")}</p>
      </div>

      <RowGroup
        className="space-y-2"
        disabled={redesigned ? save.isPending : undefined}
      >
        {rows.map((row, i) => (
          <div
            key={i}
            className={
              redesigned
                ? "border-border grid grid-cols-[3rem_minmax(0,1fr)_2.75rem] items-end gap-2 border-b py-2 lg:grid-cols-[3rem_minmax(0,1fr)_minmax(0,1fr)_2.75rem]"
                : "flex items-end gap-2"
            }
          >
            <Input
              className={redesigned ? "w-full" : "w-16"}
              value={row.emoji ?? ""}
              onChange={(e) => update(i, { emoji: e.target.value })}
              maxLength={8}
              placeholder="🔗"
              id={redesigned && i === 0 ? "link-emoji" : undefined}
              aria-label={t("emoji")}
            />
            <Input
              className="flex-1"
              value={row.label}
              id={redesigned && i === 0 ? "link-label" : undefined}
              aria-label={redesigned ? t("labelPlaceholder") : undefined}
              onChange={(e) => update(i, { label: e.target.value })}
              maxLength={60}
              placeholder={t("labelPlaceholder")}
            />
            <Input
              className={
                redesigned
                  ? "col-span-2 col-start-2 row-start-2 lg:col-span-1 lg:col-start-auto lg:row-start-auto"
                  : "flex-1"
              }
              value={row.url}
              id={redesigned && i === 0 ? "link-address" : undefined}
              aria-label={redesigned ? status("linkUrl") : undefined}
              onChange={(e) => update(i, { url: e.target.value })}
              maxLength={500}
              placeholder="https://… or /communities/…"
            />
            <Button
              variant="ghost"
              size="icon"
              className={
                redesigned
                  ? "col-start-3 row-start-1 size-11 lg:col-start-4"
                  : "size-9"
              }
              onClick={() => setRows((r) => r.filter((_, idx) => idx !== i))}
              aria-label={t("remove")}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
      </RowGroup>

      <div
        className={
          redesigned ? "flex flex-wrap items-center gap-2" : "flex gap-2"
        }
      >
        <Button
          variant="outline"
          disabled={redesigned && save.isPending}
          id={redesigned ? "add-community-link" : undefined}
          onClick={() => setRows((r) => [...r, { label: "", url: "" }])}
        >
          <Plus className="mr-1.5 size-4" /> {t("addLink")}
        </Button>
        {!redesigned && (
          <Button onClick={saveLinks} disabled={save.isPending}>
            {t("save")}
          </Button>
        )}
      </div>
      {redesigned && (
        <SettingsSaveBar
          dirty={dirty}
          saved={feedback.saved}
          pending={save.isPending}
          error={save.isError && t("saveFailed")}
          label={t("save")}
          onSave={saveLinks}
          onDiscard={() => {
            setRows(baseline);
            save.reset();
          }}
        />
      )}
    </div>
  );
}
