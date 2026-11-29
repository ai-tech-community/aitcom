import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "@/components/magazines/test-intl";

const { state } = vi.hoisted(() => ({
  state: { enabled: false, path: "/communities/night-owls/settings/general" },
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => state.enabled,
}));

vi.mock("@/i18n/navigation", () => ({
  usePathname: () => state.path,
  Link: ({
    href,
    children,
    scroll: _scroll,
    ...props
  }: React.ComponentProps<"a"> & { scroll?: boolean }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { SettingsSidebar } from "./settings-sidebar";

describe("SettingsSidebar", () => {
  beforeEach(() => {
    state.enabled = false;
    state.path = "/communities/night-owls/settings/general";
  });
  it.each(["owner", "admin"] as const)(
    "opens matching settings for the %s in both navigation layouts",
    (memberRole) => {
      renderWithIntl(
        <SettingsSidebar slug="night-owls" memberRole={memberRole} />,
      );
      const links = screen.getAllByRole("link", { name: "Matching" });
      expect(links).toHaveLength(2);
      for (const link of links)
        expect(link).toHaveAttribute(
          "href",
          "/communities/night-owls/settings/matching",
        );
    },
  );

  it.each(["owner", "admin"] as const)(
    "lists Themes right after General for the %s",
    (memberRole) => {
      renderWithIntl(
        <SettingsSidebar slug="night-owls" memberRole={memberRole} />,
      );
      for (const nav of screen.getAllByRole("navigation")) {
        const links = within(nav).getAllByRole("link");
        const names = links.map((link) => link.textContent);
        expect(names.slice(0, 2)).toEqual(["General", "Themes"]);
        expect(links[1]).toHaveAttribute(
          "href",
          "/communities/night-owls/settings/themes",
        );
      }
    },
  );
  it("opens the magazine settings directly from both navigation layouts", () => {
    renderWithIntl(<SettingsSidebar slug="night-owls" memberRole="owner" />);
    const links = screen.getAllByRole("link", { name: "Magazine" });
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link).toHaveAttribute(
        "href",
        "/communities/night-owls/magazine/settings",
      );
    }
  });
  it("surfaces Integrations among the first mobile and desktop links for owners", () => {
    state.enabled = true;
    try {
      const { rerender } = renderWithIntl(
        <SettingsSidebar slug="night-owls" memberRole="owner" />,
      );
      for (const nav of screen.getAllByRole("navigation")) {
        expect(within(nav).getAllByRole("link")[3]).toHaveTextContent(
          "Integrations",
        );
      }
      rerender(<SettingsSidebar slug="night-owls" memberRole="admin" />);
      expect(screen.queryByRole("link", { name: "Integrations" })).toBeNull();
    } finally {
      state.enabled = false;
    }
  });
  it("keeps every owner destination in the grouped navigation", () => {
    const legacy = renderWithIntl(
      <SettingsSidebar slug="night-owls" memberRole="owner" />,
    );
    const before = within(screen.getAllByRole("navigation")[0]!)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"))
      .sort();
    legacy.unmount();
    state.enabled = true;
    try {
      renderWithIntl(<SettingsSidebar slug="night-owls" memberRole="owner" />);
      const nav = screen.getByRole("navigation", {
        name: "Community settings",
      });
      expect(within(nav).getAllByRole("heading")).toHaveLength(5);
      expect(
        within(nav)
          .getAllByRole("link")
          .map((link) => link.getAttribute("href"))
          .filter(
            (href) =>
              href !== "/communities/night-owls/settings" &&
              !href?.includes("?setting="),
          )
          .sort(),
      ).toEqual(before);
      expect(
        within(nav).getByRole("link", { name: "General" }),
      ).toHaveAttribute("aria-current", "page");
    } finally {
      state.enabled = false;
    }
  });
});

describe("Settings directory", () => {
  beforeEach(() => {
    state.enabled = true;
    state.path = "/communities/night-owls/settings";
  });

  it("searches member queue actions and gates requests by join policy", () => {
    const sidebar = <SettingsSidebar slug="night-owls" memberRole="owner" />;
    const { rerender } = renderWithIntl(sidebar);
    const search = screen.getByRole("searchbox");
    fireEvent.change(search, { target: { value: "unban" } });
    expect(
      screen.getByRole("link", { name: /^Unban a member — Members/ }),
    ).toHaveAttribute(
      "href",
      "/communities/night-owls/settings/members?setting=member-banned-tab",
    );
    fireEvent.change(search, { target: { value: "approve" } });
    expect(
      screen.queryByRole("link", { name: /^Approve a join request/ }),
    ).toBeNull();
    rerender(
      <SettingsSidebar
        slug="night-owls"
        memberRole="owner"
        canReviewJoinRequests
      />,
    );
    expect(
      screen.getByRole("link", { name: /^Approve a join request — Members/ }),
    ).toHaveAttribute(
      "href",
      "/communities/night-owls/settings/members?setting=member-pending-tab",
    );
  });

  it("links to actual fields and keeps owner actions in a separate group", () => {
    renderWithIntl(<SettingsSidebar slug="night-owls" memberRole="owner" />);
    const danger = screen
      .getByRole("heading", { name: "Danger zone" })
      .closest("section")!;
    expect(
      within(danger).getByRole("link", { name: /^Transfer ownership/ }),
    ).toBeInTheDocument();
    expect(within(danger).queryByRole("link", { name: /^Refunds/ })).toBeNull();
    expect(screen.getByRole("link", { name: /^Refunds/ })).toBeInTheDocument();
    expect(danger.parentElement?.lastElementChild).toBe(danger);

    const search = screen.getByRole("searchbox", { name: "Find a setting" });
    fireEvent.change(search, { target: { value: "join policy" } });
    expect(screen.getByRole("link", { name: /^Join policy/ })).toHaveAttribute(
      "href",
      "/communities/night-owls/settings/general?setting=joinPolicy",
    );
  });
  it("searches descriptions and keeps the actual destination", () => {
    renderWithIntl(
      <SettingsSidebar
        slug="night-owls"
        memberRole="owner"
        communityName="Night Owls"
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Community settings" }),
    ).toBeInTheDocument();
    const search = screen.getByRole("searchbox", { name: "Find a setting" });
    fireEvent.change(search, { target: { value: "csv export" } });
    expect(screen.getByRole("link", { name: /^Payments/ })).toHaveAttribute(
      "href",
      "/communities/night-owls/settings/payments",
    );
    expect(screen.queryByRole("link", { name: /^General/ })).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("1 setting found");
    fireEvent.change(search, { target: { value: "nonsense" } });
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByRole("link", { name: /^Magazine/ })).toHaveAttribute(
      "href",
      "/communities/night-owls/magazine/settings",
    );
  });

  it.each([
    ["ban a member", "Ban a member — Members", "Ban"],
    ["remove", "Remove a member — Members", "Remove"],
    ["kick", "Remove a member — Members", "kick"],
  ])(
    "names and highlights the action that matches %s",
    (query, title, matchingWord) => {
      renderWithIntl(<SettingsSidebar slug="night-owls" memberRole="owner" />);
      fireEvent.change(screen.getByRole("searchbox"), {
        target: { value: query },
      });
      const result = screen.getByRole("link", {
        name: new RegExp(`^${title}`),
      });
      expect(result).toHaveTextContent("People and access");
      expect(result).toHaveAttribute(
        "href",
        "/communities/night-owls/settings/members?setting=member-search",
      );
      expect(
        Array.from(result.querySelectorAll("mark"), (mark) => mark.textContent),
      ).toContain(matchingWord);
      expect(
        screen.queryByRole("link", { name: /^Banner/ }),
      ).not.toBeInTheDocument();
    },
  );

  it.each(["owner", "admin"] as const)(
    "only offers magazine deletion to a %s with a magazine",
    (role) => {
      const { rerender } = renderWithIntl(
        <SettingsSidebar slug="night-owls" memberRole={role} />,
      );
      expect(
        screen.queryByRole("link", { name: /^Delete magazine/ }),
      ).toBeNull();
      rerender(
        <SettingsSidebar slug="night-owls" memberRole={role} hasMagazine />,
      );
      expect(
        screen.getByRole("link", { name: /^Delete magazine/ }),
      ).toBeInTheDocument();
    },
  );

  it("navigates live results with arrows and opens the chosen link with Enter", () => {
    renderWithIntl(<SettingsSidebar slug="night-owls" memberRole="owner" />);
    const input = screen.getByRole("searchbox");
    input.focus();
    fireEvent.change(input, { target: { value: "colour" } });
    const general = screen.getByRole("link", { name: /^General/ });
    const themes = screen.getByRole("link", { name: /^Themes/ });
    const clicked = vi.fn((event: Event) => event.preventDefault());
    general.addEventListener("click", clicked);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(general).toHaveFocus();
    fireEvent.keyDown(general, { key: "ArrowDown" });
    expect(themes).toHaveFocus();
    fireEvent.keyDown(themes, { key: "ArrowUp" });
    expect(general).toHaveFocus();
    fireEvent.keyDown(general, { key: "Escape" });
    expect(input).toHaveFocus();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(clicked).toHaveBeenCalledOnce();

    fireEvent.change(input, { target: { value: "price" } });
    expect(screen.getByRole("link", { name: /^Price/ })).toHaveAttribute(
      "href",
      "/communities/night-owls/settings/payments?setting=offer-amount:offers-heading",
    );
  });

  it("only searches settings that the admin can open from the rail", () => {
    renderWithIntl(<SettingsSidebar slug="night-owls" memberRole="admin" />);
    const search = screen.getByRole("searchbox", { name: "Find a setting" });
    fireEvent.change(search, { target: { value: "Luma" } });
    expect(
      screen.getByText("No settings match your search"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Integrations/ })).toBeNull();
  });
});
