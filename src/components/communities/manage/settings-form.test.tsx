import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import en from "../../../../messages/en.json";
import { COMMUNITY_DESCRIPTION_MAX } from "@/lib/communities/description";
import { ConfirmProvider } from "@/components/confirm-dialog";

const { mutate, state } = vi.hoisted(() => ({
  mutate: vi.fn(),
  state: { redesigned: false },
}));
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => state.redesigned,
}));

vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({ communities: { invalidate: vi.fn() } }),
    communities: {
      updateSettings: {
        useMutation: () => ({ mutate, isPending: false, reset: vi.fn() }),
      },
    },
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { SettingsForm } from "./settings-form";

const initialData = {
  name: "Makers",
  description: "A long about.",
  logoUrl: null,
  bannerUrl: "https://cdn.example.test/banner.png",
  joinPolicy: "open" as const,
  isListedInDirectory: true,
  feedPostPolicy: "all_members" as const,
  newsSector: "ai" as const,
};

describe("SettingsForm", () => {
  it("keeps the description limit and the banner on the general settings form", () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <ConfirmProvider>
          <SettingsForm
            slug="makers"
            initialData={initialData}
            discovery={{ status: "started", creatorEstablishedAt: null }}
          />
        </ConfirmProvider>
      </NextIntlClientProvider>,
    );
    expect(screen.getByLabelText("Description")).toHaveAttribute(
      "maxLength",
      String(COMMUNITY_DESCRIPTION_MAX),
    );
    expect(
      screen.getByText(
        `Up to ${COMMUNITY_DESCRIPTION_MAX} characters. The full text is saved and shown.`,
      ),
    ).toBeInTheDocument();
    expect(
      document.querySelector('img[src="https://cdn.example.test/banner.png"]'),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Upload banner" })).toBeEnabled();
  });
});

it("blocks description removal and saves an edited description with the same payload", () => {
  state.redesigned = true;
  try {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <ConfirmProvider>
          <SettingsForm
            slug="makers"
            initialData={initialData}
            discovery={{ status: "started", creatorEstablishedAt: null }}
          />
        </ConfirmProvider>
      </NextIntlClientProvider>,
    );
    const description = screen.getByLabelText("Description");
    const save = screen.getByRole("button", {
      name: en.redesign.adminSettings.general.saveSettings,
    });
    expect(save).toBeDisabled();
    fireEvent.change(description, { target: { value: "" } });
    expect(description).toHaveAccessibleDescription(
      /A description can't be removed yet/,
    );
    expect(save).toBeDisabled();
    fireEvent.submit(description.closest("form")!);
    expect(mutate).not.toHaveBeenCalled();
    expect(screen.queryByText("Saved")).toBeNull();

    fireEvent.change(description, { target: { value: "Updated about." } });
    expect(save).toBeEnabled();
    expect(screen.getByRole("status")).toHaveTextContent("Unsaved changes");
    fireEvent.click(save);
    expect(mutate).toHaveBeenCalledExactlyOnceWith({
      ...initialData,
      slug: "makers",
      description: "Updated about.",
    });
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(description).toHaveValue(initialData.description);
    expect(save).toBeDisabled();
  } finally {
    state.redesigned = false;
  }
});

it.each([
  {
    discovery: { status: "started" as const, creatorEstablishedAt: null },
    text: "Show this community in Discover",
  },
  {
    discovery: {
      status: "needs_first_activity" as const,
      creatorEstablishedAt: null,
    },
    text: "Show this community in Discover, once it has a first post or a second member",
  },
  {
    discovery: {
      status: "needs_established_member" as const,
      creatorEstablishedAt: new Date("2027-01-01T10:00:00Z"),
    },
    text: "Show this community in Discover, once someone who has been here for a week joins, or from January 1, 2027 once it has a first post or a second member",
  },
])(
  "says what the listing switch does while $discovery.status",
  ({ discovery, text }) => {
    render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <ConfirmProvider>
          <SettingsForm
            slug="makers"
            initialData={initialData}
            discovery={discovery}
          />
        </ConfirmProvider>
      </NextIntlClientProvider>,
    );
    expect(screen.getByText(text)).toBeInTheDocument();
  },
);
