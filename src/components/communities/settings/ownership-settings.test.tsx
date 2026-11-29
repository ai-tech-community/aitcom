import { fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "@/components/magazines/test-intl";

const mocks = vi.hoisted(() => ({
  redesigned: true,
  mutate: vi.fn(),
  reset: vi.fn(),
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => mocks.redesigned,
}));
vi.mock("@/server/better-auth/client", () => ({
  authClient: { useSession: () => ({ data: { user: { id: "owner" } } }) },
}));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({ communities: {} }),
    communities: {
      getMyCommunities: {
        useQuery: () => ({ data: "Workbench Notes" }),
      },
      getMembers: {
        useQuery: () => ({
          data: {
            items: [
              { userId: "owner", role: "owner", displayName: "Current owner" },
              { userId: "recipient", role: "member", displayName: "New owner" },
            ],
          },
        }),
      },
      transferOwnership: {
        useMutation: () => ({ mutate: mocks.mutate, reset: mocks.reset }),
      },
    },
  },
}));

import { OwnershipSettings } from "./ownership-settings";

describe("Ownership settings", () => {
  afterEach(() => {
    mocks.redesigned = true;
    vi.clearAllMocks();
  });

  async function selectRecipient() {
    vi.stubGlobal("ResizeObserver", undefined);
    const original = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "scrollIntoView",
    );
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: vi.fn(),
    });
    try {
      fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });
      expect(
        screen.queryByRole("option", { name: /Current owner/ }),
      ).toBeNull();
      const recipient = await screen.findByRole("option", {
        name: /New owner/,
      });
      fireEvent.keyDown(recipient, { key: "Enter" });
    } finally {
      if (original)
        Object.defineProperty(
          HTMLElement.prototype,
          "scrollIntoView",
          original,
        );
      else Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
      vi.unstubAllGlobals();
    }
  }

  it("requires the exact community name per attempt and calls the existing transfer mutation", async () => {
    renderWithIntl(<OwnershipSettings slug="makers" />);
    const transfer = screen.getByRole("button", { name: "Transfer ownership" });
    expect(transfer).toBeDisabled();
    await selectRecipient();
    fireEvent.click(transfer);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("Only the new owner can undo this");
    expect(dialog).toHaveTextContent("Workbench Notes");
    const field = within(dialog).getByLabelText(
      "Type the community name to confirm",
    );
    const confirm = within(dialog).getByRole("button", {
      name: "Confirm transfer",
    });
    fireEvent.change(field, { target: { value: "Workbench notes" } });
    expect(confirm).toBeDisabled();
    expect(mocks.mutate).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: "Workbench Notes" } });
    expect(confirm).toBeEnabled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    fireEvent.click(transfer);
    expect(
      screen.getByLabelText("Type the community name to confirm"),
    ).toHaveValue("");
    fireEvent.change(
      screen.getByLabelText("Type the community name to confirm"),
      { target: { value: "Workbench Notes" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Confirm transfer" }));
    expect(mocks.mutate).toHaveBeenCalledExactlyOnceWith({
      slug: "makers",
      userId: "recipient",
    });
  });

  it("keeps the original confirmation with the flag off", async () => {
    mocks.redesigned = false;
    renderWithIntl(<OwnershipSettings slug="makers" />);
    await selectRecipient();
    fireEvent.click(screen.getByRole("button", { name: "Transfer Ownership" }));
    expect(
      screen.queryByLabelText("Type the community name to confirm"),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Confirm Transfer" }));
    expect(mocks.mutate).toHaveBeenCalledExactlyOnceWith({
      slug: "makers",
      userId: "recipient",
    });
  });
});
