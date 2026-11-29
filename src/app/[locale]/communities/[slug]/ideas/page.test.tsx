import { Suspense } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../../../messages/en.json";
import CommunityIdeasPage from "./page";

const mocks = vi.hoisted(() => ({
  redesign: true,
  signedIn: true,
  role: "owner",
  read: vi.fn(),
  submit: vi.fn(),
  submitted: vi.fn<() => void>(),
  vote: vi.fn(),
  status: vi.fn(),
  auth: vi.fn(),
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => mocks.redesign,
}));
vi.mock("@/server/better-auth/client", () => ({
  authClient: {
    useSession: () => ({
      data: mocks.signedIn ? { user: { id: "user" } } : null,
    }),
  },
}));
vi.mock("@/components/auth/auth-required-dialog", () => ({
  useRequireAuth: () => ({
    promptAuth: mocks.auth,
    requireAuth: (action: () => void) => {
      if (mocks.signedIn) action();
      else mocks.auth();
    },
  }),
}));
vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({ forum: { getIdeas: { invalidate: vi.fn() } } }),
    communities: {
      getMyCommunities: {
        useQuery: () => ({ data: [{ slug: "workbench", role: mocks.role }] }),
      },
    },
    forum: {
      getIdeas: { useQuery: mocks.read },
      submitIdea: {
        useMutation: ({ onSuccess }: { onSuccess: () => void }) => {
          mocks.submitted.mockImplementation(onSuccess);
          return { mutate: mocks.submit };
        },
      },
      toggleVote: { useMutation: () => ({ mutate: mocks.vote }) },
      updateIdeaStatus: { useMutation: () => ({ mutate: mocks.status }) },
    },
  },
}));

async function show() {
  const params = Promise.resolve({ slug: "workbench" });
  const page = () => (
    <NextIntlClientProvider locale="en" messages={en}>
      <Suspense fallback={null}>
        <CommunityIdeasPage params={params} />
      </Suspense>
    </NextIntlClientProvider>
  );
  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(page());
  });
  return () => view.rerender(page());
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.redesign = true;
  mocks.signedIn = true;
  mocks.role = "owner";
  mocks.read.mockReturnValue({
    data: [
      {
        id: 8,
        title: "Host an open bench",
        description: "Build together",
        status: "open",
        voteCount: 2,
        hasVoted: false,
      },
    ],
  });
});

describe("Community ideas", () => {
  it.each([true, false])(
    "submits to the existing mutation with redesign %s",
    async (redesign) => {
      mocks.redesign = redesign;
      await show();
      fireEvent.click(
        screen.getByRole("button", { name: en.community.ideas.submit }),
      );
      const title = screen.getByPlaceholderText(
        en.community.ideas.titlePlaceholder,
      );
      if (redesign) expect(title).toHaveFocus();
      fireEvent.change(title, { target: { value: "Share a prototype" } });
      fireEvent.change(
        screen.getByPlaceholderText(en.community.ideas.descriptionPlaceholder),
        {
          target: { value: "Invite feedback" },
        },
      );
      fireEvent.click(
        screen.getByRole("button", { name: en.community.ideas.submit }),
      );
      expect(mocks.submit).toHaveBeenCalledWith({
        title: "Share a prototype",
        description: "Invite feedback",
        communitySlug: "workbench",
      });
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      if (redesign)
        expect(
          screen.getByRole("button", { name: en.community.ideas.submit }),
        ).toHaveFocus();
    },
  );

  it("opens the same editor from the only primary action on an empty Ideas board", async () => {
    const populated = mocks.read();
    mocks.read.mockReturnValue({ data: [] });
    const refresh = await show();
    const label = en.community.ideas.submit;
    const empty = screen.getByText(en.community.ideas.noIdeas);
    const action = screen.getByRole("button", { name: label });
    const preview = empty.closest(
      "[data-slot='empty-state']",
    )!.nextElementSibling!;
    expect(preview.tagName).toBe("FIGURE");
    expect(action).toHaveAttribute("data-variant", "default");
    expect(preview).toHaveAttribute("inert");
    expect(preview).toHaveAttribute("aria-hidden", "true");
    expect(preview.querySelector("figcaption")).toHaveTextContent("Preview");
    expect(screen.queryByRole("figure")).not.toBeInTheDocument();
    expect(preview).toHaveTextContent("0");
    expect(action.compareDocumentPosition(preview)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(
      empty.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(action);
    const title = screen.getByLabelText(en.community.ideas.titleLabel);
    expect(title).toHaveFocus();
    fireEvent.change(title, { target: { value: "Share a prototype" } });
    fireEvent.click(screen.getByRole("button", { name: label }));
    expect(mocks.submit).toHaveBeenCalledWith({
      title: "Share a prototype",
      description: undefined,
      communitySlug: "workbench",
    });
    act(() => mocks.submitted());
    expect(screen.getByRole("button", { name: label })).toHaveFocus();
    mocks.read.mockReturnValue(populated);
    refresh();
    const headerAction = screen.getByRole("button", { name: label });
    expect(headerAction.closest("header")).toBeInTheDocument();
    expect(headerAction).toHaveFocus();
  });

  it("keeps sorting, voting and the owner’s review attached to the existing inputs", async () => {
    await show();
    fireEvent.click(
      screen.getByRole("radio", { name: en.community.ideas.recent }),
    );
    expect(mocks.read).toHaveBeenLastCalledWith({
      sort: "recent",
      communitySlug: "workbench",
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Vote for Host an open bench/ }),
    );
    expect(mocks.vote).toHaveBeenCalledWith({ ideaId: 8 });
    fireEvent.keyDown(
      screen.getByRole("button", { name: "Manage idea: Host an open bench" }),
      { key: "Enter" },
    );
    fireEvent.click(
      await screen.findByRole("menuitem", {
        name: en.community.ideas.markImplemented,
      }),
    );
    expect(mocks.status).toHaveBeenCalledWith({
      ideaId: 8,
      status: "implemented",
    });
  });

  it("keeps guests at the sign-in prompt without submitting or voting", async () => {
    mocks.signedIn = false;
    mocks.role = "member";
    await show();
    fireEvent.click(
      screen.getByRole("button", { name: en.community.ideas.loginToSubmit }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Vote for Host an open bench/ }),
    );
    expect(mocks.auth).toHaveBeenCalledTimes(2);
    expect(mocks.submit).not.toHaveBeenCalled();
    expect(mocks.vote).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("button", { name: /Manage idea/ }),
    ).not.toBeInTheDocument();
  });
});
