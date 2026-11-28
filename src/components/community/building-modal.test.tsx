import type { ReactElement } from "react";
import { describe, it, expect, vi, beforeAll } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import en from "../../../messages/en.json";

beforeAll(() => {
  // jsdom lacks matchMedia, which BuildingModal's useIsMobile needs.
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    onchange: null,
    dispatchEvent: vi.fn(),
  }));
});

import { BuildingModal } from "./building-modal";

function renderModal(ui: ReactElement) {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      {ui}
    </NextIntlClientProvider>,
  );
}

describe("BuildingModal onMinimize", () => {
  it("calls onMinimize and keeps content mounted when provided", () => {
    const onMinimize = vi.fn();
    renderModal(
      <BuildingModal
        isOpen
        onClose={vi.fn()}
        title="Design"
        onMinimize={onMinimize}
      >
        <div>room-body</div>
      </BuildingModal>,
    );
    fireEvent.click(screen.getByTitle("Minimize"));
    expect(onMinimize).toHaveBeenCalledTimes(1);
    expect(screen.getByText("room-body")).toBeInTheDocument(); // not internally minimized
  });

  it("falls back to internal minimize when onMinimize is absent", () => {
    renderModal(
      <BuildingModal isOpen onClose={vi.fn()} title="Design">
        <div>room-body</div>
      </BuildingModal>,
    );
    fireEvent.click(screen.getByTitle("Minimize"));
    expect(screen.queryByText("room-body")).not.toBeInTheDocument(); // content hidden
  });
});

describe("BuildingModal maximize", () => {
  it("offsets below the navbar instead of full inset-0 so the titlebar stays reachable", () => {
    const { container } = renderModal(
      <BuildingModal isOpen onClose={vi.fn()} title="Design">
        <div>room-body</div>
      </BuildingModal>,
    );
    fireEvent.click(screen.getByTitle("Maximize"));
    const win = container.querySelector(".rounded-none")!;
    expect(win).toBeTruthy();
    expect(win.className).toContain("top-12"); // sits under the sticky z-50 navbar
    expect(win.className).not.toContain("inset-0"); // not the occluded full-screen variant
  });
});

it("resizes a room window with the keyboard", () => {
  renderModal(
    <BuildingModal
      isOpen
      onClose={vi.fn()}
      title="Design"
      roomWindow={{ community: "Community" }}
    >
      <div>room-body</div>
    </BuildingModal>,
  );
  const dialog = screen.getByRole("region", { name: "Design" });
  const title = screen.getByRole("group", { name: /arrow keys/i });
  expect(dialog).toHaveStyle({ width: "640px" });
  fireEvent.keyDown(title, { key: "ArrowRight", shiftKey: true });
  expect(dialog).toHaveStyle({ width: "664px" });
});

it("keeps the room window open while editing or composing with an IME", () => {
  const onClose = vi.fn();
  renderModal(
    <BuildingModal
      isOpen
      onClose={onClose}
      title="Design"
      roomWindow={{ community: "Community" }}
    >
      <textarea aria-label="Message" defaultValue="An unsent draft" />
      <div
        contentEditable
        suppressContentEditableWarning
        tabIndex={0}
        aria-label="Rich text"
      >
        <span>Editable child</span>
      </div>
    </BuildingModal>,
  );
  const message = screen.getByRole("textbox", { name: "Message" });
  message.focus();
  fireEvent.keyDown(message, { key: "Escape" });
  expect(message).toHaveValue("An unsent draft");
  screen.getByLabelText("Rich text").focus();
  fireEvent.keyDown(screen.getByText("Editable child"), { key: "Escape" });

  const button = screen.getByRole("button", { name: "Close" });
  button.focus();
  fireEvent.keyDown(button, { key: "Escape", isComposing: true });
  fireEvent.keyDown(button, { key: "Escape", keyCode: 229 });
  expect(onClose).not.toHaveBeenCalled();

  fireEvent.keyDown(button, { key: "Escape" });
  expect(onClose).toHaveBeenCalledOnce();
});
