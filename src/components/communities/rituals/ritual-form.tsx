"use client";

import { useCallback, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { api } from "@/trpc/react";
import { weekdayLabel } from "@/server/communities/rituals";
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

type Category = "general" | "question" | "showcase" | "job";
type Mode = "auto" | "review";

const CATEGORIES: Category[] = ["general", "question", "showcase", "job"];
const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

export function RitualForm({
  slug,
  onDone,
}: {
  slug: string;
  onDone: () => void;
}) {
  const t = useTranslations("redesign.communityExtras");
  const format = useFormatter();
  const redesign = isOpenCommunitiesEnabled();
  const focusTitle = useCallback(
    (input: HTMLInputElement | null) => input?.focus(),
    [],
  );
  const labelStyle = redesign ? "text-sm" : "font-mono text-xs";
  const fieldStyle = redesign
    ? "mt-1.5 min-h-11 sm:min-h-9"
    : "mt-1 font-mono text-sm";
  const utils = api.useUtils();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<Category>("general");
  const [weekday, setWeekday] = useState(1);
  const [mode, setMode] = useState<Mode>("review");

  const create = api.rituals.create.useMutation({
    onSuccess: () => {
      void utils.rituals.list.invalidate({ slug });
      onDone();
    },
  });

  const titleTooShort = title.trim().length < 3;
  const bodyEmpty = body.trim().length === 0;
  const disabled = create.isPending || titleTooShort || bodyEmpty;

  return (
    <form
      className={
        redesign
          ? "bg-card max-w-2xl space-y-4 rounded-xl border p-4 sm:p-6"
          : "space-y-4 rounded-lg border p-4"
      }
      onSubmit={(e) => {
        e.preventDefault();
        if (disabled) return;
        create.mutate({ slug, title, body, category, weekday, mode });
      }}
    >
      <div>
        <Label htmlFor="ritual-title" className={labelStyle}>
          {redesign ? t("rituals.form.title") : "Title"}
        </Label>
        <Input
          ref={redesign ? focusTitle : undefined}
          id="ritual-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          minLength={3}
          maxLength={255}
          placeholder={
            redesign
              ? t("rituals.form.titlePlaceholder")
              : "Weekly showcase thread"
          }
          className={fieldStyle}
        />
      </div>

      <div>
        <Label htmlFor="ritual-body" className={labelStyle}>
          {redesign ? t("rituals.form.body") : "Body"}
        </Label>
        <Textarea
          id="ritual-body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={10000}
          rows={4}
          placeholder={
            redesign
              ? t("rituals.form.bodyPlaceholder")
              : "What should this recurring post say?"
          }
          className={fieldStyle}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="ritual-category" className={labelStyle}>
            {redesign ? t("rituals.form.category") : "Category"}
          </Label>
          <Select
            value={category}
            onValueChange={(v) => setCategory(v as Category)}
          >
            <SelectTrigger
              id="ritual-category"
              className={
                redesign ? fieldStyle : "mt-1 font-mono text-sm capitalize"
              }
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c} className="capitalize">
                  {redesign ? t(`rituals.form.categories.${c}`) : c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="ritual-weekday" className={labelStyle}>
            {redesign ? t("rituals.form.weekday") : "Weekday"}
          </Label>
          <Select
            value={String(weekday)}
            onValueChange={(v) => setWeekday(Number(v))}
          >
            <SelectTrigger id="ritual-weekday" className={fieldStyle}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {WEEKDAYS.map((d) => (
                <SelectItem key={d} value={String(d)}>
                  {redesign
                    ? format.dateTime(new Date(Date.UTC(2024, 0, 7 + d)), {
                        weekday: "long",
                        timeZone: "UTC",
                      })
                    : weekdayLabel(d)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div>
        <Label htmlFor="ritual-mode" className={labelStyle}>
          {redesign ? t("rituals.form.mode") : "Mode"}
        </Label>
        <Select value={mode} onValueChange={(v) => setMode(v as Mode)}>
          <SelectTrigger id="ritual-mode" className={fieldStyle}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="review">
              {redesign ? t("rituals.form.review") : "Review before posting"}
            </SelectItem>
            <SelectItem value="auto">
              {redesign ? t("rituals.form.auto") : "Auto-post"}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      {create.error && (
        <p className="text-destructive text-sm">{create.error.message}</p>
      )}

      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDone}
          disabled={create.isPending}
        >
          {redesign ? t("cancel") : "Cancel"}
        </Button>
        <Button type="submit" size="sm" disabled={disabled}>
          {redesign
            ? t(
                create.isPending
                  ? "rituals.form.creating"
                  : "rituals.form.create",
              )
            : create.isPending
              ? "Creating…"
              : "Create ritual"}
        </Button>
      </div>
    </form>
  );
}
