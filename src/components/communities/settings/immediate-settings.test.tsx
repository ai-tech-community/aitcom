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
  it("shows the Autonomy change immediately and rolls back if the save fails", async () => {
    m.setAutonomy.mockRejectedValueOnce(new Error("Offline"));
    renderWithIntl(<AutonomySettings slug="makers" />);
    const toggle = screen.getByRole("switch");
    fireEvent.click(toggle);
    expect(toggle).toBeChecked();
    expect(m.setAutonomy).toHaveBeenCalledExactlyOnceWith({
      slug: "makers",
      level: "suggest",
    });
    expect(await screen.findByRole("button", { name: "Retry" })).toBeEnabled();
    expect(toggle).not.toBeChecked();
  });

  it("retries Acquire with the original settings payload", async () => {
    m.setAcquire.mockRejectedValueOnce(new Error("Offline"));
    renderWithIntl(<AcquireSettings slug="makers" />);
    const switches = screen.getAllByRole("switch");
    fireEvent.click(switches[1]!);
    expect(switches[1]).toBeChecked();
    const input = {
      slug: "makers",
      crossPromote: true,
      referralsEnabled: true,
    };
    expect(m.setAcquire).toHaveBeenCalledExactlyOnceWith(input);
    const retry = await screen.findByRole("button", { name: "Retry" });
    expect(switches[1]).toHaveAttribute("aria-checked", "false");
    fireEvent.click(retry);
    expect(switches[1]).toBeChecked();
    await waitFor(() => expect(m.setAcquire).toHaveBeenNthCalledWith(2, input));
    await screen.findByText("Saved");
  });
});
