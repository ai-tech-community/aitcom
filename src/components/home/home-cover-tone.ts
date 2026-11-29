import type { CSSProperties } from "react";
import { normalizeHexColor, oklchOf } from "@/lib/color/contrast";

const coverTones = [
  "bg-secondary text-foreground",
  "bg-[color-mix(in_oklab,var(--info)_17%,var(--background))] text-foreground",
  "bg-foreground text-background",
  "bg-[color-mix(in_oklab,var(--foreground)_12%,var(--background))] text-foreground",
  "bg-[color-mix(in_oklab,var(--success)_17%,var(--background))] text-foreground",
] as const;

const publicationTones = [
  "bg-card text-foreground",
  "bg-[color-mix(in_oklab,var(--info)_12%,var(--background))] text-foreground",
  "bg-[color-mix(in_oklab,var(--success)_16%,var(--background))] text-foreground",
  "bg-[color-mix(in_oklab,var(--foreground)_30%,var(--background))] text-foreground",
  "bg-foreground text-background",
] as const;

/** The same community keeps its cover tone across sessions and locales. */
export function coverTone(
  slug: string,
  medium: "card" | "publication" = "card",
) {
  const tones = medium === "publication" ? publicationTones : coverTones;
  return tones[coverVariation(slug) % tones.length];
}

export function coverVariation(slug: string) {
  const hash = [...slug].reduce(
    (value, char) => Math.imul(value ^ (char.codePointAt(0) ?? 0), 16777619),
    2166136261,
  );
  return (hash ^ (hash >>> 16)) >>> 0;
}

/** Confine a community accent to the artwork. Warm accents use a house tone. */
export function communityCoverStyle(
  accent?: string | null,
): CSSProperties | undefined {
  const color = normalizeHexColor(accent ?? "");
  if (!color) return undefined;
  const { h, c } = oklchOf(color);
  if (c > 0.005 && h >= 30 && h <= 100) return undefined;
  return {
    backgroundColor: `color-mix(in oklab, ${color} 24%, var(--background))`,
    color: "var(--foreground)",
  };
}
