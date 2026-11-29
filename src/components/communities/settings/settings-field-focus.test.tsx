import { render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SettingsFieldFocus } from "./settings-field-focus";

const state = vi.hoisted(() => ({ setting: "joinPolicy" }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(state),
}));

it("waits for a settings control, then scrolls it into view and focuses it", async () => {
  const scroll = vi.fn();
  const original = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    "scrollIntoView",
  );
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: scroll,
  });
  const view = (loaded: boolean) => (
    <div data-settings-fields>
      <SettingsFieldFocus />
      {loaded && <button id="joinPolicy">Join policy</button>}
    </div>
  );
  try {
    const { rerender } = render(view(false));
    rerender(view(true));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Join policy" })).toHaveFocus(),
    );
    expect(screen.getByRole("button", { name: "Join policy" })).toHaveAttribute(
      "data-settings-focus",
    );
    expect(scroll).toHaveBeenCalledWith({
      block: "center",
      behavior: "instant",
    });
  } finally {
    if (original)
      Object.defineProperty(HTMLElement.prototype, "scrollIntoView", original);
    else Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  }
});

it("focuses a tab without overriding its generated ARIA ID", () => {
  const scroll = vi.fn();
  state.setting = "member-banned-tab";
  try {
    render(
      <div data-settings-fields>
        <SettingsFieldFocus />
        <button
          ref={(button) => {
            if (button) button.scrollIntoView = scroll;
          }}
          id="generated-tab-id"
          role="tab"
          data-settings-anchor="member-banned-tab"
        >
          Banned
        </button>
      </div>,
    );
    const tab = screen.getByRole("tab", { name: "Banned" });
    expect(tab).toHaveFocus();
    expect(tab).toHaveAttribute("id", "generated-tab-id");
  } finally {
    state.setting = "joinPolicy";
  }
});
