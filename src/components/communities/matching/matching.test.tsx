import { act, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useSyncExternalStore, type ReactNode } from "react";
import en from "../../../../messages/en.json";
import nl from "../../../../messages/nl.json";
import fr from "../../../../messages/fr.json";
import {
  emptyMatchingProfile,
  type ConnectionType,
} from "@/lib/communities/matching";

const m = vi.hoisted(() => ({
  session: null as { user: { id: string } } | null,
  sessionPending: false,
  redesign: true,
  seedUser: null as { id: string } | null,
  memberships: {} as Record<string, unknown>,
  membershipsQuery: vi.fn(),
  setup: {} as Record<string, unknown>,
  setupQuery: vi.fn(),
  suggestions: {} as Record<string, unknown>,
  directory: {} as Record<string, unknown>,
  saveProfile: vi.fn(),
  saveType: vi.fn(),
  saveTypeOptions: {} as { onSuccess?: () => void },
  saveTypeError: null as { message: string } | null,
  invalidateSpaces: vi.fn(),
  invalidateAdminSpaces: vi.fn(),
  propose: vi.fn(),
  dismiss: vi.fn(),
  pending: false,
  search: "",
  listeners: new Set<() => void>(),
}));
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => m.redesign,
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () =>
    new URLSearchParams(
      useSyncExternalStore(
        (listener) => {
          m.listeners.add(listener);
          return () => m.listeners.delete(listener);
        },
        () => m.search,
      ),
    ),
}));
vi.mock("@/server/better-auth/client", () => ({
  authClient: {
    useSession: () => ({ data: m.session, isPending: m.sessionPending }),
  },
}));
vi.mock("@/components/auth/session-provider", async (original) => ({
  ...(await original<object>()),
  // The user the server rendered the page for (the locale layout's seed).
  useInitialAuthUser: () => m.seedUser,
  usePageDocumentAuthUser: () => null,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: React.ComponentProps<"a">) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({
      communityMatching: Object.fromEntries(
        ["setup", "suggestions", "participants", "history"].map((key) => [
          key,
          { invalidate: vi.fn() },
        ]),
      ),
      advisory: { myPendingIntroductions: { invalidate: vi.fn() } },
      spaces: {
        list: { invalidate: m.invalidateSpaces },
        listForAdmin: { invalidate: m.invalidateAdminSpaces },
      },
    }),
    communities: {
      getMyCommunities: {
        useQuery: (...args: unknown[]) => {
          m.membershipsQuery(...args);
          return m.memberships;
        },
      },
      getMembers: { useInfiniteQuery: () => m.directory },
    },
    communityMatching: {
      setup: {
        useQuery: (...args: unknown[]) => {
          m.setupQuery(...args);
          return m.setup;
        },
      },
      suggestions: { useQuery: () => m.suggestions },
      saveProfile: {
        useMutation: () => ({ mutate: m.saveProfile, isPending: m.pending }),
      },
      saveType: {
        useMutation: (options: { onSuccess?: () => void }) => {
          m.saveTypeOptions = options;
          return {
            mutate: m.saveType,
            isPending: m.pending,
            isError: m.saveTypeError !== null,
            error: m.saveTypeError,
          };
        },
      },
      archiveType: { useMutation: () => ({ mutate: vi.fn() }) },
      dismiss: { useMutation: () => ({ mutate: m.dismiss }) },
      restoreDismissed: { useMutation: () => ({ mutate: vi.fn() }) },
      propose: {
        useMutation: () => ({ mutate: m.propose, isPending: m.pending }),
      },
      participants: {
        useInfiniteQuery: () => ({ data: { pages: [{ items: [] }] } }),
      },
      history: {
        useInfiniteQuery: () => ({
          data: { pages: [{ items: [], members: [] }] },
        }),
      },
    },
  },
}));

import { CommunityMembersHub } from "./members-hub";
import { FindAMatch } from "./find-a-match";
import { MatchingProfileForm } from "./profile-form";
import { ConnectionTypeEditor } from "./type-editor";
import { CommunityMatches } from "./matches";
import { ProposeIntroduction } from "./propose-introduction";
import { MatchingSettings } from "../settings/matching-settings";

const type: ConnectionType = {
  id: "type-a",
  active: true,
  name: "Hobbies",
  description: "",
  mode: "shared",
  promptA: "What do you enjoy?",
  promptB: "",
  topics: ["Cycling", "Hiking"],
};
const MATCH_PATH = "/en/communities/alpha/match";
function setUrl(search: string) {
  window.history.replaceState(
    null,
    "",
    search ? `${MATCH_PATH}?${search}` : MATCH_PATH,
  );
}
// Next syncs history.replaceState into useSearchParams; the mock does too.
const realReplaceState = window.history.replaceState.bind(window.history);
const replaceState = vi
  .spyOn(window.history, "replaceState")
  .mockImplementation((data, unused, url) => {
    realReplaceState(data, unused, url);
    m.search = window.location.search.replace(/^\?/, "");
    for (const listener of m.listeners) listener();
  });
const pushState = vi.spyOn(window.history, "pushState");
const a = { userId: "a", displayName: "Naomi", image: null };
const b = { userId: "b", displayName: "Greg", image: null };
function show(children: ReactNode, locale: "en" | "nl" | "fr" = "en") {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={{ en, nl, fr }[locale]}
      onError={(error) => {
        throw error;
      }}
      timeZone="Europe/Amsterdam"
    >
      {children}
    </NextIntlClientProvider>,
  );
}
beforeEach(() => {
  m.redesign = true;
  vi.clearAllMocks();
  setUrl("");
  replaceState.mockClear();
  m.pending = false;
  m.saveTypeOptions = {};
  m.saveTypeError = null;
  m.session = { user: { id: "me" } };
  m.sessionPending = false;
  m.seedUser = null;
  m.memberships = {
    data: [{ slug: "alpha", status: "active", role: "owner" }],
  };
  m.setup = {
    data: { types: [type], profile: emptyMatchingProfile, canManage: true },
  };
  m.directory = {
    data: {
      pages: [
        {
          items: [
            {
              ...a,
              bio: "Founder",
              role: "member",
              joinedAt: new Date("2026-11-01T00:00:00Z"),
              canOpenProfile: true,
              profile: null,
            },
          ],
        },
      ],
    },
  };
  m.suggestions = {
    data: {
      members: [a, b],
      scanned: 2,
      total: 2,
      dismissedCount: 0,
      matches: [
        {
          userIdA: "a",
          userIdB: "b",
          pairKey: "a|b",
          reasons: [{ typeId: "type-a", kind: "shared", topic: "Cycling" }],
          sameCity: "Amsterdam",
          languages: ["English"],
          score: 13,
        },
      ],
    },
  };
});

describe("member matching interface", () => {
  it("edits connection types from matching settings", () => {
    show(<MatchingSettings slug="alpha" />);
    expect(
      screen.getByLabelText("Topics members can choose"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save connection type" }),
    ).toBeInTheDocument();
  });
  it("does not render the settings editor for a regular member", () => {
    m.setup = {
      data: { types: [type], profile: emptyMatchingProfile, canManage: false },
    };
    show(<MatchingSettings slug="alpha" />);
    expect(
      screen.getByText(en.communities.manage.accessDenied),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Save connection type" }),
    ).not.toBeInTheDocument();
  });
  it("lets an owner retry loading matching settings", () => {
    const refetch = vi.fn();
    m.setup = { isError: true, refetch };
    show(<MatchingSettings slug="alpha" />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: en.common.retry }));
    expect(refetch).toHaveBeenCalledOnce();
    expect(
      screen.queryByLabelText("Topics members can choose"),
    ).not.toBeInTheDocument();
  });
  it("links initial matching setup to this community's settings", () => {
    show(<CommunityMatches slug="alpha" types={[]} />);
    expect(
      screen.getByRole("link", { name: "Set up matching" }),
    ).toHaveAttribute("href", "/communities/alpha/settings/matching");
    expect(
      screen.queryByLabelText("Topics members can choose"),
    ).not.toBeInTheDocument();
  });
  it("links configured matching to settings", () => {
    show(<CommunityMatches slug="alpha" types={[type]} />);
    expect(
      screen.getByRole("link", { name: "Matching settings" }),
    ).toHaveAttribute("href", "/communities/alpha/settings/matching");
    expect(
      screen.queryByRole("link", { name: "Set up matching" }),
    ).not.toBeInTheDocument();
  });
  it("shows People as the member directory, without tabs", () => {
    show(<CommunityMembersHub slug="alpha" />);
    expect(
      screen.getByRole("heading", { level: 1, name: "People" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Naomi")).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    expect(m.setupQuery).not.toHaveBeenCalled();
  });
  it("shows the directory to guests and inactive members too", () => {
    m.session = null;
    const { unmount } = show(<CommunityMembersHub slug="alpha" />);
    expect(screen.getByText("Naomi")).toBeInTheDocument();
    unmount();
    m.session = { user: { id: "me" } };
    m.memberships = { data: [{ slug: "alpha", status: "banned" }] };
    show(<CommunityMembersHub slug="alpha" />);
    expect(screen.getByText("Naomi")).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });
  it("gives owners Matches, My matching profile and Introductions, opening on Matches", () => {
    show(<FindAMatch slug="alpha" />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Find a match" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Matches",
      "My matching profile",
      "Introductions",
    ]);
    expect(screen.getByRole("tab", { name: "Matches" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      screen.queryByRole("tab", { name: "Directory" }),
    ).not.toBeInTheDocument();
    // Connection types are edited in matching settings, not here.
    expect(
      screen.queryByRole("tab", { name: "Connection types" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Topics members can choose"),
    ).not.toBeInTheDocument();
  });
  it.each([false, true])(
    "gives regular members their profile without tabs (redesign %s)",
    (redesign) => {
      m.redesign = redesign;
      m.setup = {
        data: {
          types: [type],
          profile: emptyMatchingProfile,
          canManage: false,
        },
      };
      show(<FindAMatch slug="alpha" />);
      expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
      const entry = redesign
        ? screen.getByRole("button", { name: "Set up my matching profile" })
        : screen.getByRole("checkbox", { name: /I’m open to introductions/ });
      expect(entry).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Review introduction" }),
      ).not.toBeInTheDocument();
    },
  );
  it("opens the tab the link names", () => {
    setUrl("tab=profile");
    show(<FindAMatch slug="alpha" />);
    expect(
      screen.getByRole("tab", { name: "My matching profile" }),
    ).toHaveAttribute("aria-selected", "true");
  });
  it("opens the profile when a member follows a link to an organizer tab", () => {
    m.setup = {
      data: { types: [type], profile: emptyMatchingProfile, canManage: false },
    };
    setUrl("tab=matches");
    show(<FindAMatch slug="alpha" />);
    expect(
      screen.getByRole("button", { name: "Set up my matching profile" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Review introduction" }),
    ).not.toBeInTheDocument();
  });
  it("puts the chosen tab in the URL without adding history entries", () => {
    setUrl("ref=mail");
    replaceState.mockClear();
    show(<FindAMatch slug="alpha" />);
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Introductions" }));
    expect(replaceState).toHaveBeenLastCalledWith(
      null,
      "",
      `${MATCH_PATH}?ref=mail&tab=introductions`,
    );
    expect(screen.getByRole("tab", { name: "Introductions" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Matches" }));
    expect(replaceState).toHaveBeenLastCalledWith(
      null,
      "",
      `${MATCH_PATH}?ref=mail`,
    );
    expect(pushState).not.toHaveBeenCalled();
  });
  it("asks guests to join, including a stale signed-in cache, without loading matching", () => {
    m.session = null;
    show(<FindAMatch slug="alpha" />);
    expect(screen.getByText("Join to find a match")).toBeInTheDocument();
    expect(
      screen.getByText("Only members of this community can use matching."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    // The community frame's join control is the way in; no second one here.
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(m.setupQuery).not.toHaveBeenCalled();
  });
  it("asks inactive memberships to join, without loading matching", () => {
    for (const status of ["banned", "invited"]) {
      m.memberships = { data: [{ slug: "alpha", status }] };
      const { unmount } = show(<FindAMatch slug="alpha" />);
      expect(screen.getByText("Join to find a match")).toBeInTheDocument();
      expect(screen.queryByRole("tab")).not.toBeInTheDocument();
      unmount();
    }
    expect(m.setupQuery).not.toHaveBeenCalled();
  });
  it("tells a viewer whose request is pending to wait, not to join", () => {
    m.memberships = { data: [{ slug: "alpha", status: "pending_approval" }] };
    show(<FindAMatch slug="alpha" />);
    expect(
      screen.getByText(en.communityMatching.joinToMatchPending),
    ).toBeInTheDocument();
    expect(screen.queryByText("Join to find a match")).not.toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(m.setupQuery).not.toHaveBeenCalled();
  });
  it("loads memberships at once for the user the server rendered, before the session answers", () => {
    m.session = null;
    m.sessionPending = true;
    m.seedUser = { id: "me" };
    m.memberships = { isPending: true };
    const { container, unmount } = show(<FindAMatch slug="alpha" />);
    expect(m.membershipsQuery).toHaveBeenLastCalledWith(undefined, {
      enabled: true,
    });
    expect(screen.queryByText("Join to find a match")).not.toBeInTheDocument();
    expect(
      container.querySelector('[data-slot="skeleton"]'),
    ).toBeInTheDocument();
    unmount();
    // The memberships answer before the session does: matching opens.
    m.memberships = {
      data: [{ slug: "alpha", status: "active", role: "owner" }],
    };
    show(<FindAMatch slug="alpha" />);
    expect(screen.queryByText("Join to find a match")).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Matches" })).toBeInTheDocument();
  });
  it("waits for the session instead of asking to join while it loads", () => {
    m.session = null;
    m.sessionPending = true;
    m.memberships = { isPending: true };
    const { container } = show(<FindAMatch slug="alpha" />);
    expect(screen.queryByText("Join to find a match")).not.toBeInTheDocument();
    expect(
      container.querySelector('[data-slot="skeleton"]'),
    ).toBeInTheDocument();
    expect(m.setupQuery).not.toHaveBeenCalled();
  });
  it("saves explicit opt-in and community answers, and can opt back out", () => {
    show(
      <MatchingProfileForm
        slug="alpha"
        types={[type]}
        profile={emptyMatchingProfile}
      />,
    );
    fireEvent.click(
      screen.getByRole("checkbox", { name: /I’m open to introductions/ }),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Cycling" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Save matching profile" }),
    );
    expect(m.saveProfile).toHaveBeenLastCalledWith({
      slug: "alpha",
      profile: {
        ...emptyMatchingProfile,
        optedIn: true,
        answers: {
          "type-a": { interests: ["Cycling"], offering: [], seeking: [] },
        },
      },
    });
    fireEvent.click(
      screen.getByRole("checkbox", { name: /I’m open to introductions/ }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Save matching profile" }),
    );
    expect(m.saveProfile).toHaveBeenLastCalledWith(
      expect.objectContaining({
        profile: expect.objectContaining({ optedIn: false }),
      }),
    );
  });
  it("previews the consent flow and saves opt-in through the same profile mutation", () => {
    show(
      <MatchingProfileForm
        slug="alpha"
        types={[type]}
        profile={emptyMatchingProfile}
        redesign
      />,
    );
    expect(screen.getByText("Example introduction request")).toBeVisible();
    expect(screen.getByText(en.advisory.connectBody)).toBeVisible();
    expect(screen.getByText(en.communityMatching.consentHelp)).toBeVisible();
    const start = screen.getByRole("button", {
      name: "Set up my matching profile",
    });
    expect(start).toHaveAttribute("data-variant", "default");
    fireEvent.click(start);
    expect(m.saveProfile).not.toHaveBeenCalled();
    expect(
      screen.getByRole("heading", { name: en.communityMatching.profileTitle }),
    ).toHaveFocus();
    fireEvent.click(
      screen.getByRole("button", { name: "Save matching profile" }),
    );
    expect(m.saveProfile).toHaveBeenCalledWith({
      slug: "alpha",
      profile: { ...emptyMatchingProfile, optedIn: true },
    });
  });

  it("lets a member opt in without answering any questions", () => {
    show(
      <MatchingProfileForm
        slug="alpha"
        types={[type]}
        profile={emptyMatchingProfile}
      />,
    );
    fireEvent.click(
      screen.getByRole("checkbox", { name: /I’m open to introductions/ }),
    );
    expect(
      screen.getByText(en.communityMatching.optionalQuestions),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Save matching profile" }),
    );
    expect(m.saveProfile).toHaveBeenCalledWith({
      slug: "alpha",
      profile: { ...emptyMatchingProfile, optedIn: true },
    });
  });
  it("asks questions only after opt-in and retains answers when toggling participation", () => {
    show(
      <MatchingProfileForm
        slug="alpha"
        types={[type]}
        profile={emptyMatchingProfile}
      />,
    );
    expect(
      screen.queryByRole("checkbox", { name: "Cycling" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(en.communityMatching.city),
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("checkbox", { name: /I’m open to introductions/ }),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Cycling" }));
    fireEvent.click(
      screen.getByRole("checkbox", { name: /I’m open to introductions/ }),
    );
    expect(
      screen.queryByRole("checkbox", { name: "Cycling" }),
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("checkbox", { name: /I’m open to introductions/ }),
    );
    expect(screen.getByRole("checkbox", { name: "Cycling" })).toBeChecked();
  });
  it("retains a valid language edit when saving an opt-out", () => {
    show(
      <MatchingProfileForm
        slug="alpha"
        types={[type]}
        profile={{
          ...emptyMatchingProfile,
          optedIn: true,
          languages: ["English"],
        }}
      />,
    );
    fireEvent.change(screen.getByLabelText(en.communityMatching.languages), {
      target: { value: "Dutch" },
    });
    fireEvent.click(
      screen.getByRole("checkbox", { name: /I’m open to introductions/ }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Save matching profile" }),
    );
    expect(m.saveProfile).toHaveBeenCalledWith({
      slug: "alpha",
      profile: {
        ...emptyMatchingProfile,
        languages: ["Dutch"],
        optedIn: false,
      },
    });
  });
  it("allows opting out after hiding an invalid unsaved language draft", () => {
    show(
      <MatchingProfileForm
        slug="alpha"
        types={[type]}
        profile={{
          ...emptyMatchingProfile,
          optedIn: true,
          languages: ["English"],
        }}
      />,
    );
    fireEvent.change(screen.getByLabelText(en.communityMatching.languages), {
      target: {
        value: Array.from({ length: 11 }, (_, i) => `language-${i}`).join(", "),
      },
    });
    fireEvent.click(
      screen.getByRole("checkbox", { name: /I’m open to introductions/ }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Save matching profile" }),
    );
    expect(m.saveProfile).toHaveBeenCalledWith({
      slug: "alpha",
      profile: {
        ...emptyMatchingProfile,
        languages: ["English"],
        optedIn: false,
      },
    });
  });
  it("shows both owner-defined questions for complementary types", () => {
    show(
      <MatchingProfileForm
        slug="alpha"
        types={[
          {
            ...type,
            mode: "complementary",
            promptA: "What can you teach?",
            promptB: "What do you want to learn?",
          },
        ]}
        profile={{ ...emptyMatchingProfile, optedIn: true }}
      />,
    );
    expect(
      screen.getByRole("group", { name: "What can you teach?" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "What do you want to learn?" }),
    ).toBeInTheDocument();
  });
  it("saves a custom owner-defined connection type", () => {
    show(<ConnectionTypeEditor slug="alpha" types={[]} />);
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Walking partners" },
    });
    fireEvent.change(screen.getByLabelText("Topics members can choose"), {
      target: { value: "Parks, Forests" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Save connection type" }),
    );
    expect(m.saveType).toHaveBeenCalledWith({
      slug: "alpha",
      type: expect.objectContaining({
        name: "Walking partners",
        mode: "shared",
        topics: ["Parks", "Forests"],
      }),
    });
  });
  it("refreshes the community menu and the Spaces settings after saving a connection type", () => {
    show(<ConnectionTypeEditor slug="alpha" types={[]} />);
    act(() => m.saveTypeOptions.onSuccess?.());
    expect(m.invalidateSpaces).toHaveBeenCalledWith({ slug: "alpha" });
    expect(m.invalidateAdminSpaces).toHaveBeenCalledWith({ slug: "alpha" });
  });
  it("explains that a room already uses the match address", () => {
    m.saveTypeError = { message: "MATCHING_SPACE_SLUG_TAKEN" };
    show(<ConnectionTypeEditor slug="alpha" types={[]} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      en.communityMatching.spaceSlugTaken,
    );
  });
  it("explains a match and requires review before proposing it", () => {
    show(<CommunityMatches slug="alpha" types={[type]} />);
    expect(
      screen.getByText("Both are interested in Cycling."),
    ).toBeInTheDocument();
    expect(m.propose).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Review introduction" }),
    );
    expect(m.propose).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Why these two people?"), {
      target: { value: "You both enjoy cycling in Amsterdam." },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Propose introduction" }),
    );
    expect(m.propose).toHaveBeenCalledWith({
      slug: "alpha",
      userIdA: "a",
      userIdB: "b",
      reason: "You both enjoy cycling in Amsterdam.",
      connectionTypeId: "type-a",
    });
  });
  it("does not allow an incomplete manual introduction", () => {
    show(<ProposeIntroduction slug="alpha" types={[type]} onClose={vi.fn()} />);
    expect(
      screen.getByRole("button", { name: "Propose introduction" }),
    ).toBeDisabled();
  });
  it("disables profile submission and opt-in while saving", () => {
    m.pending = true;
    show(
      <MatchingProfileForm
        slug="alpha"
        types={[type]}
        profile={emptyMatchingProfile}
      />,
    );
    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
    expect(
      screen.getByRole("checkbox", { name: /I’m open to introductions/ }),
    ).toBeDisabled();
  });
  it("keeps matching message keys aligned in every locale", () => {
    const keys = (value: Record<string, unknown>, prefix = ""): string[] =>
      Object.entries(value)
        .flatMap(([key, child]) =>
          typeof child === "object" && child !== null
            ? keys(child as Record<string, unknown>, `${prefix}${key}.`)
            : [`${prefix}${key}`],
        )
        .sort();
    expect(keys(nl.communityMatching)).toEqual(keys(en.communityMatching));
    expect(keys(fr.communityMatching)).toEqual(keys(en.communityMatching));
  });
  it("renders Dutch profile labels", () => {
    show(
      <MatchingProfileForm
        slug="alpha"
        types={[]}
        profile={{ ...emptyMatchingProfile, optedIn: true }}
      />,
      "nl",
    );
    expect(
      screen.getByRole("button", { name: "Matchprofiel opslaan" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("De verbindingsvragen komen eraan"),
    ).toBeInTheDocument();
  });
  it("renders French profile labels", () => {
    show(
      <MatchingProfileForm
        slug="alpha"
        types={[]}
        profile={emptyMatchingProfile}
      />,
      "fr",
    );
    expect(
      screen.getByRole("button", { name: "Enregistrer le profil" }),
    ).toBeInTheDocument();
  });
});
