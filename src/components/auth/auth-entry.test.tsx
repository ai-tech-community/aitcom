import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";

import en from "../../../messages/en.json";
import type { AuthCommunity } from "@/lib/communities/join-auth-context";

import { AuthEntry } from "./auth-entry";

const community: AuthCommunity = {
  name: "Repair Studio",
  joinPolicy: "open",
  logoUrl: null,
  bannerUrl: null,
  bannerAlt: null,
  themeId: "plain",
  memberCount: null,
};

function show(details: Partial<AuthCommunity>) {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <AuthEntry title="Sign in" community={{ ...community, ...details }}>
        <button>Continue</button>
      </AuthEntry>
    </NextIntlClientProvider>,
  );
}

describe("account-entry community companion", () => {
  it("uses the banner and the same public facts as the front door", () => {
    show({
      bannerUrl: "https://example.com/banner.jpg",
      bannerAlt: "A studio full of tools",
      description: "Learn to repair everyday objects.",
      memberCount: 12,
    });
    const panel = within(screen.getByRole("complementary"));
    expect(
      panel.getByRole("img", { name: "A studio full of tools" }),
    ).toHaveAttribute("src", "https://example.com/banner.jpg");
    expect(panel.getByText("Repair Studio")).toBeVisible();
    expect(panel.getByText("Learn to repair everyday objects.")).toBeVisible();
    expect(panel.getByText("12 members")).toBeVisible();
  });

  it("can use available spaces as the benefit with no cover or public roster", () => {
    show({
      spaces: [
        { kind: "builtin", builtinSurface: "gallery", name: "Workshop photos" },
      ],
    });
    const panel = within(screen.getByRole("complementary"));
    expect(panel.getByText("Explore Workshop photos.")).toBeVisible();
    expect(panel.queryByRole("img")).toBeNull();
    expect(panel.queryByText(/members|Organized by/)).toBeNull();
  });
});
