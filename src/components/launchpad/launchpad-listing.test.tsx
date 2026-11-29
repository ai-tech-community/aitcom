import { fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "../../../messages/en.json";
import { LaunchpadListing } from "./launchpad-listing";

const state = vi.hoisted(() => ({
  redesign: true,
  shell: null as "hub" | null,
  member: false,
  list: vi.fn(),
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => state.redesign,
}));
vi.mock("@/components/shells/site-shell-context", () => ({
  useSiteShell: () => state.shell,
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href, ...props }: React.ComponentPropsWithoutRef<"a">) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("@/server/better-auth/client", () => ({
  authClient: {
    useSession: () => ({
      data: state.member ? { user: { id: "reader" } } : null,
    }),
  },
}));
vi.mock("@/trpc/react", () => ({
  api: { launchpad: { list: { useQuery: state.list } } },
}));
vi.mock("./launchpad-card", () => ({
  LaunchpadCard: () => null,
}));

beforeEach(() => {
  vi.clearAllMocks();
  state.redesign = true;
  state.shell = null;
  state.member = false;
  state.list.mockReturnValue({
    data: { projects: [], totalDocs: 0 },
    isLoading: false,
  });
});

function showListing(inCommunity = false) {
  return render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <LaunchpadListing inCommunity={inCommunity} />
    </NextIntlClientProvider>,
  );
}

describe("Launchpad listing", () => {
  it.each([null, "hub"] as const)(
    "keeps the eligible member action in %s",
    (shell) => {
      state.shell = shell;
      state.member = true;
      showListing();
      const name = shell
        ? en.redesign.hubExtras.launchpad.submitTitle
        : en.launchpad.submitProject;
      if (shell) {
        const headerAction = within(screen.getByRole("banner")).getByRole(
          "link",
          { name },
        );
        expect(headerAction).toHaveAttribute("href", "/launchpad/new");
        const bodyAction = document.querySelector("[data-slot=empty-state] a");
        expect(bodyAction).toHaveAttribute("href", "/launchpad/new");
      } else {
        expect(screen.getByRole("link", { name })).toHaveAttribute(
          "href",
          "/launchpad/new",
        );
      }
    },
  );

  it("puts submission in the heading when there are projects", () => {
    state.shell = "hub";
    state.member = true;
    state.list.mockReturnValue({
      data: { projects: [{ id: "project" }] },
      isLoading: false,
    });
    showListing();
    expect(
      screen
        .getByRole("link", {
          name: en.redesign.hubExtras.launchpad.submitTitle,
        })
        .closest("header"),
    ).not.toBeNull();
  });

  it("keeps filters and guest actions tied to existing routes and queries", () => {
    state.shell = "hub";
    showListing();
    expect(
      within(screen.getByRole("banner")).queryByRole("link", {
        name: en.redesign.hubExtras.launchpad.submitTitle,
      }),
    ).toBeNull();
    expect(
      screen.getByRole("link", {
        name: en.redesign.hubExtras.launchpad.signIn,
      }),
    ).toHaveAttribute("href", "/auth/signin");
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Sort" }), {
      key: "Enter",
    });
    fireEvent.click(screen.getByRole("option", { name: "Most voted" }));
    expect(state.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ sort: "mostVoted" }),
    );
    const filters = screen.getByRole("button", { name: "Filters" });
    expect(filters).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("status")).toHaveTextContent("0 results");
    fireEvent.click(filters);
    expect(filters).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Project stage" }), {
      key: "Enter",
    });
    fireEvent.click(
      screen.getByRole("option", { name: en.launchpad.stage.prototype }),
    );
    expect(state.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ stage: "prototype", page: 1 }),
    );
    expect(
      screen.getByRole("button", {
        name: /filters.*1|1.*filter/i,
      }),
    ).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(state.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ stage: "all", page: 1 }),
    );
  });
});

describe("Community Launchpad listing", () => {
  it("keeps the submission link in the heading with existing projects", () => {
    state.member = true;
    state.list.mockReturnValue({ data: { projects: [{ id: "project" }] } });
    showListing(true);
    const link = screen.getByRole("link", { name: en.launchpad.submitProject });
    expect(link.closest("header")).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/launchpad/new");
    expect(screen.queryByRole("navigation", { name: "Breadcrumb" })).toBeNull();
  });

  it.each([false, true])(
    "keeps the project submission route and only previews empty results in the redesign (%s)",
    (redesign) => {
      state.redesign = redesign;
      state.member = true;
      const { container } = showListing(true);
      const submit = screen.getByRole("link", {
        name: en.launchpad.submitProject,
      });
      expect(submit).toHaveAttribute("href", "/launchpad/new");
      const preview = container.querySelector("[inert]");
      if (redesign) {
        expect(preview).toHaveAttribute("aria-hidden", "true");
        expect(submit.compareDocumentPosition(preview!)).toBe(
          Node.DOCUMENT_POSITION_FOLLOWING,
        );
      } else {
        expect(preview).toBeNull();
      }
    },
  );

  it("uses the existing list query when clearing filters from empty results", () => {
    const { launchpad } = en.redesign.communityExtras;
    state.member = true;
    showListing(true);
    fireEvent.change(screen.getByLabelText(launchpad.stage), {
      target: { value: "prototype" },
    });
    expect(state.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ stage: "prototype" }),
    );
    fireEvent.click(screen.getByRole("button", { name: launchpad.clear }));
    expect(state.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ stage: "all", page: 1 }),
    );
  });
});
