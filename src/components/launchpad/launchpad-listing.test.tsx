import type { ComponentProps } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { LaunchpadListing } from "./launchpad-listing";

const mocks = vi.hoisted(() => ({
  redesign: true,
  list: vi.fn(() => ({ data: { projects: [], hasNextPage: false } })),
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => mocks.redesign,
}));
vi.mock("@/server/better-auth/client", () => ({
  authClient: { useSession: () => ({ data: { user: { id: "user" } } }) },
}));
vi.mock("@/trpc/react", () => ({
  api: { launchpad: { list: { useQuery: mocks.list } } },
}));
vi.mock("@/i18n/navigation", () => ({
  Link: (props: ComponentProps<"a">) => <a {...props} />,
}));
vi.mock("./launchpad-card", () => ({ LaunchpadCard: () => null }));

function show() {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <LaunchpadListing inCommunity />
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.redesign = true;
});

it.each([false, true])(
  "keeps the project submission route and only previews empty results in the redesign (%s)",
  (redesign) => {
    mocks.redesign = redesign;
    const { container } = show();
    const submit = screen.getByRole("link", {
      name: en.launchpad.submitProject,
    });
    expect(submit).toHaveAttribute("href", "/launchpad/new");
    const preview = container.querySelector("[inert]");
    if (redesign) {
      expect(preview).toHaveAttribute("aria-hidden", "true");
      expect(submit.compareDocumentPosition(preview!)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    } else {
      expect(preview).toBeNull();
    }
  },
);

it("uses the existing list query when clearing filters from empty results", () => {
  const { launchpad } = en.redesign.communityExtras;
  show();
  fireEvent.change(screen.getByLabelText(launchpad.stage), {
    target: { value: "prototype" },
  });
  expect(mocks.list).toHaveBeenLastCalledWith(
    expect.objectContaining({ stage: "prototype" }),
  );
  fireEvent.click(screen.getByRole("button", { name: launchpad.clear }));
  expect(mocks.list).toHaveBeenLastCalledWith(
    expect.objectContaining({ stage: "all", page: 1 }),
  );
});
