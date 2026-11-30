export const TABLE_COLORS = [
  "blue",
  "green",
  "orange",
  "purple",
  "red",
  "yellow",
  "pink",
  "teal",
] as const;

export type TableColor = (typeof TABLE_COLORS)[number];
export type AgendaTable = { id: string; label: string; color: TableColor };

export const TABLE_SWATCH: Record<TableColor, string> = {
  blue: "#2563eb",
  green: "#16a34a",
  orange: "#f97316",
  purple: "#9333ea",
  red: "#dc2626",
  yellow: "#facc15",
  pink: "#ec4899",
  teal: "#0d9488",
};
