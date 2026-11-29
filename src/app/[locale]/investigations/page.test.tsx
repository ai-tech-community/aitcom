import { createTranslator, NextIntlClientProvider } from "next-intl";
import en from "../../../../messages/en.json";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("server-only", () => ({}));

const investigationStats = vi.hoisted(() => vi.fn());
const feature = vi.hoisted(() => ({ redesign: false }));
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => feature.redesign,
}));

vi.mock("@/trpc/server", () => ({
  api: { datacenters: { investigationStats } },
}));

vi.mock("next-intl/server", () => ({
  getLocale: async () => "en",
  getFormatter: async () => ({
    number: (value: number, options: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat("en", options).format(value),
  }),
  getTranslations: async (
    namespace:
      | "datacenterFacility"
      | "redesign.hubExtras.list"
      | "redesign.hubExtras.investigations",
  ) =>
    createTranslator({
      locale: "en",
      messages: en,
      namespace,
    }),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@/components/datacenters/mission-dialog", () => ({
  MissionDialog: () => null,
}));

import InvestigationsPage, { generateMetadata } from "./page";

const stats = {
  updatedAt: "2026-10-31T08:00:00.000Z",
  totals: {
    facilityCount: 2,
    totalMw: 10,
    plannedMw: 5,
    countries: 1,
    aiDedicated: 1,
  },
  supplierTotals: { linkCount: 3, supplierCount: 2 },
};

beforeEach(() => {
  feature.redesign = false;
  investigationStats.mockClear().mockResolvedValue(stats);
});

describe("investigations hub", () => {
  it("titles the page for datacenters and keeps /investigations", async () => {
    const meta = await generateMetadata();
    expect(meta.title).toBe("AI Datacenter Investigations");
    expect(meta.openGraph?.title).toBe("AI Datacenter Investigations");
    expect(meta.alternates).toMatchObject({
      canonical: "https://www.aitcommunity.org/en/investigations",
    });
  });

  it("shows the latest facility updated date", async () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        {await InvestigationsPage()}
      </NextIntlClientProvider>,
    );
    expect(
      screen.getByRole("heading", { name: "AI Datacenter Investigations" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Updated 2026.10.31")).toBeInTheDocument();
    expect(document.querySelector("time")).toHaveAttribute(
      "dateTime",
      "2026-10-31",
    );
  });
});

it("describes the capacity and AI facility ratios from the existing result", async () => {
  feature.redesign = true;
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      {await InvestigationsPage()}
    </NextIntlClientProvider>,
  );
  expect(
    screen.getByText("10 MW in operation of 15 MW in operation or planned"),
  ).toBeVisible();
  expect(
    screen.getByText("1 of 2 verified facilities dedicated to AI"),
  ).toBeVisible();
  expect(investigationStats).toHaveBeenCalledTimes(1);
});
