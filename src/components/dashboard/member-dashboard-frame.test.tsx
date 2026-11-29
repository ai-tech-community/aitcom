import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import en from "../../../messages/en.json";

const route = vi.hoisted(() => ({
  path: "/dashboard/collectors/runs",
  hub: false,
}));
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => route.hub,
}));
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  return {
    getTranslations: async (namespace: string) =>
      createTranslator({
        locale: "en",
        messages: en,
        namespace: namespace as never,
      }),
  };
});
vi.mock("@/i18n/navigation", () => ({
  usePathname: () => route.path,
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { MemberDashboardFrame } from "./member-dashboard-frame";

describe("MemberDashboardFrame", () => {
  it("greets the member, shows the tabs, then the content", async () => {
    route.hub = false;
    route.path = "/dashboard/collectors/runs";
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        {await MemberDashboardFrame({
          name: "Ada",
          children: <p>Tab content</p>,
        })}
      </NextIntlClientProvider>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      en.dashboard.greeting.replace("{name}", "Ada"),
    );
    const tabs = screen.getByRole("navigation", {
      name: en.dashboard.tabsLabel,
    });
    expect(
      within(tabs).getByRole("link", { name: en.dashboard.tabs.collectors }),
    ).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("Tab content")).toBeInTheDocument();
    // Narrow screens wrap the labels instead of clipping them.
    expect(tabs.className).toContain("flex-wrap");
    expect(tabs.className).toContain("overflow-x-visible");
  });
  it.each([
    "/dashboard",
    "/dashboard/communities",
    "/dashboard/events",
    "/dashboard/payments",
    "/dashboard/jobs",
    "/dashboard/notifications",
    "/dashboard/settings",
    "/dashboard/collectors/runs",
  ])("starts %s with tabs followed by its content", async (path) => {
    route.hub = true;
    route.path = path;
    const collectors = path.startsWith("/dashboard/collectors");
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        {await MemberDashboardFrame({
          name: "Ada",
          contentHeading: collectors,
          sidePanel: collectors ? undefined : <aside>Profile</aside>,
          children: collectors ? <h1>Runs</h1> : <p>Tab content</p>,
        })}
      </NextIntlClientProvider>,
    );
    const nav = screen.getByRole("navigation", {
      name: en.dashboard.tabsLabel,
    });
    const heading = screen.getByRole("heading", { level: 1 });
    expect(
      nav.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(nav).toHaveClass("flex-wrap");
    if (!collectors) {
      expect(heading.closest("header")?.parentElement?.nextElementSibling).toBe(
        screen.getByRole("complementary"),
      );
    }
  });
});
