import { render, screen } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { expect, it, vi } from "vitest";
import en from "../../../../../messages/en.json";
import MemberPortfolio, { generateMetadata } from "./page";

const profile = vi.hoisted(() => vi.fn());
vi.mock("@/server/members/profile-page", () => ({
  requireMemberProfile: profile,
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async () =>
    createTranslator({ locale: "en", messages: en, namespace: "portfolio" }),
}));
vi.mock("@/components/portfolio/portfolio-list", () => ({
  PortfolioList: ({
    ownerId,
    pageValue,
    standalone,
  }: {
    ownerId: string;
    pageValue: string;
    standalone: boolean;
  }) => (
    <div
      data-testid="gallery"
      data-owner={ownerId}
      data-page={pageValue}
      data-standalone={standalone}
    />
  ),
}));
vi.mock("@/components/members/owner-only-notice", () => ({
  OwnerOnlyNotice: () => null,
}));
vi.mock("@/i18n/navigation", () => ({ Link: "a" }));

const props = {
  params: Promise.resolve({ id: "ada" }),
  searchParams: Promise.resolve({ page: "2" }),
};
it("renders a shareable member page with the member’s gallery and pagination", async () => {
  profile.mockResolvedValue({
    profile: { displayName: "Ada", bio: "Ceramic artist" },
    reach: { kind: "public" },
  });
  render(await MemberPortfolio(props));
  expect(
    screen.getByRole("heading", { level: 1, name: "Portfolio by Ada" }),
  ).toBeVisible();
  expect(
    screen.getByRole("link", { name: "View Ada’s profile" }),
  ).toHaveAttribute("href", "/members/ada");
  expect(screen.getByText("Ceramic artist").closest("header")).toContainElement(
    screen.getByRole("link", { name: "View Ada’s profile" }),
  );
  expect(screen.getByTestId("gallery")).toHaveAttribute("data-owner", "ada");
  expect(screen.getByTestId("gallery")).toHaveAttribute("data-page", "2");
  expect(screen.getByTestId("gallery")).toHaveAttribute(
    "data-standalone",
    "true",
  );
});
it("checks profile access for direct page visits and metadata", async () => {
  profile.mockRejectedValue(new Error("not found"));
  await expect(MemberPortfolio(props)).rejects.toThrow("not found");
  await expect(generateMetadata(props)).rejects.toThrow("not found");
});
