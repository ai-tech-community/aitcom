"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { useConfirm } from "@/components/confirm-dialog";
import { ErrorState } from "@/components/ui/error-state";
import { SettingsLoading } from "./settings-loading";
import { useSettingsExitWarning } from "./use-settings-exit-warning";
import { api } from "@/trpc/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";

export function TopicsSettings({ slug }: { slug: string }) {
  const labels = useTranslations("redesign.adminSettings.labels");
  const t = useTranslations("communities.settings.topics");
  const redesigned = isOpenCommunitiesEnabled();
  const copy = useTranslations("redesign.adminSettings.topics");
  const status = useTranslations("redesign.adminSettings.general");
  const confirm = useConfirm();
  const utils = api.useUtils();
  const {
    data: topics,
    isLoading,
    isError,
    refetch,
  } = api.topics.list.useQuery({ communitySlug: slug });
  const [label, setLabel] = useState("");
  const [emoji, setEmoji] = useState("");

  useSettingsExitWarning(!!label || !!emoji);

  const create = api.topics.create.useMutation({
    onSuccess: () => {
      setLabel("");
      setEmoji("");
      void utils.topics.list.invalidate();
    },
    onError: (e) =>
      toast.error(
        e.message === "TOPIC_CAP_REACHED"
          ? t("capReached")
          : e.message === "TOPIC_SLUG_EXISTS"
            ? t("slugExists")
            : e.message === "TOPIC_SLUG_RESERVED"
              ? t("slugReserved")
              : t("createFailed"),
      ),
  });
  const remove = api.topics.remove.useMutation({
    onSuccess: () => void utils.topics.list.invalidate(),
    onError: (e) =>
      toast.error(
        e.message === "CANNOT_DELETE_DEFAULT"
          ? t("cannotDeleteDefault")
          : t("deleteFailed"),
      ),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-community-heading text-lg font-semibold">
          {redesigned ? labels("topics") : t("title")}
        </h1>
        <p className="text-muted-foreground text-sm">{t("subtitle")}</p>
      </div>

      {redesigned && isLoading ? (
        <SettingsLoading />
      ) : redesigned && isError ? (
        <ErrorState onRetry={refetch} />
      ) : (
        <>
          <ul
            className={
              redesigned ? "divide-border divide-y border-y" : "space-y-2"
            }
          >
            {(topics ?? []).map((tp) => (
              <li
                key={tp.id}
                className={
                  redesigned
                    ? "flex items-center justify-between gap-2 px-2 py-2"
                    : "border-border flex items-center justify-between rounded-md border px-3 py-2"
                }
              >
                <span className="text-sm" dir={redesigned ? "auto" : undefined}>
                  {tp.emoji ? `${tp.emoji} ` : ""}
                  {tp.label}
                  {tp.isDefault ? ` · ${t("defaultTag")}` : ""}
                </span>
                {!tp.isDefault ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    className={redesigned ? "size-11 sm:size-8" : "size-7"}
                    disabled={redesigned && remove.isPending}
                    onClick={async () => {
                      if (
                        redesigned &&
                        !(await confirm({
                          title: copy("deleteTitle", { name: tp.label }),
                          description: copy("deleteHint"),
                          contentClassName: "settings-confirm",
                          confirmLabel: t("delete"),
                          destructive: true,
                        }))
                      )
                        return;
                      remove.mutate({ id: tp.id });
                    }}
                    aria-label={t("delete")}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>

          <form
            className={
              redesigned
                ? "flex flex-wrap items-end gap-2"
                : "flex items-end gap-2"
            }
            onSubmit={(e) => {
              e.preventDefault();
              if (!label.trim()) return;
              create.mutate({
                communitySlug: slug,
                label: label.trim(),
                emoji: emoji.trim() || undefined,
              });
            }}
          >
            <div className="w-16">
              <label className="text-muted-foreground text-xs">
                {t("emojiLabel")}
              </label>
              <Input
                id={redesigned ? "topic-emoji" : undefined}
                aria-label={redesigned ? t("emojiLabel") : undefined}
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                maxLength={8}
                placeholder="⭐"
              />
            </div>
            <div className="flex-1">
              <label className="text-muted-foreground text-xs">
                {t("labelLabel")}
              </label>
              <Input
                id={redesigned ? "topic-label" : undefined}
                aria-label={redesigned ? t("labelLabel") : undefined}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                maxLength={40}
                placeholder={t("placeholder")}
              />
            </div>
            <Button type="submit" disabled={!label.trim() || create.isPending}>
              {t("add")}
            </Button>
          </form>
          {redesigned && (
            <p role="status" className="text-muted-foreground text-sm">
              {create.isPending || remove.isPending
                ? status("saving")
                : create.isSuccess || remove.isSuccess
                  ? status("saved")
                  : null}
            </p>
          )}
        </>
      )}
    </div>
  );
}
