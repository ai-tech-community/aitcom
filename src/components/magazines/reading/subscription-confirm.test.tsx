import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { renderWithIntl } from "../test-intl";
import { SubscriptionConfirm } from "./subscription-confirm";

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => true,
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    locale,
    ...props
  }: React.ComponentProps<"a"> & { locale?: string }) => (
    <a data-locale={locale} {...props} />
  ),
}));

const magazine = { slug: "pier-light", name: "Pier Light" };

it("uses the same confirmation endpoint, token and locale", () => {
  renderWithIntl(
    <SubscriptionConfirm
      status="ready"
      magazine={magazine}
      token="pending-token"
      locale="fr"
    />,
  );
  const form = screen.getByRole("button").closest("form");
  expect(form).toHaveAttribute("method", "post");
  expect(form).toHaveAttribute("action", "/api/magazine-subscriptions/confirm");
  expect(form?.querySelector('input[name="t"]')).toHaveValue("pending-token");
  expect(form?.querySelector('input[name="locale"]')).toHaveValue("fr");
});

it.each(["subscribed", "expired"] as const)(
  "returns to the publication on the %s state",
  (status) => {
    renderWithIntl(
      <SubscriptionConfirm
        status={status}
        magazine={magazine}
        token=""
        locale="en"
      />,
    );
    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "/magazines/pier-light",
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  },
);

it("offers the publication directory when the link contains no known magazine", () => {
  renderWithIntl(
    <SubscriptionConfirm
      status="invalid"
      magazine={null}
      token=""
      locale="en"
    />,
  );
  expect(
    screen.getByRole("link", { name: "Browse magazines" }),
  ).toHaveAttribute("href", "/magazines");
});
