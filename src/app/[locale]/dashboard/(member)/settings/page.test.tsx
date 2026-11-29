import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "@/components/magazines/test-intl";

const flag = vi.hoisted(() => ({ enabled: false }));
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => flag.enabled,
}));

vi.mock("@/components/dashboard/profile-settings", () => ({
  ProfileSettings: () => <section data-testid="profile" id="profile" />,
}));
vi.mock("@/components/dashboard/onboarding-answers-settings", () => ({
  OnboardingAnswersSettings: () => <section data-testid="answers" />,
}));
vi.mock("@/components/notifications/notification-prefs", () => ({
  NotificationPrefs: () => (
    <section data-testid="notification-prefs" id="notifications" />
  ),
}));
vi.mock("@/components/connected-identities", () => ({
  ConnectedIdentities: () => <section data-testid="identities" />,
}));
vi.mock("@/components/onboarding/checklist-setting", () => ({
  ChecklistSetting: () => <section data-testid="checklist" />,
}));
vi.mock("@/components/dashboard/delete-account-settings", () => ({
  DeleteAccountSettings: () => (
    <section data-testid="delete-account" id="delete-account" />
  ),
}));

import DashboardSettingsPage from "./page";

describe("Settings tab", () => {
  it("holds every setting group, notification preferences included", () => {
    render(<DashboardSettingsPage />);

    expect(
      screen.getAllByTestId(/.+/).map((el) => el.getAttribute("data-testid")),
    ).toEqual([
      "profile",
      "answers",
      "notification-prefs",
      "identities",
      "checklist",
      "delete-account",
    ]);
  });
});

it("links to every rendered settings section in the redesigned account", () => {
  flag.enabled = true;
  try {
    renderWithIntl(<DashboardSettingsPage />);
    expect(screen.getAllByRole("link")).toHaveLength(6);
    for (const link of screen.getAllByRole("link")) {
      const target = link.getAttribute("href")?.slice(1);
      expect(document.getElementById(target ?? "")).toBeInTheDocument();
    }
  } finally {
    flag.enabled = false;
  }
});
