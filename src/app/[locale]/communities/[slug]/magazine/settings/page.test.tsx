import { screen } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "@/components/magazines/test-intl";
import type { MagazineDesk } from "@/server/magazines/desk";
import { standingOf } from "@/server/magazines/editorship";
import en from "../../../../../../../messages/en.json";

const state = vi.hoisted(() => ({
  session: null as { user: { id: string } } | null,
  desk: null as MagazineDesk | null,
  gateCalls: [] as unknown[],
  redesign: false,
  search: "",
}));
// Next compiles font loaders; route unit tests provide their generated classes.
vi.mock("next/font/google", () => {
  const font = ({ variable }: { variable: string }) => ({
    variable: variable.replace(/^--/, ""),
  });
  return { Italiana: font, Bodoni_Moda: font, Cormorant_Garamond: font };
});
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => state.redesign,
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(state.search),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  },
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async (opts: { namespace?: string }) =>
    createTranslator({
      locale: "en",
      messages: en,
      namespace: opts.namespace as never,
    }),
}));
vi.mock("@/server/better-auth/server", () => ({
  getSession: async () => state.session,
}));
vi.mock("@/server/db", () => ({ db: {} }));
vi.mock("@/server/payload", () => ({ getPayloadClient: async () => ({}) }));
vi.mock("@/server/magazines/desk", () => ({
  loadMagazineDesk: async (_deps: unknown, opts: unknown) => {
    state.gateCalls.push(opts);
    return state.desk;
  },
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: React.ComponentProps<"a">) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  redirect: ({ href, locale }: { href: string; locale: string }) => {
    throw new Error(`NEXT_REDIRECT /${locale}${href}`);
  },
}));
vi.mock("@/components/magazines/editor/team/magazine-team", () => ({
  MagazineTeam: ({ slug }: { slug: string }) => (
    <div data-testid="team" data-slug={slug} />
  ),
}));
vi.mock("@/components/magazines/editor/magazine-settings-form", () => ({
  MagazineSettingsForm: ({
    slug,
    showOpenTabLink,
  }: {
    slug: string;
    showOpenTabLink?: boolean;
  }) => (
    <div
      data-testid="settings"
      data-slug={slug}
      data-show-open-tab={String(showOpenTabLink)}
    >
      <button
        type="button"
        id="magazine-delete"
        ref={(button) => {
          if (button) button.scrollIntoView = vi.fn();
        }}
      >
        Delete magazine
      </button>
    </div>
  ),
}));

import Page, { dynamic, generateMetadata } from "./page";
import LegacyPage from "../../settings/magazine/page";
const params = () => Promise.resolve({ locale: "en", slug: "night-owls" });

beforeEach(() => {
  state.session = { user: { id: "viewer-1" } };
  state.gateCalls = [];
  state.redesign = false;
  state.search = "";
  state.desk = {
    community: {
      id: "c1",
      slug: "night-owls",
      name: "Night Owls",
      isListedInDirectory: true,
      joinPolicy: "open",
    },
    magazine: {
      id: 42,
      name: "The Gazette",
      slug: "gazette",
      communityId: "c1",
      createdBy: "owner",
      updatedAt: "2026-10-27",
      createdAt: "2026-10-27",
    },
    standing: standingOf("owner", null),
  };
});

describe("magazine settings page", () => {
  it("is rendered per request and never indexed", async () => {
    expect(dynamic).toBe("force-dynamic");
    expect(await generateMetadata({ params: params() })).toMatchObject({
      title: "Magazine",
      robots: { index: false },
    });
  });

  it("answers 404 to editors and contributors", async () => {
    for (const role of ["editor", "contributor"] as const) {
      state.desk!.standing = standingOf("member", role);
      await expect(Page({ params: params() })).rejects.toThrow(
        "NEXT_NOT_FOUND",
      );
    }
  });

  it("answers 404 when the community is missing or the viewer has no standing", async () => {
    state.desk!.standing = standingOf(null, null);
    await expect(Page({ params: params() })).rejects.toThrow("NEXT_NOT_FOUND");
    state.desk = null;
    await expect(Page({ params: params() })).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("opens for owners, admins and an appointed editor-in-chief", async () => {
    for (const standing of [
      standingOf("owner", null),
      standingOf("admin", null),
      standingOf("member", "editor_in_chief"),
    ]) {
      state.desk!.standing = standing;
      const { unmount } = renderWithIntl(await Page({ params: params() }));
      expect(screen.getByTestId("settings")).toHaveAttribute(
        "data-slug",
        "night-owls",
      );
      expect(screen.getByTestId("settings").parentElement).toHaveClass(
        "font-magazine-italiana",
        "font-magazine-bodoni",
        "font-magazine-cormorant",
      );
      expect(
        screen.getByRole("link", { name: "Back to the Magazine tab" }),
      ).toHaveAttribute("href", "/communities/night-owls/magazine");

      expect(
        screen.getByRole("heading", { level: 1, name: "Magazine" }),
      ).toBeVisible();
      expect(
        screen.getAllByRole("link", { name: "Back to the Magazine tab" }),
      ).toHaveLength(1);
      expect(screen.getByTestId("settings")).toHaveAttribute(
        "data-show-open-tab",
        "false",
      );
      unmount();
    }
    expect(state.gateCalls).toEqual(
      Array.from({ length: 3 }, () => ({
        communitySlug: "night-owls",
        viewerId: "viewer-1",
      })),
    );
  });

  it("keeps settings search field focus in the editorial frame", async () => {
    state.redesign = true;
    state.search = "setting=magazine-delete";
    renderWithIntl(await Page({ params: params() }));
    const field = screen.getByRole("button", { name: "Delete magazine" });
    expect(field.closest("[data-settings-fields]")).toBeInTheDocument();
    expect(field).toHaveFocus();
    expect(screen.getByRole("heading", { name: "Magazine" })).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Back to the Magazine tab" }),
    ).toHaveAttribute("href", "/communities/night-owls/magazine");
  });

  it("sends guests to sign in", async () => {
    state.session = null;
    await expect(Page({ params: params() })).rejects.toThrow(
      "NEXT_REDIRECT /en/auth/signin?redirect=/en/communities/night-owls/magazine/settings",
    );
    expect(state.gateCalls).toEqual([]);
  });
  it("lets an owner start a magazine here", async () => {
    state.desk!.magazine = null;
    renderWithIntl(await Page({ params: params() }));
    expect(screen.getByTestId("settings")).toHaveAttribute(
      "data-slug",
      "night-owls",
    );
  });
  it("redirects the old route with its locale", async () => {
    await expect(
      LegacyPage({
        params: Promise.resolve({ locale: "nl", slug: "night-owls" }),
      }),
    ).rejects.toThrow(
      "NEXT_REDIRECT /nl/communities/night-owls/magazine/settings",
    );
  });
});
