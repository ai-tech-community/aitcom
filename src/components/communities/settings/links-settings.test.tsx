import { fireEvent, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/confirm-dialog";
import { renderWithIntl } from "@/components/magazines/test-intl";
import { LinksSettings } from "./links-settings";

const mocks = vi.hoisted(() => ({ redesigned: false, save: vi.fn() }));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => mocks.redesigned,
}));
vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({ links: {} }),
    links: {
      list: {
        useQuery: () => ({ data: [{ label: "Handbook", url: "/handbook" }] }),
      },
      setAll: { useMutation: () => ({ mutate: mocks.save }) },
    },
  },
}));

it("uses main's spaced div around the editable link rows with the flag off", () => {
  const { container } = renderWithIntl(
    <ConfirmProvider>
      <LinksSettings slug="makers" />
    </ConfirmProvider>,
  );
  const group = container.firstElementChild?.children[1];
  expect(group?.tagName).toBe("DIV");
  expect(group).toHaveAttribute("class", "space-y-2");
  expect(group).toContainElement(screen.getByDisplayValue("Handbook"));
  expect(container.querySelector("fieldset")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(mocks.save).toHaveBeenCalledWith({
    communitySlug: "makers",
    links: [{ label: "Handbook", url: "/handbook", emoji: undefined }],
  });
});
