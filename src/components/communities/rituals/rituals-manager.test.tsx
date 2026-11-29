import { act, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { RitualsManager } from "./rituals-manager";

const mocks = vi.hoisted(() => ({
  redesign: true,
  empty: false,
  create: vi.fn(),
  created: vi.fn<() => void>(),
  setStatus: vi.fn(),
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => mocks.redesign,
}));
vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({ rituals: { list: { invalidate: vi.fn() } } }),
    rituals: {
      list: {
        useQuery: () => ({
          data: mocks.empty
            ? []
            : [
                {
                  id: "weekly",
                  title: "Open bench",
                  weekday: 1,
                  mode: "review",
                  status: "active",
                },
              ],
        }),
      },
      setStatus: { useMutation: () => ({ mutate: mocks.setStatus }) },
      create: {
        useMutation: ({ onSuccess }: { onSuccess: () => void }) => {
          mocks.created.mockImplementation(onSuccess);
          return { mutate: mocks.create };
        },
      },
    },
  },
}));
vi.mock("./pending-occurrences", () => ({ PendingOccurrences: () => null }));
vi.mock("./suggested-rituals", () => ({ SuggestedRituals: () => null }));
vi.mock("@/components/communities/engage/digest-recall-settings", () => ({
  DigestRecallSettings: () => null,
}));
vi.mock("@/components/communities/activation/activation-settings", () => ({
  ActivationSettings: () => null,
}));
vi.mock("@/components/communities/onboarding/onboarding-steps-admin", () => ({
  OnboardingStepsAdmin: () => null,
}));

function show() {
  const page = () => (
    <NextIntlClientProvider locale="en" messages={en}>
      <RitualsManager slug="workbench" />
    </NextIntlClientProvider>
  );
  const view = render(page());
  return () => view.rerender(page());
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.redesign = true;
  mocks.empty = false;
});

describe("Community rituals", () => {
  it("puts the real Add ritual control above an inert example row", () => {
    mocks.empty = true;
    show();
    const empty = screen
      .getByText(en.redesign.communityExtras.rituals.emptyTitle)
      .closest("[data-slot='empty-state']")!;
    const action = screen.getByRole("button", { name: "Add ritual" });
    expect(empty).toContainElement(action);
    expect(screen.getByText("Preview").closest("figure")).toHaveAttribute(
      "inert",
    );
    fireEvent.click(action);
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Add ritual" })).toHaveFocus();
  });

  it("moves focus to the header Add ritual control after the first save", () => {
    mocks.empty = true;
    const refresh = show();
    fireEvent.click(screen.getByRole("button", { name: "Add ritual" }));
    act(() => mocks.created());
    expect(screen.getByRole("button", { name: "Add ritual" })).toHaveFocus();
    mocks.empty = false;
    refresh();
    const action = screen.getByRole("button", { name: "Add ritual" });
    expect(action.closest("header")).toBeInTheDocument();
    expect(action).toHaveFocus();
  });

  it.each([false, true])(
    "uses the same schedule mutations with redesign %s",
    (redesign) => {
      mocks.redesign = redesign;
      show();
      fireEvent.click(screen.getByRole("button", { name: "Pause" }));
      expect(mocks.setStatus).toHaveBeenCalledWith({
        slug: "workbench",
        ritualId: "weekly",
        status: "paused",
      });
      fireEvent.click(screen.getByRole("button", { name: "Add ritual" }));
      const title = screen.getByRole("textbox", { name: "Title" });
      if (redesign) expect(title).toHaveFocus();
      fireEvent.change(title, { target: { value: "Project review" } });
      fireEvent.change(
        screen.getByRole("textbox", { name: redesign ? "Post text" : "Body" }),
        {
          target: { value: "Share a project this week." },
        },
      );
      fireEvent.click(screen.getByRole("button", { name: "Create ritual" }));
      expect(mocks.create).toHaveBeenCalledWith({
        slug: "workbench",
        title: "Project review",
        body: "Share a project this week.",
        category: "general",
        weekday: 1,
        mode: "review",
      });
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      if (redesign)
        expect(
          screen.getByRole("button", { name: "Add ritual" }),
        ).toHaveFocus();
    },
  );
});
