import { seedFromString } from "@/components/ascii/seeded";

const PALETTES = [
  ["#ff8f97", "#fc8077", "#9baa77"],
  ["#ffc1b6", "#ff6819", "#ff927d"],
  ["#b5f1f5", "#48c9f5", "#33c7b6"],
  ["#e6c2fb", "#ae8cf7", "#505fe8"],
  ["#ff982f", "#ed794b", "#4466ae"],
] as const;

export function communityColor(id: string) {
  const seed = seedFromString(id);
  const [light, middle, deep] = PALETTES[seed % PALETTES.length]!;
  const x = (seed >>> 8) % 100;
  const angle = 55 + ((seed >>> 16) % 85);
  return [
    `radial-gradient(ellipse at ${x}% -35%, ${light} 0%, transparent 65%)`,
    `radial-gradient(ellipse at ${100 - x}% 125%, ${middle} 10%, transparent 66%)`,
    `linear-gradient(${angle}deg, ${light}, ${middle} 42%, ${deep})`,
  ].join(", ");
}
