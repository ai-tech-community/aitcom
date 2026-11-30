"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/trpc/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Field } from "../editor-layout";
import { AgendaTableFields } from "./agenda-table-fields";
import type { AgendaDraft, AgendaMember } from "../matching-agenda-model";

function Attendees({
  communitySlug,
  attendees,
  change,
}: {
  communitySlug: string;
  attendees: AgendaMember[];
  change: (members: AgendaMember[]) => void;
}) {
  const t = useTranslations("eventMatchingEditor");
  const searchId = useId();
  const [search, setSearch] = useState("");
  const roster = api.communities.getMembers.useInfiniteQuery(
    { slug: communitySlug, q: search.trim(), limit: 20 },
    { getNextPageParam: (page) => page.nextCursor },
  );
  const options = roster.data?.pages.flatMap((page) => page.items) ?? [];
  const selected = new Set(attendees.map((member) => member.userId));
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-sm font-medium">{t("attendees")}</legend>
      <p className="text-muted-foreground text-sm">{t("attendeesHint")}</p>
      {attendees.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {attendees.map((member) => (
            <li key={member.userId}>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                aria-label={t("removeMember", { name: member.name })}
                onClick={() =>
                  change(
                    attendees.filter(
                      (person) => person.userId !== member.userId,
                    ),
                  )
                }
              >
                {member.name} <span aria-hidden>×</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Label htmlFor={searchId}>{t("search")}</Label>
      <Input
        id={searchId}
        type="search"
        maxLength={100}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="border-border relative max-h-56 space-y-1 overflow-y-auto rounded-md border p-2">
        {roster.isLoading && <p role="status">{t("loading")}</p>}
        {roster.isError && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => void roster.refetch()}
          >
            {t("retryMembers")}
          </Button>
        )}
        {!roster.isLoading && !roster.isError && options.length === 0 && (
          <p className="text-sm">{t("noMembers")}</p>
        )}
        {options.map((member) => {
          const name = member.displayName ?? member.userId;
          return (
            <label
              key={member.userId}
              className="flex cursor-pointer items-center gap-2 p-1 text-sm"
            >
              <input
                type="checkbox"
                checked={selected.has(member.userId)}
                onChange={(e) =>
                  change(
                    e.target.checked
                      ? [...attendees, { userId: member.userId, name }]
                      : attendees.filter(
                          (person) => person.userId !== member.userId,
                        ),
                  )
                }
              />
              {name}
            </label>
          );
        })}
        {roster.hasNextPage && (
          <Button
            type="button"
            variant="ghost"
            disabled={roster.isFetchingNextPage}
            onClick={() => void roster.fetchNextPage()}
          >
            {t("moreMembers")}
          </Button>
        )}
      </div>
    </fieldset>
  );
}

export function MatchingAgendaFields({
  draft,
  onChange,
  communitySlug,
  timezone,
}: {
  draft: AgendaDraft;
  onChange: (draft: AgendaDraft) => void;
  communitySlug: string;
  timezone: string;
}) {
  const t = useTranslations("eventMatchingEditor");
  const prefix = useId();
  const patch = (value: Partial<AgendaDraft>) =>
    onChange({ ...draft, ...value });
  return (
    <div className="space-y-5 sm:col-span-2">
      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={draft.enabled}
          onChange={(e) => patch({ enabled: e.target.checked })}
        />
        {t("enable")}
      </label>
      {draft.enabled && (
        <>
          <Field id={prefix + "minutes"} label={t("duration")}>
            <Input
              id={prefix + "minutes"}
              className="max-w-28"
              type="number"
              min={1}
              max={2147483647}
              step={1}
              required
              value={draft.minutes}
              onChange={(e) => patch({ minutes: e.target.value })}
            />
          </Field>
          <Attendees
            communitySlug={communitySlug}
            attendees={draft.attendees}
            change={(attendees) => patch({ attendees })}
          />
          <AgendaTableFields
            tables={draft.tables}
            onChange={(tables) => patch({ tables })}
          />
          <fieldset className="space-y-4">
            <legend className="text-sm font-medium">{t("program")}</legend>
            <p className="text-muted-foreground text-sm">
              {t("programHint", { timezone })}
            </p>
            {draft.program.map((block, index) => {
              const change = (field: keyof typeof block, value: string) =>
                patch({
                  program: draft.program.map((item, i) =>
                    i === index ? { ...item, [field]: value } : item,
                  ),
                });
              const id = prefix + "activity" + index;
              return (
                <div
                  key={index}
                  className="border-border space-y-3 border-l-2 pl-3"
                >
                  <Field id={id} label={t("activity")}>
                    <Input
                      id={id}
                      required
                      maxLength={255}
                      value={block.title}
                      onChange={(e) => change("title", e.target.value)}
                    />
                  </Field>
                  <Field id={id + "location"} label={t("activityLocation")}>
                    <Input
                      id={id + "location"}
                      maxLength={255}
                      value={block.location ?? ""}
                      onChange={(event) =>
                        change("location", event.target.value)
                      }
                    />
                  </Field>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(["start", "end"] as const).map((field) => (
                      <Field key={field} id={id + field} label={t(field)}>
                        <Input
                          id={id + field}
                          required
                          type="datetime-local"
                          value={block[field]}
                          onChange={(e) => change(field, e.target.value)}
                        />
                      </Field>
                    ))}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      patch({
                        program: draft.program.filter((_, i) => i !== index),
                      })
                    }
                  >
                    {t("removeActivity")}
                  </Button>
                </div>
              );
            })}
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                patch({
                  program: [
                    ...draft.program,
                    { title: "", start: "", end: "" },
                  ],
                })
              }
            >
              {t("addActivity")}
            </Button>
          </fieldset>
        </>
      )}
    </div>
  );
}
