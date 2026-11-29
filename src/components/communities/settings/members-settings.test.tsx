import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "@/components/magazines/test-intl";

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  setMemberRole: vi.fn(),
  removeMember: vi.fn(),
  banMember: vi.fn(),
  roster: vi.fn(),
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => true,
}));
vi.mock("@/components/confirm-dialog", () => ({
  useConfirm: () => mocks.confirm,
}));
vi.mock("@/server/better-auth/client", () => ({
  authClient: { useSession: () => ({ data: { user: { id: "owner" } } }) },
}));
vi.mock("@/trpc/react", () => {
  const noopMutation = { useMutation: () => ({ mutate: vi.fn() }) };
  return {
    api: {
      useUtils: () => ({ communities: {} }),
      communities: {
        getMembers: {
          useQuery: () => ({ data: { items: [] } }),
          useInfiniteQuery: mocks.roster,
        },
        setMemberRole: { useMutation: () => ({ mutate: mocks.setMemberRole }) },
        removeMember: { useMutation: () => ({ mutate: mocks.removeMember }) },
        approveRequest: noopMutation,
        rejectRequest: noopMutation,
        banMember: { useMutation: () => ({ mutate: mocks.banMember }) },
        unbanMember: noopMutation,
        addMemberByEmail: noopMutation,
        createRoleInvite: noopMutation,
      },
    },
  };
});

import { MembersSettings } from "./members-settings";

describe("Members settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.roster.mockReturnValue({
      data: {
        pages: [
          {
            items: [
              {
                userId: "owner",
                role: "owner",
                displayName: "Community Owner",
              },
              {
                userId: "admin",
                role: "admin",
                displayName: "Community Admin",
              },
              {
                userId: "member",
                role: "member",
                displayName: "Community Member",
                joinedAt: new Date("2026-03-03T12:00:00.000Z"),
              },
            ],
          },
        ],
      },
    });
  });

  it("filters statuses without promoting admins or owners into the admin action scope", () => {
    mocks.roster.mockReturnValue({
      ...mocks.roster(),
      hasNextPage: true,
      fetchNextPage: vi.fn(),
    });
    renderWithIntl(
      <MembersSettings
        slug="makers"
        myRole="admin"
        joinPolicy="approval_required"
      />,
    );
    expect(screen.getByRole("tab", { name: /Pending/ })).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: "Active (3+)" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("searchbox", { name: "Search by name or bio" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Actions for Community Admin" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Actions for Community Owner" }),
    ).toBeNull();
    const filter = screen.getByRole("combobox", { name: "Filter by role" });
    expect(filter).toHaveAttribute("data-slot", "select-trigger");
    expect(filter).toHaveTextContent("All roles");
    const original = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "scrollIntoView",
    );
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: vi.fn(),
    });
    try {
      fireEvent.keyDown(filter, { key: "Enter" });
      fireEvent.click(screen.getByRole("option", { name: "Member" }));
    } finally {
      if (original)
        Object.defineProperty(
          HTMLElement.prototype,
          "scrollIntoView",
          original,
        );
      else Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
    }
    expect(screen.queryByText("Community Admin")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Filtering loaded members",
    );
    expect(
      screen.getByRole("button", { name: "Load more members" }),
    ).toBeEnabled();
    expect(
      screen.getByRole("combobox", { name: "Role for Community Member" }),
    ).toBeInTheDocument();
  });

  it("uses an accessible disclosure for existing add-member and invite controls", () => {
    renderWithIntl(
      <MembersSettings slug="makers" myRole="owner" joinPolicy="open" />,
    );
    const add = screen.getByRole("button", { name: "Add a member" });
    expect(add).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(add);
    expect(add).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("textbox", { name: "Email address" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: /generate/i })).toBeDisabled();
  });

  it.each([
    ["Remove", "current join policy", mocks.removeMember],
    ["Ban", "lifts the ban", mocks.banMember],
  ])(
    "searches the existing roster and confirms %s before calling the matching mutation",
    async (label, consequence, mutate) => {
      mocks.confirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
      renderWithIntl(
        <MembersSettings slug="makers" myRole="owner" joinPolicy="open" />,
      );
      fireEvent.change(screen.getByRole("searchbox"), {
        target: { value: "Member" },
      });
      await waitFor(() =>
        expect(mocks.roster).toHaveBeenCalledWith(
          expect.objectContaining({ slug: "makers", q: "Member" }),
          expect.anything(),
        ),
      );
      expect(screen.getByText("Joined Mar 3, 2026")).toHaveAttribute(
        "datetime",
        "2026-03-03T12:00:00.000Z",
      );
      const menu = screen.getByRole("button", {
        name: "Actions for Community Member",
      });
      async function selectAction() {
        fireEvent.keyDown(menu, { key: "Enter" });
        const action = await screen.findByRole("menuitem", { name: label });
        expect(action).toHaveAttribute(
          "data-variant",
          label === "Ban" ? "destructive" : "default",
        );
        fireEvent.click(action);
      }
      await selectAction();
      await waitFor(() =>
        expect(mocks.confirm).toHaveBeenCalledWith(
          expect.objectContaining({
            title: `${label} Community Member?`,
            description: expect.stringContaining(consequence),
          }),
        ),
      );
      expect(mutate).not.toHaveBeenCalled();
      await selectAction();
      await waitFor(() =>
        expect(mutate).toHaveBeenCalledExactlyOnceWith({
          slug: "makers",
          userId: "member",
        }),
      );
    },
  );

  it("uses the existing role update with the selected member ID", async () => {
    renderWithIntl(
      <MembersSettings slug="makers" myRole="owner" joinPolicy="open" />,
    );
    const role = screen.getByRole("combobox", {
      name: "Role for Community Member",
    });
    const originalScroll = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "scrollIntoView",
    );
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: vi.fn(),
    });
    try {
      fireEvent.keyDown(role, { key: "Enter" });
      const option = await screen.findByRole("option", { name: "Moderator" });
      fireEvent.keyDown(option, { key: "Enter" });
    } finally {
      if (originalScroll)
        Object.defineProperty(
          HTMLElement.prototype,
          "scrollIntoView",
          originalScroll,
        );
      else Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
    }
    expect(mocks.setMemberRole).toHaveBeenCalledWith({
      slug: "makers",
      userId: "member",
      role: "moderator",
    });
  });
});
