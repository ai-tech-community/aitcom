import { fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { renderWithIntl } from "@/components/magazines/test-intl";
import { RulesSettings } from "./rules-settings";

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(async () => true),
  mutate: vi.fn(),
  reset: vi.fn(),
  redesigned: true,
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => mocks.redesigned,
}));
vi.mock("@/components/confirm-dialog", () => ({
  useConfirm: () => mocks.confirm,
}));
vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({ forum: {} }),
    forum: {
      getRules: {
        useQuery: () => ({
          data: {
            rules: {
              version: 1,
              effectiveDate: new Date(2026, 1, 15),
              sections: [
                {
                  title: "Original",
                  slug: "original",
                  // Stored Lexical, as Payload returns it; the form edits
                  // the text the server derives from it.
                  content: {
                    root: { type: "root", children: [{ type: "paragraph" }] },
                  },
                  contentText: "Original rule",
                },
              ],
            },
          },
        }),
      },
      upsertRules: {
        useMutation: () => ({ mutate: mocks.mutate, reset: mocks.reset }),
      },
    },
  },
}));

it("keeps republishing available and saves edits through the existing rules update", async () => {
  renderWithIntl(<RulesSettings slug="makers" />);
  fireEvent.click(screen.getByRole("button", { name: /^Publish/ }));
  await waitFor(() =>
    expect(mocks.mutate).toHaveBeenCalledWith({
      communitySlug: "makers",
      sections: [
        {
          title: "Original",
          slug: "original",
          content: "Original rule",
          icon: undefined,
        },
      ],
    }),
  );

  const title = screen.getByDisplayValue("Original");
  fireEvent.change(title, { target: { value: "Edited" } });
  expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
  expect(mocks.mutate).toHaveBeenCalledTimes(1);
  fireEvent.click(
    screen.getByRole("button", { name: "Publish new rules version" }),
  );
  await waitFor(() =>
    expect(mocks.mutate).toHaveBeenLastCalledWith({
      communitySlug: "makers",
      sections: [
        {
          title: "Edited",
          slug: "edited",
          content: "Original rule",
          icon: undefined,
        },
      ],
    }),
  );
  expect(mocks.confirm).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: "Discard" }));
  expect(title).toHaveValue("Original");
});

it("blocks publishing a section with no rule text", async () => {
  const { toast } = await import("sonner");
  const error = vi.spyOn(toast, "error");
  mocks.mutate.mockClear();
  renderWithIntl(<RulesSettings slug="makers" />);
  fireEvent.change(screen.getByDisplayValue("Original rule"), {
    target: { value: "  " },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Publish new rules version" }),
  );
  await waitFor(() =>
    expect(error).toHaveBeenCalledWith("Every section needs some rule text"),
  );
  expect(mocks.mutate).not.toHaveBeenCalled();
});

it("uses neutral styling for the redesigned remove-section confirmation", async () => {
  renderWithIntl(<RulesSettings slug="makers" />);
  fireEvent.click(screen.getByRole("button", { name: "Remove Section" }));
  await waitFor(() =>
    expect(screen.queryByDisplayValue("Original")).toBeNull(),
  );
  expect(mocks.confirm).toHaveBeenLastCalledWith(
    expect.objectContaining({
      destructive: true,
      contentClassName: "settings-confirm",
    }),
  );
});

it("keeps main's sections and action row as direct siblings with the flag off", () => {
  mocks.redesigned = false;
  try {
    const { container } = renderWithIntl(<RulesSettings slug="makers" />);
    const page = container.firstElementChild;
    expect(container.querySelector("fieldset")).toBeNull();
    expect(page?.children[1]).toHaveClass("space-y-4");
    expect(page?.children[1]).toContainElement(
      screen.getByDisplayValue("Original"),
    );
    expect(page?.children[2]).toHaveClass("flex items-center gap-2");
    expect(page?.children[2]).toContainElement(
      screen.getByRole("button", { name: "Publish Rules" }),
    );
  } finally {
    mocks.redesigned = true;
  }
});
