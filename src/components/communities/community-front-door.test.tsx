import { fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

import en from "../../../messages/en.json";
import type {
  JoinPolicy,
  MembershipStatus,
} from "@/server/communities/invite-policy";

vi.mock("next/navigation", () => ({
  usePathname: () => "/en/communities/workbench-notes",
  useSearchParams: () => new URLSearchParams({ topic: "general" }),
}));
const promptAuth = vi.hoisted(() => vi.fn());
vi.mock("@/components/auth/auth-required-dialog", () => ({
  useRequireAuth: () => ({ promptAuth }),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: (props: ComponentProps<"a">) => <a {...props} />,
}));
vi.mock("./community-public-preview", () => ({
  CommunityPublicPreview: () => null,
}));
vi.mock("./join-button", () => ({
  JoinButton: ({
    joinPolicy,
    membershipStatus,
  }: {
    joinPolicy: string;
    membershipStatus: string | null;
  }) => (
    <button data-policy={joinPolicy} data-status={membershipStatus ?? ""}>
      Membership action
    </button>
  ),
}));

import { CommunityFrontDoor } from "./community-front-door";

function frontDoor(
  joinPolicy: JoinPolicy,
  status: MembershipStatus | null = null,
  signedIn = false,
  description: string | null = "A community for practical AI experiments.",
  publiclyReadable = false,
) {
  const community = {
    slug: "workbench-notes",
    name: "Workbench Notes",
    description,
    joinPolicy,
    viewerMembershipStatus: status,
    isListedInDirectory: publiclyReadable,
    viewerCanReadContent: publiclyReadable,
  } as ComponentProps<typeof CommunityFrontDoor>["community"];
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <CommunityFrontDoor
        community={community}
        memberRole={null}
        signedIn={signedIn}
        publicSpaces={[]}
        spacesPending={false}
      />
    </NextIntlClientProvider>,
  );
}

describe("CommunityFrontDoor", () => {
  it.each<[JoinPolicy, string]>([
    ["open", "Only members can see inside"],
    ["approval_required", "This community is private"],
  ])(
    "explains %s and puts the membership action beside the policy",
    (policy, title) => {
      frontDoor(policy);
      expect(
        screen.getByRole("heading", { name: "Workbench Notes" }),
      ).toBeVisible();
      expect(
        screen.getByText("A community for practical AI experiments."),
      ).toBeVisible();
      const access = screen.getByRole("region", { name: title });
      expect(access).toHaveTextContent(
        policy === "open" ? "Join Workbench Notes" : "Check back here",
      );
      expect(
        within(access).getByRole("button", { name: "Membership action" }),
      ).toHaveAttribute("data-policy", policy);
      promptAuth.mockClear();
      fireEvent.click(
        within(access).getByRole("button", {
          name: "Already a member? Sign in",
        }),
      );
      expect(promptAuth).toHaveBeenCalledWith(en.communities.feed.signInTitle, {
        returnTo: "/en/communities/workbench-notes?topic=general",
      });
    },
  );

  it("explains that the feed is for members even when it offers public previews", () => {
    frontDoor("open", null, false, null, true);
    expect(
      screen.getByRole("region", { name: "Open to join" }),
    ).toHaveTextContent(
      "You’re in right away. Members can read the community feed.",
    );
  });

  it("keeps the join action visible when a visitor has no description to read", () => {
    frontDoor("open", null, false, "   ");
    expect(
      screen.getByRole("heading", { name: "Workbench Notes" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Membership action" }),
    ).toBeVisible();
    expect(screen.queryByText(/description/i)).toBeNull();
  });

  it("explains who can admit an outsider of an invitation-only community", () => {
    frontDoor("invite_only");
    expect(
      screen.getByRole("region", { name: "This community is private" }),
    ).toHaveTextContent("Ask a member to send you an invite link.");
    expect(
      screen.queryByRole("button", { name: "Membership action" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: en.redesign.join.auth.signIn }),
    ).toBeVisible();
  });

  it("announces a pending request without offering another request", () => {
    frontDoor("approval_required", "pending_approval", true);
    expect(screen.getByRole("status")).toHaveTextContent(
      "You asked to join Workbench Notes. Once an organizer says yes, you can see everything inside.",
    );
    expect(
      screen.queryByRole("button", { name: "Membership action" }),
    ).toBeNull();
    expect(
      screen.getByRole("link", { name: "Explore communities" }),
    ).toBeVisible();
  });

  it("keeps an explicit invitation actionable", () => {
    frontDoor("invite_only", "invited", true);
    const access = screen.getByRole("region", {
      name: "This community is private",
    });
    expect(access).toHaveTextContent(
      "You are invited to Workbench Notes. Accept the invitation to see everything inside.",
    );
    expect(
      within(access).getByRole("button", { name: "Membership action" }),
    ).toHaveAttribute("data-status", "invited");
  });

  it("keeps the blocked membership explanation when access is unavailable", () => {
    frontDoor("open", "banned", true);
    expect(
      screen.getByRole("region", { name: "Only members can see inside" }),
    ).toHaveTextContent("You can't join Workbench Notes.");
    expect(
      screen.queryByRole("button", { name: "Membership action" }),
    ).toBeNull();
  });

  it("names a lapsed paid membership and links to the original offers route", () => {
    frontDoor("open", "active", true);
    const access = screen.getByRole("region", {
      name: "Membership access has ended",
    });
    expect(access).toHaveTextContent(
      "Your paid membership of Workbench Notes has ended. Renew it to see everything inside again.",
    );
    expect(
      within(access).getByRole("link", { name: "See membership options" }),
    ).toHaveAttribute("href", "/communities/workbench-notes/offers");
  });
});
