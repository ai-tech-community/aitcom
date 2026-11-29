import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/components/magazines/test-intl";
import { OfferPurchaseView } from "./offer-purchase-view";
import { samplePayments } from "./payments-preview";

describe("member purchase screen", () => {
  it("shows recurring price and submits an edited receipt address with explicit consent", async () => {
    const offer = {
      ...samplePayments.offers[0]!,
      amount: 1200,
      interval: "month" as const,
    };
    const checkout = vi.fn().mockResolvedValue(undefined);
    const view = (receiptEmail?: string) => (
      <OfferPurchaseView
        offer={offer}
        slug="example"
        signedIn
        admitted
        appearance="primary"
        receiptEmail={receiptEmail}
        onCheckout={checkout}
      />
    );
    const { rerender } = renderWithIntl(view());
    const email = screen.getByLabelText("Email for your receipt");
    expect(email).toHaveValue("");

    rerender(view("buyer@example.com"));
    expect(email).toHaveValue("buyer@example.com");
    fireEvent.change(email, { target: { value: "receipts@example.com" } });
    rerender(view("new-session-email@example.com"));
    expect(email).toHaveValue("receipts@example.com");
    expect(screen.getByText("€12.00")).toBeVisible();
    expect(screen.getByText("per month")).toBeVisible();
    const submit = screen.getByRole("button", {
      name: "Continue to secure checkout",
    });
    fireEvent.click(submit);
    expect(checkout).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(submit);
    await waitFor(() =>
      expect(checkout).toHaveBeenCalledWith({
        email: "receipts@example.com",
        amount: undefined,
        consent: true,
      }),
    );
  });

  it("allows public one-off support without community admission", async () => {
    const checkout = vi.fn().mockResolvedValue(undefined);
    renderWithIntl(
      <OfferPurchaseView
        offer={samplePayments.offers[3]!}
        slug="example"
        signedIn={false}
        admitted={false}
        onCheckout={checkout}
      />,
    );
    fireEvent.change(screen.getByLabelText("Email for your receipt"), {
      target: { value: "supporter@example.com" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Continue to secure checkout" }),
    );
    await waitFor(() =>
      expect(checkout).toHaveBeenCalledWith({
        email: "supporter@example.com",
        amount: 1000,
        consent: false,
      }),
    );
  });
  it.each(["legacy", "primary", "list"] as const)(
    "requires recurring consent for the %s appearance",
    async (appearance) => {
      const checkout = vi.fn().mockResolvedValue(undefined);
      renderWithIntl(
        <OfferPurchaseView
          offer={samplePayments.offers[0]!}
          slug="example"
          appearance={appearance}
          signedIn
          admitted
          onCheckout={checkout}
        />,
      );
      fireEvent.change(screen.getByLabelText("Email for your receipt"), {
        target: { value: "buyer@example.com" },
      });
      const buy = screen.getByRole("button", {
        name: "Continue to secure checkout",
      });
      expect(buy).toHaveAttribute(
        "data-variant",
        appearance === "list" ? "outline" : "default",
      );
      fireEvent.click(buy);
      expect(checkout).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("checkbox"));
      fireEvent.click(buy);
      await waitFor(() =>
        expect(checkout).toHaveBeenCalledWith({
          email: "buyer@example.com",
          consent: true,
          amount: undefined,
        }),
      );
    },
  );
  it("keeps draft offers visible to review without enabling payment", () => {
    renderWithIntl(
      <OfferPurchaseView
        offer={samplePayments.offers[2]!}
        slug="example"
        signedIn
        admitted
        onCheckout={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Continue to secure checkout" }),
    ).toBeDisabled();
    expect(screen.getByText(/Draft preview/)).toBeInTheDocument();
  });
  it("directs existing subscribers to their billing controls", () => {
    renderWithIntl(
      <OfferPurchaseView
        offer={samplePayments.offers[0]!}
        slug="example"
        signedIn
        admitted
        membershipExists
        onCheckout={vi.fn()}
      />,
    );
    expect(screen.getByRole("link", { name: "My payments" })).toHaveAttribute(
      "href",
      "/en/dashboard/payments",
    );
    expect(
      screen.queryByRole("button", { name: "Continue to secure checkout" }),
    ).not.toBeInTheDocument();
  });
});
