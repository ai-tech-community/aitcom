import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/components/magazines/test-intl";
import { AutonomySettings } from "./autonomy-settings";
import { AcquireSettings } from "@/components/communities/acquire/acquire-settings";

const m = vi.hoisted(() => ({
  setAutonomy: vi.fn().mockResolvedValue(undefined),
  setAcquire: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => true,
}));
vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({}),
    communities: {
      getMyCommunities: {
        useQuery: () => ({ data: [{ slug: "makers", autonomyLevel: "off" }] }),
      },
      setAutonomyLevel: {
        useMutation: () => ({ mutateAsync: m.setAutonomy }),
      },
    },
    acquireConfig: {
      get: {
        useQuery: () => ({
          data: { crossPromote: true, referralsEnabled: false },
        }),
      },
      set: {
        useMutation: () => ({ mutateAsync: m.setAcquire }),
      },
    },
  },
}));

describe("Immediate settings", () => {
  it("saves a change to Autonomy immediately using setAutonomyLevel", async () => {
    renderWithIntl(<AutonomySettings slug="makers" />);
    fireEvent.click(screen.getByRole("switch"));
    expect(m.setAutonomy).toHaveBeenCalledExactlyOnceWith({
      slug: "makers",
      level: "suggest",
    });
    await screen.findByText("Saved");
  });

  it("retries Acquire with the original settings payload", async () => {
    m.setAcquire.mockRejectedValueOnce(new Error("Offline"));
    renderWithIntl(<AcquireSettings slug="makers" />);
    const switches = screen.getAllByRole("switch");
    fireEvent.click(switches[1]!);
    const input = {
      slug: "makers",
      crossPromote: true,
      referralsEnabled: true,
    };
    expect(m.setAcquire).toHaveBeenCalledExactlyOnceWith(input);
    const retry = await screen.findByRole("button", { name: "Retry" });
    expect(switches[1]).toHaveAttribute("aria-checked", "false");
    fireEvent.click(retry);
    await waitFor(() => expect(m.setAcquire).toHaveBeenNthCalledWith(2, input));
    await screen.findByText("Saved");
  });
});
