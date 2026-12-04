import { render, screen } from "@testing-library/react";
import { NextIntlClientProvider, createTranslator } from "next-intl";
import { beforeEach, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { PortfolioList } from "./portfolio-list";

const read = vi.hoisted(() => vi.fn());
vi.mock("@/server/members/portfolio", () => ({ readPortfolio: read }));
vi.mock("@/server/members/profile-access", () => ({
  loadProfileGate: async () => ({ reach: { kind: "public" } }),
}));
vi.mock("@/server/db", () => ({ db: {} }));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "en",
  getTranslations: async () =>
    createTranslator({ locale: "en", messages: en, namespace: "portfolio" }),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: "a",
  getPathname: ({ href }: { href: string }) => `/en${href}`,
}));
vi.mock("@/components/members/owner-only-notice", () => ({
  OwnerOnlyNotice: () => null,
}));
vi.mock("./clear-intent", () => ({
  ClearIntent: () => <div data-testid="clear-intent" />,
}));
vi.mock("./piece-editor", () => ({
  PieceEditor: ({ defaultOpen }: { defaultOpen?: boolean }) => (
    <div data-testid="editor" data-open={String(!!defaultOpen)} />
  ),
}));
vi.mock("./piece-inquiry", () => ({
  PieceInquiry: ({
    title,
    defaultOpen,
  }: {
    title: string;
    defaultOpen?: boolean;
  }) => <div data-testid={title} data-open={String(!!defaultOpen)} />,
}));

const piece = (id: string) => ({
  id,
  ownerId: "ada",
  title: `Title ${id}`,
  description: "Text",
  link: null,
  videos: [],
  images: [],
  available: true,
  featured: false,
  createdAt: new Date(0),
  name: "Ada",
  avatarUrl: null,
});

async function show(
  viewerId: string | undefined,
  props: Parameters<typeof PortfolioList>[0] = {},
) {
  read.mockResolvedValue({
    pieces: [piece("a"), piece("b")],
    more: false,
    viewerId,
  });
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      {await PortfolioList(props)}
    </NextIntlClientProvider>,
  );
}

const returnTo = (link: HTMLElement) =>
  new URL(
    new URL(link.getAttribute("href")!, "https://x.test").searchParams.get(
      "redirect",
    )!,
    "https://x.test",
  );

beforeEach(() => {
  read.mockReset();
});

it("sends a guest through sign-in with the piece they asked about", async () => {
  await show(undefined, { available: true, pageValue: "2" });
  const links = screen.getAllByRole("link", { name: "Ask about this work" });
  expect(returnTo(links[1]!).search).toBe("?hire=1&page=2&ask=b");
});

it("sends a guest through sign-in with the wish to add a project", async () => {
  await show(undefined);
  const target = returnTo(
    screen.getByRole("link", { name: "Sign in to add a project" }),
  );
  expect(target.pathname + target.search).toBe("/en/portfolio?page=1&add=1");
});

it("opens only the inquiry the returning guest asked for", async () => {
  await show("viewer", { intent: { ask: "b" } });
  expect(screen.getByTestId("Title a")).toHaveAttribute("data-open", "false");
  expect(screen.getByTestId("Title b")).toHaveAttribute("data-open", "true");
  expect(screen.getByTestId("editor")).toHaveAttribute("data-open", "false");
});

it("opens the editor for a returning guest who wanted to add a project", async () => {
  await show("viewer", { intent: { add: true } });
  expect(screen.getByTestId("editor")).toHaveAttribute("data-open", "true");
});

it("drops the intent from the address even when no dialog can open for it", async () => {
  await show("ada", { ownerId: "ada", intent: { ask: "a" } });
  expect(screen.getByTestId("clear-intent")).toBeInTheDocument();
  expect(screen.queryByTestId("Title a")).toBeNull();
});

it("leaves an ordinary address alone", async () => {
  await show("viewer");
  expect(screen.queryByTestId("clear-intent")).toBeNull();
});
