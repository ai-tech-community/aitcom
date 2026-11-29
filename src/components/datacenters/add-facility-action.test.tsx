import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "../../../messages/en.json";
import { AddFacilityAction } from "./add-facility-action";

const mocks = vi.hoisted(() => ({
  path: "/investigations/datacenters",
  user: null as { id: string } | null,
  search: vi.fn(),
  submit: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: (props: React.ComponentProps<"a">) => <a {...props} />,
  usePathname: () => mocks.path,
  useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock("@/server/better-auth/client", () => ({
  authClient: {
    useSession: () => ({ data: mocks.user && { user: mocks.user } }),
  },
}));
vi.mock("@/trpc/react", () => ({
  api: {
    datacenters: {
      searchBrands: { useQuery: mocks.search },
      submit: {
        useMutation: (options: { onSuccess: () => void }) => ({
          isPending: false,
          mutate: (input: unknown) => {
            mocks.submit(input);
            options.onSuccess();
          },
        }),
      },
    },
  },
}));

function renderAction() {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <AddFacilityAction />
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.path = "/investigations/datacenters";
  mocks.user = null;
  mocks.search.mockReturnValue({
    data: [{ id: "operator-id", canonicalName: "Example operator" }],
  });
});

describe("Add facility action", () => {
  it("returns guests to Facilities after signing in", () => {
    renderAction();

    expect(
      screen.getByRole("link", { name: "Add a facility" }),
    ).toHaveAttribute(
      "href",
      "/auth/signin?redirect=%2Fen%2Finvestigations%2Fdatacenters",
    );
    expect(mocks.submit).not.toHaveBeenCalled();
  });

  it("does not display on other investigation tabs", () => {
    mocks.path = "/investigations/datacenters/energy-growth";
    renderAction();

    expect(screen.queryByText("Add a facility")).toBeNull();
  });

  it("uses the existing brand lookup and facility submission procedure", () => {
    mocks.user = { id: "signed-in" };
    renderAction();
    fireEvent.click(screen.getByRole("button", { name: "Add a facility" }));
    expect(
      screen.getByRole("dialog", { name: "Add a facility" }),
    ).toBeVisible();
    const submit = screen.getByRole("button", { name: "Submit facility" });
    expect(submit).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Operator company"), {
      target: { value: "Example" },
    });
    expect(mocks.search).toHaveBeenLastCalledWith(
      { q: "Example", limit: 8 },
      { enabled: true },
    );
    fireEvent.click(screen.getByRole("button", { name: "Example operator" }));
    for (const [label, value] of [
      ["Facility name", "Example datacenter"],
      ["Latitude", "0"],
      ["Longitude", "12.5"],
      ["Two-letter country code", "nl"],
      ["Source URL", "https://example.org/site"],
    ]) {
      fireEvent.change(screen.getByLabelText(label!), { target: { value } });
    }

    fireEvent.submit(submit.closest("form")!);
    expect(mocks.submit).toHaveBeenCalledExactlyOnceWith({
      name: "Example datacenter",
      slug: "example-datacenter",
      operatorBrandId: "operator-id",
      lat: 0,
      lng: 12.5,
      country: "NL",
      sources: [{ url: "https://example.org/site" }],
    });
    expect(screen.getByText("Facility submitted for review.")).toBeVisible();
    expect(mocks.refresh).toHaveBeenCalledOnce();
  });
});
