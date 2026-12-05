"use client";

import { Fragment, useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/trpc/react";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { ErrorState } from "@/components/ui/error-state";
import { SettingsSaveBar, useSettingsSaveFeedback } from "./settings-save-bar";
import { SettingsLoading } from "./settings-loading";
import { useSettingsExitWarning } from "./use-settings-exit-warning";
import { useConfirm } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Plus, Trash2, GripVertical } from "lucide-react";
import { toast } from "sonner";

interface RulesSettingsProps {
  slug: string;
}

interface RuleSection {
  title: string;
  slug: string;
  icon?: string;
  /** Text in the forum form's light markdown; the server stores it as Lexical. */
  content: string;
}

/** A stored section as `forum.getRules` returns it. */
interface StoredRuleSection {
  title?: string | null;
  slug?: string | null;
  icon?: string | null;
  contentText?: string;
}

const ICON_OPTIONS = [
  { label: "Shield", value: "shield" },
  { label: "Users", value: "users" },
  { label: "Flag", value: "flag" },
  { label: "Scale", value: "scale" },
  { label: "Brain", value: "brain" },
  { label: "Gavel", value: "gavel" },
];

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

export function RulesSettings({ slug }: RulesSettingsProps) {
  const labels = useTranslations("redesign.adminSettings.labels");
  const actions = useTranslations("redesign.adminSettings.actions");
  const searchActions = useTranslations("redesign.adminSettings.searchActions");
  const orderLabels = useTranslations("redesign.adminSettings.general");
  const t = useTranslations("communities.settings.rules");
  const redesigned = isOpenCommunitiesEnabled();
  const utils = api.useUtils();
  const confirm = useConfirm();

  const {
    data: rulesData,
    isLoading,
    isError,
    refetch,
  } = api.forum.getRules.useQuery({
    communitySlug: slug,
  });

  const [sections, setSections] = useState<RuleSection[]>([]);
  const [baseline, setBaseline] = useState<RuleSection[]>([]);
  const dirty = JSON.stringify(baseline) !== JSON.stringify(sections);
  useSettingsExitWarning(dirty);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (rulesData && !initialized) {
      if (rulesData.rules) {
        const ruleSections = (
          rulesData.rules as { sections?: StoredRuleSection[] }
        ).sections;
        if (ruleSections) {
          const current = ruleSections.map((section) => ({
            title: section.title ?? "",
            slug: section.slug ?? "",
            icon: section.icon ?? undefined,
            content: section.contentText ?? "",
          }));
          setSections(current);
          setBaseline(current);
        }
      }
      setInitialized(true);
    }
  }, [rulesData, initialized]);

  const feedback = useSettingsSaveFeedback();
  const upsertMutation = api.forum.upsertRules.useMutation({
    onSuccess: () => {
      if (redesigned) {
        setBaseline(sections);
        feedback.markSaved();
      } else {
        toast.success(t("published"));
      }
      void utils.forum.getRules.invalidate();
    },
  });

  const addSection = () => {
    setSections((prev) => [
      ...prev,
      { title: "", slug: "", icon: undefined, content: "" },
    ]);
  };

  const removeSection = async (index: number) => {
    if (
      await confirm({
        description: t("removeSectionConfirm"),
        destructive: true,
        contentClassName: redesigned ? "settings-confirm" : undefined,
      })
    ) {
      setSections((prev) => prev.filter((_, i) => i !== index));
    }
  };

  const updateSection = (index: number, updates: Partial<RuleSection>) => {
    setSections((prev) =>
      prev.map((s, i) => {
        if (i !== index) return s;
        const updated = { ...s, ...updates };
        if (
          updates.title !== undefined &&
          (s.slug === "" || s.slug === slugify(s.title))
        ) {
          updated.slug = slugify(updates.title);
        }
        return updated;
      }),
    );
  };

  const moveSection = (from: number, to: number) => {
    setSections((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved!);
      return copy;
    });
  };

  const handlePublish = async () => {
    if (sections.length === 0) return;
    const hasEmpty = sections.some((s) => !s.title.trim());
    if (hasEmpty) {
      toast.error(t("toastTitleRequired"));
      return;
    }
    if (sections.some((s) => !s.content.trim())) {
      toast.error(t("toastContentRequired"));
      return;
    }

    if (rulesData?.rules) {
      if (!(await confirm({ description: t("publishConfirm") }))) return;
    }

    upsertMutation.mutate({
      communitySlug: slug,
      sections: sections.map((s) => ({
        title: s.title,
        slug: s.slug || slugify(s.title),
        icon: s.icon as
          | "shield"
          | "users"
          | "flag"
          | "scale"
          | "brain"
          | "gavel"
          | undefined,
        content: s.content,
      })),
    });
  };

  if (redesigned && isError) return <ErrorState onRetry={refetch} />;
  if (redesigned && isLoading) return <SettingsLoading />;
  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="text-muted-foreground size-5 animate-spin" />
      </div>
    );
  }

  const hasRules = !!rulesData?.rules;

  const RuleFields = redesigned ? "fieldset" : Fragment;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-community-heading text-lg font-semibold tracking-tight">
            {redesigned ? labels("rules") : t("title")}
          </h2>
          {hasRules && (
            <p className="text-muted-foreground text-sm">
              {t("currentVersion", {
                version: (rulesData.rules as { version?: number }).version ?? 1,
              })}
              {" · "}
              {t("effectiveDate", {
                date: new Date(
                  (rulesData.rules as { effectiveDate?: string })
                    .effectiveDate ?? "",
                ).toLocaleDateString(),
              })}
            </p>
          )}
        </div>
      </div>

      {!hasRules && sections.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <p className="text-muted-foreground mb-4 text-sm">{t("empty")}</p>
          <Button id={redesigned ? "rule-add" : undefined} onClick={addSection}>
            <Plus className="mr-1.5 size-3.5" />
            {redesigned ? actions("rulesCreate") : t("create")}
          </Button>
        </div>
      ) : (
        <RuleFields
          {...(redesigned && {
            className: "min-w-0 space-y-4",
            disabled: upsertMutation.isPending,
          })}
        >
          <div className="space-y-4">
            {sections.map((section, index) => (
              <div key={index} className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <GripVertical className="text-muted-foreground size-4 cursor-grab" />
                    <span className="text-muted-foreground font-mono text-xs">
                      #{index + 1}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {index > 0 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={
                          redesigned ? orderLabels("moveUp") : undefined
                        }
                        onClick={() => moveSection(index, index - 1)}
                      >
                        ↑
                      </Button>
                    )}
                    {index < sections.length - 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={
                          redesigned ? orderLabels("moveDown") : undefined
                        }
                        onClick={() => moveSection(index, index + 1)}
                      >
                        ↓
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      aria-label={redesigned ? t("removeSection") : undefined}
                      onClick={() => removeSection(index)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs">{t("sectionTitle")}</Label>
                    <Input
                      id={redesigned && index === 0 ? "rule-title" : undefined}
                      aria-label={redesigned ? t("sectionTitle") : undefined}
                      value={section.title}
                      onChange={(e) =>
                        updateSection(index, { title: e.target.value })
                      }
                      placeholder={t("sectionTitle")}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">{t("sectionIcon")}</Label>
                    <Select
                      value={section.icon ?? ""}
                      onValueChange={(v) =>
                        updateSection(index, { icon: v || undefined })
                      }
                    >
                      <SelectTrigger
                        id={redesigned && index === 0 ? "rule-icon" : undefined}
                        aria-label={redesigned ? t("sectionIcon") : undefined}
                      >
                        <SelectValue placeholder="Select icon" />
                      </SelectTrigger>
                      <SelectContent>
                        {ICON_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">{t("sectionSlug")}</Label>
                  <Input
                    id={redesigned && index === 0 ? "rule-slug" : undefined}
                    aria-label={redesigned ? t("sectionSlug") : undefined}
                    value={section.slug}
                    onChange={(e) =>
                      updateSection(index, { slug: e.target.value })
                    }
                    placeholder="auto-generated-from-title"
                    className="font-mono text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">{t("sectionContent")}</Label>
                  <Textarea
                    id={redesigned && index === 0 ? "rule-content" : undefined}
                    aria-label={redesigned ? t("sectionContent") : undefined}
                    value={section.content}
                    onChange={(e) =>
                      updateSection(index, { content: e.target.value })
                    }
                    placeholder={t("sectionContent")}
                    rows={4}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Button
              id={redesigned ? "rule-add" : undefined}
              variant="outline"
              size="sm"
              onClick={addSection}
            >
              <Plus className="mr-1.5 size-3.5" />
              {t("addSection")}
            </Button>
            {(!redesigned || !dirty) && (
              <Button
                size="sm"
                variant={redesigned ? "outline" : "default"}
                id={redesigned ? "rule-publish" : undefined}
                onClick={handlePublish}
                disabled={upsertMutation.isPending || sections.length === 0}
              >
                {!redesigned && upsertMutation.isPending && (
                  <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                )}
                {t("publish")}
              </Button>
            )}
          </div>
          {redesigned && (
            <SettingsSaveBar
              dirty={dirty}
              pending={upsertMutation.isPending}
              saved={feedback.saved}
              error={upsertMutation.isError}
              saveDisabled={sections.length === 0}
              label={searchActions("publishRules")}
              onSave={dirty ? handlePublish : undefined}
              onDiscard={() => {
                setSections(baseline);
                upsertMutation.reset();
              }}
              hideCleanAction
            />
          )}
        </RuleFields>
      )}
    </div>
  );
}
