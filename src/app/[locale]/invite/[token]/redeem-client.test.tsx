import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "../../../../../messages/en.json";

const mocks = vi.hoisted(() => ({
  redeem: vi.fn(),
  replace: vi.fn(),
  error: null as { data: { code: string } } | null,
  data: undefined as { status: string } | undefined,
}));

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
  Link: (props: ComponentProps<"a">) => <a {...props} />,
}));
vi.mock("@/trpc/react", () => ({
  api: {
    communities: {
      redeemInvite: {
        useMutation: () => ({
          data: mocks.data,
          error: mocks.error,
          mutate: mocks.redeem,
        }),
      },
    },
  },
}));

import { RedeemInviteClient } from "./redeem-client";

const attribution = "?delivery=d76b670f-e48c-4b47-a3ef-d809dff69096";

function renderRedemption(redesign: boolean) {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <RedeemInviteClient
        token="opaque-code"
        attribution={attribution}
        community={
          redesign ? { name: "Workbench", slug: "workbench" } : undefined
        }
      />
    </NextIntlClientProvider>,
  );
}

describe("invitation redemption", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.error = null;
    mocks.data = undefined;
  });

  it("takes an admitted invitee to the membership checkout entry", () => {
    mocks.error = { data: { code: "PRECONDITION_FAILED" } };
    renderRedemption(true);
    expect(
      screen.getByRole("heading", { name: "Choose a membership" }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "View membership offers" }),
    ).toHaveAttribute("href", "/communities/workbench/offers");
    expect(mocks.redeem).toHaveBeenCalledWith({
      token: "opaque-code",
      deliveryId: "d76b670f-e48c-4b47-a3ef-d809dff69096",
    });
  });

  it("links back to the request once a community requires approval", () => {
    mocks.data = { status: "pending_approval" };
    renderRedemption(true);
    expect(
      screen.getByRole("heading", { name: "Your request is pending" }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "View your request" }),
    ).toHaveAttribute("href", "/communities/workbench");
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("keeps the legacy pending state for flag-off callers", () => {
    mocks.data = { status: "pending_approval" };
    renderRedemption(false);
    expect(screen.getByText(en.communities.invite.pendingTitle)).toBeVisible();
    expect(
      screen.queryByRole("link", { name: "View your request" }),
    ).toBeNull();
  });
});
