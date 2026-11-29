import { createContext, useContext } from "react";

export type SiteShell = "community" | "hub" | "magazine" | "focus";

export type ShellRoute = { shell: SiteShell; community: boolean };

export const SiteShellContext = createContext<ShellRoute | null>(null);

export function useSiteShell() {
  return useContext(SiteShellContext)?.shell ?? null;
}
