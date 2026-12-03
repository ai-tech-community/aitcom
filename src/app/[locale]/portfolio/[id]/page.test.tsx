import { render, screen } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { expect, it, vi } from "vitest";
import en from "../../../../../messages/en.json";
import MemberPortfolio, { generateMetadata } from "./page";

const { profile, previewImage } = vi.hoisted(() => ({
  profile: vi.fn(),
  previewImage: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/server/members/profile-page", () => ({
  requireMemberProfile: profile,
}));
vi.mock("@/server/better-auth/server", () => ({
  getSession: async () => null,
}));
vi.mock("@/server/members/portfolio", () => ({
  portfolioPreviewImage: previewImage,
}));
vi.mock("@/lib/metadata", async (load) => ({
  ...(await load<Record<string, unknown>>()),
  localeAlternates: async () => ({}),
}));
vi.mock("@/components/members/roster-message-action", () => ({
  RosterMessageAction: () => <button>Message</button>,
}));
vi.mock("@/components/share/share-actions", () => ({
  ShareActions: ({ url }: { url: string }) => (
    <div data-testid="share">{url}</div>
  ),
}));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "en",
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

const shown = (audience: string, kind: string) =>
  profile.mockResolvedValue({
    audience,
    profile: { displayName: "Ada", bio: " " },
    reach: { kind },
  });

it("lets the owner copy a public link, without a button to message themselves", async () => {
  shown("owner", "public");
  render(await MemberPortfolio(props));
  expect(screen.getByTestId("share")).toHaveTextContent(
    /\/en\/portfolio\/ada$/,
  );
  expect(screen.queryByRole("button", { name: "Message" })).toBeNull();
});

it("offers visitors a way to message the maker", async () => {
  shown("visitor", "public");
  render(await MemberPortfolio(props));
  expect(screen.getByRole("button", { name: "Message" })).toBeVisible();
});

it("offers no link to a portfolio only its owner can open", async () => {
  shown("owner", "ownerOnly");
  render(await MemberPortfolio(props));
  expect(screen.queryByTestId("share")).toBeNull();
});

it("previews the member's own work when the link is shared", async () => {
  shown("visitor", "public");
  previewImage.mockResolvedValueOnce("/api/media/file/a.jpg");
  expect(await generateMetadata(props)).toMatchObject({
    description: "Projects by Ada on AIT Community.",
    openGraph: { images: ["/api/media/file/a.jpg"] },
  });
});
