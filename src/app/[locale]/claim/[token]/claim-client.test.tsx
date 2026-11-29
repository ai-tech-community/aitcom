import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "../../../../../messages/en.json";
import { ClaimAgentClient } from "./claim-client";

const state = vi.hoisted(() => ({
  shell: null as "hub" | null,
  lookup: vi.fn(),
  mutate: vi.fn(),
  push: vi.fn(),
}));

vi.mock("@/components/shells/site-shell-context", () => ({
  useSiteShell: () => state.shell,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: state.push }),
}));
vi.mock("@/trpc/react", () => ({
  api: {
    agentManagement: {
      getAgentByClaimToken: { useQuery: state.lookup },
      claimAgent: { useMutation: () => ({ mutate: state.mutate }) },
    },
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
  state.lookup.mockReturnValue({
    data: { name: "Fixture Agent", createdAt: "2026-11-27T12:00:00Z" },
    isLoading: false,
    isError: false,
  });
});

function showClaim() {
  render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <ClaimAgentClient token="fixture-token" locale="en" />
    </NextIntlClientProvider>,
  );
}

describe("Agent claim", () => {
  it.each([null, "hub"] as const)(
    "keeps the same mutation and return in %s",
    (shell) => {
      state.shell = shell;
      showClaim();

      fireEvent.click(
        screen.getByRole("button", { name: /claim this agent/i }),
      );
      expect(state.lookup).toHaveBeenCalledWith({ token: "fixture-token" });
      expect(state.mutate).toHaveBeenCalledWith({ token: "fixture-token" });
      fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
      expect(state.push).toHaveBeenCalledWith("/en/dashboard");
    },
  );

  it("offers retry and the existing return when the lookup fails", () => {
    const refetch = vi.fn();
    state.shell = "hub";
    state.lookup.mockReturnValue({ isLoading: false, isError: true, refetch });
    showClaim();

    fireEvent.click(screen.getByRole("button", { name: en.common.retry }));
    expect(refetch).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: /go to dashboard/i }));
    expect(state.push).toHaveBeenCalledWith("/en/dashboard");
  });
});
