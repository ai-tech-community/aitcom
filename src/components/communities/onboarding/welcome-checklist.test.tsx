import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/components/magazines/test-intl";

const mocks = vi.hoisted(() => ({
  stage: "first_use",
  steps: [] as {
    id: string;
    title: string;
    href: string;
    completed: boolean;
  }[],
  mark: vi.fn(),
}));

vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({}),
    activation: {
      myStage: { useQuery: () => ({ data: { stage: mocks.stage } }) },
    },
    onboardingSteps: {
      listForMe: { useQuery: () => ({ data: mocks.steps }) },
      markComplete: { useMutation: () => ({ mutate: mocks.mark }) },
    },
  },
}));

import { WelcomeChecklist } from "./welcome-checklist";

describe("welcome checklist", () => {
  beforeEach(() => {
    mocks.stage = "first_use";
    mocks.steps = [];
    mocks.mark.mockClear();
  });

  it("offers something useful on the first landing without configured steps", () => {
    const { rerender } = renderWithIntl(
      <WelcomeChecklist slug="workbench" communityName="Workbench Notes" />,
    );
    expect(
      screen.getByRole("heading", { name: "Welcome to Workbench Notes" }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Find the community feed" }),
    ).toHaveAttribute("href", "#community-feed-heading");
    rerender(<WelcomeChecklist slug="workbench" />);
    expect(screen.queryByRole("heading")).toBeNull();
  });

  it("keeps configured links and manual completion", () => {
    mocks.steps = [
      {
        id: "step-1",
        title: "Read the guidelines",
        href: "/rules",
        completed: false,
      },
    ];
    renderWithIntl(
      <WelcomeChecklist slug="workbench" communityName="Workbench Notes" />,
    );
    expect(
      screen.getByRole("link", { name: "Read the guidelines" }),
    ).toHaveAttribute("href", "/rules");
    expect(screen.getByRole("progressbar")).toHaveAttribute("max", "1");
    fireEvent.click(screen.getByRole("button", { name: /mark/i }));
    expect(mocks.mark).toHaveBeenCalledWith({
      slug: "workbench",
      stepId: "step-1",
    });
  });

  it("hides the welcome panel when the member has activated", () => {
    mocks.stage = "activated";
    renderWithIntl(
      <WelcomeChecklist slug="workbench" communityName="Workbench Notes" />,
    );
    expect(screen.queryByRole("heading")).toBeNull();
  });
});
