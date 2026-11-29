import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithIntl } from "@/components/magazines/test-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { CommunityOffers } from "./community-offers";
import { samplePayments } from "./payments-preview";

const mocks = vi.hoisted(() => ({
  redesign: true,
  signedIn: true,
  purchases: vi.fn(),
  offers: vi.fn(),
  order: vi.fn(),
  checkout: vi.fn(),
  session: vi.fn(),
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => mocks.redesign,
}));
vi.mock("@/components/communities/use-community-join", () => ({
  useViewerSignedIn: () => mocks.signedIn,
}));
vi.mock("@/server/better-auth/client", () => ({
  authClient: { useSession: mocks.session },
}));
vi.mock("@/trpc/react", () => ({
  api: {
    communityPayments: {
      publicOffers: { useQuery: mocks.offers },
      mine: { useQuery: mocks.purchases },
      orderStatus: { useQuery: mocks.order },
      checkout: { useMutation: () => ({ mutateAsync: mocks.checkout }) },
    },
  },
}));

function show() {
  return renderWithIntl(<CommunityOffers slug="workbench" />);
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.redesign = true;
  mocks.signedIn = true;
  mocks.offers.mockReturnValue({ data: { name: "Workbench", offers: [] } });
  mocks.order.mockReturnValue({ isPending: true });
  mocks.session.mockReturnValue({ data: null });
});

it("keeps the footer links quiet and in a fixed order without reading orders", () => {
  show();
  const navigation = within(screen.getByRole("navigation"));
  const [community, payments] = navigation.getAllByRole("link");
  expect(community).toHaveAccessibleName(en.payments.back);
  expect(community).toHaveAttribute("href", "/en/communities/workbench");
  expect(payments).toHaveAccessibleName(en.payments.myPayments);
  expect(payments).toHaveAttribute("href", "/en/dashboard/payments");
  expect(community).toHaveAttribute("data-variant", "ghost");
  expect(payments).toHaveAttribute("data-variant", "ghost");
  expect(mocks.purchases).not.toHaveBeenCalled();
});

it.each([
  [1, "default"],
  [2, "outline"],
] as const)(
  "uses the expected purchase weight for %i published offers",
  (count, variant) => {
    mocks.offers.mockReturnValue({
      data: {
        name: "Workbench",
        admitted: true,
        offers: Array.from({ length: count }, (_, index) => ({
          id: String(index),
          title: `Offer ${index}`,
          kind: "course",
          interval: "once",
          amount: 2000,
          published: true,
        })),
      },
    });
    show();
    const buttons = screen.getAllByRole("button", { name: en.payments.buy });
    expect(buttons).toHaveLength(count);
    for (const button of buttons)
      expect(button).toHaveAttribute("data-variant", variant);
  },
);

it("keeps legacy links in order without fetching payment history", () => {
  mocks.redesign = false;
  show();
  expect(
    screen.getAllByRole("link").map((link) => link.getAttribute("href")),
  ).toEqual(["/en/communities/workbench", "/en/dashboard/payments"]);
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(mocks.purchases).not.toHaveBeenCalled();
});

it("only offers a community return to signed-out viewers", () => {
  mocks.signedIn = false;
  show();
  expect(
    within(screen.getByRole("navigation")).getAllByRole("link"),
  ).toHaveLength(1);
  expect(mocks.purchases).not.toHaveBeenCalled();
});

describe("offer checkout and payment status", () => {
  const offer = samplePayments.offers[0]!;
  const detail = {
    data: { offers: [offer], admitted: true, name: "Workbench" },
  };

  it("leaves the legacy receipt field blank for a signed-in viewer", () => {
    mocks.redesign = false;
    mocks.offers.mockReturnValue(detail);
    mocks.session.mockReturnValue({
      data: { user: { email: "live@example.com" } },
    });
    renderWithIntl(<CommunityOffers slug="workbench" offerId={offer.id} />);
    expect(screen.getByLabelText("Email for your receipt")).toHaveValue("");
    expect(mocks.session).not.toHaveBeenCalled();
  });

  it("takes the live session address and sends the edited address through checkout", async () => {
    mocks.offers.mockReturnValue(detail);
    const view = <CommunityOffers slug="workbench" offerId={offer.id} />;
    const { rerender } = renderWithIntl(view);
    const email = screen.getByLabelText("Email for your receipt");
    expect(email).toHaveValue("");
    mocks.session.mockReturnValue({
      data: { user: { email: "live@example.com" } },
    });
    rerender(<CommunityOffers slug="workbench" offerId={offer.id} />);
    expect(email).toHaveValue("live@example.com");

    mocks.checkout.mockRejectedValue(new Error("Checkout unavailable"));
    fireEvent.change(email, { target: { value: "receipts@example.com" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to secure checkout" }),
    );
    await waitFor(() =>
      expect(mocks.checkout).toHaveBeenCalledWith({
        offerId: offer.id,
        email: "receipts@example.com",
        amount: undefined,
        consent: true,
        requestKey: expect.any(String),
        locale: "en",
      }),
    );
  });

  it("thanks paid buyers while fulfillment is pending and marks required refunds in danger", () => {
    mocks.offers.mockReturnValue(detail);
    mocks.order.mockReturnValue({
      data: { status: "paid", fulfillment: "pending" },
    });
    const { rerender } = renderWithIntl(
      <CommunityOffers slug="workbench" offerId={offer.id} orderId="order" />,
    );
    expect(
      screen.getByRole("heading", { name: "Your payment status" }),
    ).toBeVisible();
    expect(screen.getByText(/thank you/i)).toBeVisible();

    mocks.order.mockReturnValue({
      data: { status: "paid", fulfillment: "refund_required" },
    });
    rerender(
      <CommunityOffers slug="workbench" offerId={offer.id} orderId="order" />,
    );
    expect(
      screen.getByText(/payment received; fulfillment needs a refund/i),
    ).toHaveClass("text-destructive");
  });
});
