import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import Link from "next/link";
import { expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/confirm-dialog";
import { renderWithIntl } from "@/components/magazines/test-intl";
import { useSettingsExitWarning } from "./use-settings-exit-warning";

const state = vi.hoisted(() => ({ enabled: true }));
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => state.enabled,
}));

function Editor({
  dirty,
  onNavigate,
}: {
  dirty: boolean;
  onNavigate: () => void;
}) {
  useSettingsExitWarning(dirty);
  return (
    <Link
      href="/other-settings"
      onClick={(event) => {
        event.preventDefault();
        onNavigate();
      }}
    >
      Other settings
    </Link>
  );
}

it("keeps the link on cancel and follows it once after shared confirmation", async () => {
  const onNavigate = vi.fn();
  renderWithIntl(
    <ConfirmProvider>
      <Editor dirty onNavigate={onNavigate} />
    </ConfirmProvider>,
  );
  const link = screen.getByRole("link", { name: "Other settings" });
  fireEvent.click(link);
  const dialog = await screen.findByRole("alertdialog", {
    name: "Unsaved changes",
  });
  expect(dialog).toHaveClass("settings-confirm");
  expect(onNavigate).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(onNavigate).not.toHaveBeenCalled();
  fireEvent.click(link);
  fireEvent.click(
    await screen.findByRole("button", { name: "Leave without saving" }),
  );
  await waitFor(() => expect(onNavigate).toHaveBeenCalledOnce());
  expect(
    fireEvent(window, new Event("beforeunload", { cancelable: true })),
  ).toBe(false);
});

it.each([
  { enabled: true, dirty: false },
  { enabled: false, dirty: true },
])(
  "leaves navigation alone when disabled or clean (%o)",
  ({ enabled, dirty }) => {
    state.enabled = enabled;
    try {
      const onNavigate = vi.fn();
      renderWithIntl(
        <ConfirmProvider>
          <Editor dirty={dirty} onNavigate={onNavigate} />
        </ConfirmProvider>,
      );
      fireEvent.click(screen.getByRole("link", { name: "Other settings" }));
      expect(onNavigate).toHaveBeenCalledOnce();
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(
        fireEvent(window, new Event("beforeunload", { cancelable: true })),
      ).toBe(true);
    } finally {
      state.enabled = true;
    }
  },
);
