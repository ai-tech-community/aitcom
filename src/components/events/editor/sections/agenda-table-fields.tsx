"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  TABLE_COLORS,
  TABLE_SWATCH,
  type AgendaTable,
} from "@/lib/events/agenda-tables";
import { Field } from "../editor-layout";

export function AgendaTableFields({
  tables,
  onChange,
}: {
  tables: AgendaTable[];
  onChange: (tables: AgendaTable[]) => void;
}) {
  const t = useTranslations("eventMatchingEditor");
  const colors = useTranslations("agendaTableColors");
  const prefix = useId();

  function addTable() {
    const existing = new Set(
      tables.map((table) => table.label.trim().normalize("NFKC").toLowerCase()),
    );
    let number = 1;
    while (existing.has(t("numberedTable", { number }).toLowerCase())) number++;
    const color = TABLE_COLORS[tables.length % TABLE_COLORS.length]!;
    onChange([
      ...tables,
      { id: crypto.randomUUID(), label: t("numberedTable", { number }), color },
    ]);
  }

  function update(id: string, patch: Partial<Omit<AgendaTable, "id">>) {
    onChange(
      tables.map((table) => (table.id === id ? { ...table, ...patch } : table)),
    );
  }
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium">{t("tables")}</legend>
      <p className="text-muted-foreground text-sm">{t("tablesHint")}</p>
      {tables.map((table) => {
        const id = prefix + table.id;
        return (
          <div
            key={table.id}
            className="border-border grid items-end gap-3 border-l-2 pl-3 sm:grid-cols-[minmax(0,1fr)_minmax(9rem,auto)_auto]"
          >
            <Field id={id + "label"} label={t("tableLabel")}>
              <Input
                id={id + "label"}
                maxLength={255}
                required
                value={table.label}
                onChange={(event) =>
                  update(table.id, { label: event.target.value })
                }
              />
            </Field>
            <Field id={id + "color"} label={t("tableColor")}>
              <div className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="size-4 shrink-0 rounded-full border"
                  style={{ backgroundColor: TABLE_SWATCH[table.color] }}
                />
                <select
                  id={id + "color"}
                  className="border-input bg-background h-9 w-full rounded-md border px-2 text-sm"
                  value={table.color}
                  onChange={(event) => {
                    const selected = TABLE_COLORS.find(
                      (color) => color === event.target.value,
                    );
                    if (selected) update(table.id, { color: selected });
                  }}
                >
                  {TABLE_COLORS.map((color) => (
                    <option key={color} value={color}>
                      {colors(color)}
                    </option>
                  ))}
                </select>
              </div>
            </Field>
            <Button
              variant="ghost"
              type="button"
              aria-label={t("removeNamedTable", { label: table.label })}
              onClick={() =>
                onChange(tables.filter((item) => item.id !== table.id))
              }
            >
              {t("removeTable")}
            </Button>
          </div>
        );
      })}
      <Button type="button" variant="outline" onClick={addTable}>
        {t("addTable")}
      </Button>
    </fieldset>
  );
}
