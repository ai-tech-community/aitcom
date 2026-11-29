import { screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/confirm-dialog";
import { renderWithIntl } from "@/components/magazines/test-intl";
import { InvitesSettings } from "./invites-settings";

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => true,
}));
vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({}),
    communities: {
      createInviteLink: { useMutation: () => ({}) },
      revokeInviteLink: { useMutation: () => ({}) },
      getInviteLinks: {
        useQuery: () => ({
          data: [
            { id: "1", code: "live", useCount: 1, maxUses: 2 },
            { id: "2", code: "exhausted", useCount: 2, maxUses: 2 },
            {
              id: "3",
              code: "outdated",
              useCount: 0,
              expiresAt: new Date("2000-01-01"),
            },
          ],
        }),
      },
    },
  },
}));

it("keeps invite actions and distinguishes expired and used-up links", () => {
  renderWithIntl(
    <ConfirmProvider>
      <InvitesSettings slug="makers" joinPolicy="open" />
    </ConfirmProvider>,
  );
  for (const [code, status] of [
    ["exhausted", "Used up"],
    ["outdated", "Expired"],
  ] as const) {
    const token = screen.getByText(code);
    expect(token).toHaveClass("text-muted-foreground");
    const row = within(token.parentElement!.parentElement!.parentElement!);
    expect(row.getByText(status)).toBeInTheDocument();
    expect(row.getAllByRole("button")).toHaveLength(1);
    expect(row.getByRole("button", { name: "Revoke" })).toBeEnabled();
  }
  const live = within(
    screen.getByText("live").parentElement!.parentElement!.parentElement!,
  );
  expect(live.getByRole("button", { name: "Copy link" })).toBeEnabled();
});
