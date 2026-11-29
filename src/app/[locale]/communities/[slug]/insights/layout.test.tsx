import { Suspense } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../../../../messages/en.json";

const fake = vi.hoisted(() => ({
  redesign: false,
  query: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => fake.redesign,
}));
vi.mock("@/trpc/react", () => ({
  api: { communities: { getMyCommunities: { useQuery: fake.query } } },
}));
import InsightsLayout from "./layout";

async function show() {
  const params = Promise.resolve({ slug: "builders", locale: "en" });
  await act(async () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <Suspense fallback={null}>
          <InsightsLayout params={params}>
            <p>Insights content</p>
          </InsightsLayout>
        </Suspense>
      </NextIntlClientProvider>,
    );
    await params;
  });
}

beforeEach(() => {
  fake.redesign = false;
  vi.clearAllMocks();
});
describe("Insights layout membership dependency", () => {
  it.each([false, true])(
    "shows failed access reads with retry rather than denying access (redesign %s)",
    async (redesign) => {
      fake.redesign = redesign;
      fake.query.mockReturnValue({ isError: true, refetch: fake.refetch });
      await show();
      const alert = screen.getByRole("alert");
      expect(alert).toBeInTheDocument();
      if (redesign) {
        const heading = screen.getByRole("heading", { name: "Insights" });
        const frame = heading.closest(".max-w-community");
        expect(frame).toContainElement(alert);
      } else {
        expect(screen.queryByRole("heading", { name: "Insights" })).toBeNull();
      }
      fireEvent.click(screen.getByRole("button", { name: "Retry" }));
      expect(fake.refetch).toHaveBeenCalledOnce();
      expect(
        screen.queryByText(en.communities.insights.accessDenied),
      ).not.toBeInTheDocument();
      expect(screen.queryByText("Insights content")).not.toBeInTheDocument();
    },
  );

  it("waits for membership data", async () => {
    fake.query.mockReturnValue({ isLoading: true });
    await show();
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
    expect(screen.queryByText("Insights content")).not.toBeInTheDocument();
  });

  it.each(["owner", "admin", "moderator"])(
    "preserves access for active %s",
    async (role) => {
      fake.query.mockReturnValue({
        data: [{ slug: "builders", role, status: "active" }],
      });
      await show();
      expect(screen.getByText("Insights content")).toBeInTheDocument();
    },
  );

  it("keeps the redesigned access gate and shows a route back to the community", async () => {
    fake.redesign = true;
    fake.query.mockReturnValue({
      data: [{ slug: "builders", role: "member", status: "active" }],
    });
    await show();
    expect(screen.getByRole("heading", { name: "Insights" })).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Back to community home" }),
    ).toHaveAttribute("href", "/communities/builders");
    expect(screen.queryByText("Insights content")).not.toBeInTheDocument();
  });

  it("rejects an inactive owner", async () => {
    fake.query.mockReturnValue({
      data: [{ slug: "builders", role: "owner", status: "banned" }],
    });
    await show();
    expect(
      screen.getByText(en.communities.insights.accessDenied),
    ).toBeInTheDocument();
    expect(screen.queryByText("Insights content")).not.toBeInTheDocument();
  });
});
