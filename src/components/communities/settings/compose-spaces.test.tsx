import type * as DndKit from "@dnd-kit/core";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { renderWithIntl } from "@/components/magazines/test-intl";

const mocks = vi.hoisted(() => ({
  archiveRoom: vi.fn(),
  setEnabled: vi.fn(),
  reorder: vi.fn(),
  registerDragEnd:
    vi.fn<(callback: (event: DndKit.DragEndEvent) => void) => void>(),
  confirm: vi.fn(),
  invalidate: vi.fn(),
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
    useUtils: () => ({
      spaces: {
        list: { invalidate: mocks.invalidate },
        listForAdmin: { invalidate: mocks.invalidate },
        listRooms: { invalidate: mocks.invalidate },
      },
    }),
    spaces: {
      listForAdmin: {
        useQuery: () => ({
          data: [
            {
              id: "surface",
              name: "Hidden topic",
              kind: "builtin",
              builtinSurface: "forum",
              enabled: false,
            },
            { id: "room", name: "Break room", kind: "room", enabled: true },
            { id: "old-room", name: "Old room", kind: "room", enabled: false },
            {
              id: "course",
              name: "Course",
              kind: "builtin",
              builtinSurface: "classroom",
              enabled: true,
            },
          ],
        }),
      },
      listRooms: {
        useQuery: () => ({
          data: [{ id: "room", name: "Break room", visibility: "private" }],
        }),
      },
      setEnabled: {
        useMutation: () => ({
          mutate: mocks.setEnabled,
          mutateAsync: mocks.setEnabled,
        }),
      },
      reorder: {
        useMutation: () => ({
          mutate: mocks.reorder,
          mutateAsync: mocks.reorder,
        }),
      },
      archiveRoom: { useMutation: () => ({ mutate: mocks.archiveRoom }) },
      rename: { useMutation: () => ({ mutate: vi.fn() }) },
      createRoom: { useMutation: () => ({ mutate: vi.fn() }) },
      updateRoom: { useMutation: () => ({ mutate: vi.fn() }) },
    },
  },
}));

vi.mock("@dnd-kit/core", async (importOriginal) => {
  const actual = await importOriginal<typeof DndKit>();
  return {
    ...actual,
    DndContext: (props: React.ComponentProps<typeof actual.DndContext>) => {
      mocks.registerDragEnd((event) => props.onDragEnd?.(event));
      return <actual.DndContext {...props} />;
    },
  };
});

import { ComposeSpaces } from "./compose-spaces";

describe("Space settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.redesigned = true;
  });

  it("keeps disabled records in order and can restore them through the existing visibility mutation", async () => {
    renderWithIntl(<ComposeSpaces slug="makers" />);
    const oldRoom = screen.getByRole("switch", {
      name: "Show or hide Old room",
    });
    expect(oldRoom).toHaveAccessibleDescription("Hidden Archived");
    expect(
      screen.getByRole("switch", { name: "Show or hide Courses" }),
    ).toHaveAccessibleDescription("Shown");
    fireEvent.click(screen.getByRole("button", { name: "Move Old room up" }));
    fireEvent.click(oldRoom);
    expect(oldRoom).toHaveAccessibleDescription("Shown");
    expect(mocks.reorder).not.toHaveBeenCalled();
    expect(mocks.setEnabled).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(mocks.reorder).toHaveBeenCalledExactlyOnceWith({
        slug: "makers",
        orderedIds: ["surface", "old-room", "room", "course"],
      });
      expect(mocks.setEnabled).toHaveBeenCalledExactlyOnceWith({
        slug: "makers",
        spaceId: "old-room",
        enabled: true,
      });
    });
  });

  it("stages drag reordering and discards it without calling the mutation", () => {
    renderWithIntl(<ComposeSpaces slug="makers" />);
    const onDragEnd = mocks.registerDragEnd.mock.lastCall?.[0];
    expect(onDragEnd).toEqual(expect.any(Function));
    act(() => {
      onDragEnd?.({
        active: { id: "old-room" },
        over: { id: "surface" },
      } as DndKit.DragEndEvent);
    });
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Move Old room up" }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(
      screen.getByRole("button", { name: "Move Old room up" }),
    ).toBeEnabled();
    expect(mocks.reorder).not.toHaveBeenCalled();
  });

  it("pauses archiving for confirmation and only calls the original mutation on acceptance", async () => {
    mocks.confirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    renderWithIntl(<ComposeSpaces slug="makers" />);
    const archive = screen.getByRole("button", { name: "Archive Break room" });
    expect(archive).toHaveClass("text-destructive");
    fireEvent.click(archive);
    await waitFor(() => expect(mocks.confirm).toHaveBeenCalledTimes(1));
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.objectContaining({
        description: expect.stringContaining(
          "Use Restore under Archived rooms",
        ),
      }),
    );
    expect(mocks.archiveRoom).not.toHaveBeenCalled();
    fireEvent.click(archive);
    await waitFor(() =>
      expect(mocks.archiveRoom).toHaveBeenCalledWith({
        slug: "makers",
        spaceId: "room",
      }),
    );
  });

  it("labels a staged archive without moving it into the saved archive", async () => {
    mocks.confirm.mockResolvedValueOnce(true);
    renderWithIntl(<ComposeSpaces slug="makers" />);
    const toggle = screen.getByRole("switch", {
      name: "Show or hide Break room",
    });
    fireEvent.click(toggle);
    await waitFor(() =>
      expect(toggle).toHaveAccessibleDescription(
        "Hidden Will be archived when you save",
      ),
    );
    expect(
      screen.queryByRole("button", { name: "Restore Break room" }),
    ).toBeNull();
    expect(mocks.setEnabled).not.toHaveBeenCalled();
  });

  it("restores archived rooms using the existing visibility mutation", async () => {
    renderWithIntl(<ComposeSpaces slug="makers" />);
    expect(
      screen.queryByRole("button", { name: "Restore Hidden topic" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Restore Old room" }));
    await waitFor(() => {
      expect(mocks.setEnabled).toHaveBeenCalledExactlyOnceWith({
        slug: "makers",
        spaceId: "old-room",
        enabled: true,
      });
      expect(mocks.invalidate).toHaveBeenCalledTimes(3);
    });
  });

  it("retains the legacy archive control when the flag is off", () => {
    mocks.redesigned = false;
    renderWithIntl(<ComposeSpaces slug="makers" />);
    fireEvent.click(screen.getByRole("button", { name: "Archive Break room" }));
    expect(mocks.confirm).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("heading", { name: "Archived rooms" }),
    ).toBeNull();
    expect(mocks.archiveRoom).toHaveBeenCalledWith({
      slug: "makers",
      spaceId: "room",
    });
  });
});
