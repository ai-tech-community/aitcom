import { act, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "@/components/magazines/test-intl";

const state = vi.hoisted(() => ({
  redesigned: true,
  pathname: "/communities/makers/settings",
  role: "owner",
  hasMagazine: true,
  redirect: vi.fn(),
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => state.redesigned,
}));
vi.mock("next/navigation", () => ({
  redirect: state.redirect,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/i18n/navigation", () => ({
  usePathname: () => state.pathname,
  Link: ({
    href,
    scroll: _scroll,
    ...props
  }: React.ComponentProps<"a"> & { scroll?: boolean }) => (
    <a href={href} {...props} />
  ),
}));
vi.mock("@/trpc/react", () => ({
  api: {
    magazines: {
      getSettings: {
        useQuery: (_input: unknown, { enabled }: { enabled: boolean }) => ({
          data: enabled
            ? { magazine: state.hasMagazine ? { id: "magazine" } : null }
            : undefined,
        }),
      },
    },
    communities: {
      getBySlug: { useQuery: () => ({ data: { joinPolicy: "open" } }) },
      getMyCommunities: {
        useQuery: () => ({
          data: [{ slug: "makers", name: "Makers", role: state.role }],
        }),
      },
    },
  },
}));

import CommunitySettingsLayout from "./layout";
import CommunitySettingsPage from "./page";

const params = Promise.resolve({ slug: "makers", locale: "en" });

async function renderLayout() {
  let view!: ReturnType<typeof renderWithIntl>;
  await act(async () => {
    view = renderWithIntl(
      <CommunitySettingsLayout params={params}>
        <button>Change a setting</button>
      </CommunitySettingsLayout>,
    );
    await params;
  });
  return view;
}

describe("Community settings gate and index", () => {
  it.each(["moderator", "member"])(
    "refuses a %s on a deep link",
    async (role) => {
      state.role = role;
      state.pathname = "/communities/makers/settings/general";
      await renderLayout();
      expect(
        await screen.findByRole("link", { name: "Back to the community" }),
      ).toHaveAttribute("href", "/communities/makers");
      expect(
        screen.queryByRole("button", { name: "Change a setting" }),
      ).toBeNull();
    },
  );

  it("keeps the owner-only transfer form behind its existing ownership requirement", async () => {
    state.role = "admin";
    state.pathname = "/communities/makers/settings/ownership";
    const { unmount } = await renderLayout();
    expect(
      await screen.findByText(
        "Only the community owner can transfer ownership.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Change a setting" }),
    ).toBeNull();
    unmount();
    state.role = "owner";
    await renderLayout();
    expect(
      await screen.findByRole("button", { name: "Change a setting" }),
    ).toBeEnabled();
  });

  it("keeps the legacy redirect and renders the existing URL as a directory only with the flag", async () => {
    state.redesigned = false;
    await CommunitySettingsPage({ params });
    expect(state.redirect).toHaveBeenCalledWith(
      "/en/communities/makers/settings/general",
    );
    state.redesigned = true;
    state.pathname = "/communities/makers/settings";
    state.role = "admin";
    expect(await CommunitySettingsPage({ params })).toBeNull();
    await renderLayout();
    expect(
      await screen.findByRole("searchbox", { name: "Find a setting" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /^Delete magazine/ }),
    ).toHaveAttribute(
      "href",
      "/communities/makers/magazine/settings?setting=magazine-delete:magazine-settings-form",
    );
  });
});
