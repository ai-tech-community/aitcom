"use client";

import { createContext, useContext } from "react";

export const CommunityShellJoinContext = createContext({
  showsJoin: false,
  hasJoinAccent: false,
});

export function useExtraPrimaryVariant() {
  return useContext(CommunityShellJoinContext).hasJoinAccent
    ? "outline"
    : "default";
}
