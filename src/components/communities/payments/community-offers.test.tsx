import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import { CommunityOffers } from "./community-offers";

const mocks = vi.hoisted(() => ({
  redesign: true,
  signedIn: true,
  purchases: vi.fn(),
  offers: vi.fn(),
  order: vi.fn(),
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => mocks.redesign,
}));
vi.mock("@/components/communities/use-community-join", () => ({
  useViewerSignedIn: () => mocks.signedIn,
}));
vi.mock("@/trpc/react", () => ({
  api: {
    communityPayments: {
      publicOffers: { useQuery: mocks.offers },
      mine: { useQuery: mocks.purchases },
      orderStatus: { useQuery: mocks.order },
      checkout: { useMutation: () => ({}) },
    },
  },
}));

function show() {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <CommunityOffers slug="workbench" />
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.redesign = true;
  mocks.signedIn = true;
  mocks.offers.mockReturnValue({ data: { name: "Workbench", offers: [] } });
  mocks.order.mockReturnValue({});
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
