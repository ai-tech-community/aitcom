"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useConfirm } from "@/components/confirm-dialog";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { Badge } from "@/components/ui/badge";
import { SectionLabel } from "@/components/ui/section-label";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import { useSettingsExitWarning } from "./use-settings-exit-warning";
import { SortableSpace, SpaceOrder } from "./space-order";
import { SettingsSaveBar, useSettingsSaveFeedback } from "./settings-save-bar";
import { SettingsLoading } from "./settings-loading";
import { toast } from "sonner";
import { api } from "@/trpc/react";
import { Spinner } from "@/components/ui/spinner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ErrorState } from "@/components/ui/error-state";
import { useCommunitySpaceLabel } from "@/components/communities/use-community-space-label";

export function ComposeSpaces({ slug }: { slug: string }) {
  const copy = useTranslations("redesign.adminSettings.spaces");
  const sidebar = useTranslations("communities.settings.sidebar");
  const redesigned = isOpenCommunitiesEnabled();
  const confirm = useConfirm();
  const tRooms = useTranslations("communities.rooms");
  const spaceLabel = useCommunitySpaceLabel(redesigned);
  const t = useTranslations("communities.spaces");
  const utils = api.useUtils();

  const {
    data: spaces,
    isLoading,
    isError,
    refetch,
  } = api.spaces.listForAdmin.useQuery({ slug });

  const {
    data: rooms,
    isLoading: roomsLoading,
    isError: roomsError,
    refetch: roomsRefetch,
  } = api.spaces.listRooms.useQuery({ slug });

  const [order, setOrder] = useState<string[] | null>(null);
  const [visibility, setVisibility] = useState<Record<string, boolean>>({});
  const [savingSurfaces, setSavingSurfaces] = useState(false);
  const [restoringRoom, setRestoringRoom] = useState<string | null>(null);
  const [surfaceError, setSurfaceError] = useState(false);
  const feedback = useSettingsSaveFeedback();
  const persisted = spaces ?? [];
  const archivedRooms = persisted.filter(
    (space) => space.kind === "room" && !space.enabled,
  );
  const byId = new Map(persisted.map((space) => [space.id, space]));
  const ordered = order
    ? [...new Set([...order, ...byId.keys()])].flatMap((id) => {
        const space = byId.get(id);
        return space ? [space] : [];
      })
    : persisted;
  const orderDirty =
    !!order && ordered.some(({ id }, index) => id !== persisted[index]?.id);
  const visibilityEdits = persisted.filter(
    ({ id, enabled }) =>
      visibility[id] !== undefined && visibility[id] !== enabled,
  );
  const surfacesDirty = orderDirty || visibilityEdits.length > 0;

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  // Create room form state
  const [roomName, setRoomName] = useState("");
  const [roomPurpose, setRoomPurpose] = useState("");
  const [roomPublic, setRoomPublic] = useState(true);

  // Edit room state
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [draftRoomName, setDraftRoomName] = useState("");
  const [draftRoomPurpose, setDraftRoomPurpose] = useState("");
  const [draftRoomPublic, setDraftRoomPublic] = useState(true);

  useSettingsExitWarning(
    surfacesDirty ||
      editingId !== null ||
      editingRoomId !== null ||
      roomName.length > 0 ||
      roomPurpose.length > 0 ||
      !roomPublic,
  );

  const invalidate = async () => {
    await Promise.all([
      utils.spaces.listForAdmin.invalidate({ slug }),
      utils.spaces.list.invalidate({ slug }),
      redesigned && utils.spaces.listRooms.invalidate({ slug }),
    ]);
  };

  const invalidateRooms = async () => {
    await Promise.all([
      utils.spaces.listRooms.invalidate({ slug }),
      utils.spaces.listForAdmin.invalidate({ slug }),
      redesigned && utils.spaces.list.invalidate({ slug }),
    ]);
  };

  const saved = () => {
    if (redesigned) toast.success(copy("saved"));
  };
  const failed = (error: { message: string }) => {
    toast.error(redesigned ? copy("error") : error.message);
  };

  const updateSurfaceOptions = {
    onSuccess: redesigned ? undefined : invalidate,
    onError: redesigned ? undefined : failed,
  };
  const setEnabled = api.spaces.setEnabled.useMutation(updateSurfaceOptions);
  const reorder = api.spaces.reorder.useMutation(updateSurfaceOptions);
  const rename = api.spaces.rename.useMutation({
    onSuccess: async () => {
      setEditingId(null);
      await invalidate();
      saved();
    },
    onError: failed,
  });

  const createRoom = api.spaces.createRoom.useMutation({
    onSuccess: async () => {
      setRoomName("");
      setRoomPurpose("");
      setRoomPublic(true);
      await invalidateRooms();
      saved();
    },
    onError: failed,
  });

  const updateRoom = api.spaces.updateRoom.useMutation({
    onSuccess: async () => {
      setEditingRoomId(null);
      await invalidateRooms();
      saved();
    },
    onError: failed,
  });

  const archiveRoom = api.spaces.archiveRoom.useMutation({
    onSuccess: async () => {
      await invalidateRooms();
      if (redesigned) toast.success(copy("archivedMessage"));
    },
    onError: failed,
  });

  if (redesigned && isLoading) return <SettingsLoading />;
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Spinner className="size-6" />
      </div>
    );
  }

  if (isError) return <ErrorState onRetry={refetch} />;

  const reorderSpaces = (orderedIds: string[]) => {
    if (savingSurfaces || reorder.isPending) return;
    if (redesigned) {
      setOrder(
        orderedIds.some((id, index) => id !== persisted[index]?.id)
          ? orderedIds
          : null,
      );
    } else {
      reorder.mutate({ slug, orderedIds });
    }
  };

  function discardSurfaces() {
    setOrder(null);
    setVisibility({});
    setSurfaceError(false);
  }

  async function restoreRoom(spaceId: string) {
    if (restoringRoom || savingSurfaces) return;
    setRestoringRoom(spaceId);
    try {
      await setEnabled.mutateAsync({ slug, spaceId, enabled: true });
      await invalidate();
      setVisibility(({ [spaceId]: _, ...remaining }) => remaining);
      toast.success(copy("restoredMessage"));
    } catch {
      toast.error(copy("error"));
    } finally {
      setRestoringRoom(null);
    }
  }

  async function saveSurfaces() {
    if (!surfacesDirty || savingSurfaces || restoringRoom) return;
    setSavingSurfaces(true);
    setSurfaceError(false);
    // Keep unapplied edits available after a partial failure. The existing
    // procedures commit each operation independently.
    let savedOrder = false;
    const savedVisibility = new Set<string>();
    try {
      if (orderDirty) {
        await reorder.mutateAsync({
          slug,
          orderedIds: ordered.map(({ id }) => id),
        });
        savedOrder = true;
      }
      for (const { id } of visibilityEdits) {
        await setEnabled.mutateAsync({
          slug,
          spaceId: id,
          enabled: visibility[id]!,
        });
        savedVisibility.add(id);
      }
      feedback.markSaved();
    } catch {
      setSurfaceError(true);
    } finally {
      if (savedOrder || savedVisibility.size) {
        await invalidate();
        if (savedOrder) setOrder(null);
        setVisibility((current) =>
          Object.fromEntries(
            Object.entries(current).filter(([id]) => !savedVisibility.has(id)),
          ),
        );
      }
      setSavingSurfaces(false);
    }
  }

  const move = (index: number, dir: -1 | 1) => {
    const next = [...ordered];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target]!, next[index]!];
    reorderSpaces(next.map((s) => s.id));
  };

  const createRoomForm = (
    <div
      className={
        redesigned
          ? "border-border space-y-3 border-y py-4"
          : "rounded-lg border p-4"
      }
    >
      {redesigned && (
        <h3 className="text-sm font-semibold">{copy("createTitle")}</h3>
      )}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="room-name" className="text-sm font-medium">
            {tRooms("name")}
          </label>
          <Input
            id="room-name"
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            maxLength={60}
            placeholder={tRooms("untitled")}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="room-purpose" className="text-sm font-medium">
            {tRooms("purpose")}
          </label>
          <Input
            id="room-purpose"
            value={roomPurpose}
            onChange={(e) => setRoomPurpose(e.target.value)}
            maxLength={500}
          />
        </div>

        <div className="flex items-center gap-3">
          <Switch
            id="room-visibility"
            checked={roomPublic}
            onCheckedChange={setRoomPublic}
            aria-label={tRooms("visibility")}
          />
          <label
            htmlFor="room-visibility"
            className="cursor-pointer text-sm font-medium select-none"
          >
            {roomPublic ? tRooms("public") : tRooms("private")}
          </label>
        </div>

        <Button
          onClick={() =>
            createRoom.mutate({
              slug,
              name: roomName.trim(),
              purpose: roomPurpose.trim() || undefined,
              visibility: roomPublic ? "public" : "private",
            })
          }
          disabled={createRoom.isPending || !roomName.trim()}
        >
          {tRooms("create")}
        </Button>
      </div>
    </div>
  );

  const askArchive = (name: string, staged = false) =>
    confirm({
      title: copy("archiveTitle", { name }),
      description: copy(
        staged ? "archiveDraftDescription" : "archiveDescription",
      ),
      confirmLabel: tRooms("archive"),
      destructive: true,
      contentClassName: "settings-confirm",
    });

  const spaceRows = ordered.map((space, index) => {
    const label = spaceLabel(space);
    const enabled = visibility[space.id] ?? space.enabled;
    const statusId = `space-status-${space.id}`;
    const archived = !enabled && space.kind === "room";
    const controls = (
      <>
        <div
          className={
            redesigned ? "flex shrink-0 gap-0.5" : "flex flex-col gap-0.5"
          }
        >
          <button
            type="button"
            aria-label={
              redesigned ? copy("moveUp", { name: label }) : t("moveUp")
            }
            disabled={index === 0 || reorder.isPending || savingSurfaces}
            onClick={() => move(index, -1)}
            className={cn(
              "text-muted-foreground hover:text-foreground disabled:opacity-30",
              redesigned &&
                "focus-visible:outline-ring grid size-11 place-items-center rounded-md focus-visible:outline-2 lg:size-8",
            )}
          >
            {redesigned ? <ChevronUp className="size-4" aria-hidden /> : "▲"}
          </button>
          <button
            type="button"
            aria-label={
              redesigned ? copy("moveDown", { name: label }) : t("moveDown")
            }
            disabled={
              index === ordered.length - 1 ||
              reorder.isPending ||
              savingSurfaces
            }
            onClick={() => move(index, 1)}
            className={cn(
              "text-muted-foreground hover:text-foreground disabled:opacity-30",
              redesigned &&
                "focus-visible:outline-ring grid size-11 place-items-center rounded-md focus-visible:outline-2 lg:size-8",
            )}
          >
            {redesigned ? <ChevronDown className="size-4" aria-hidden /> : "▼"}
          </button>
        </div>

        <div className="min-w-0 flex-1">
          {editingId === space.id ? (
            <div
              className={cn(
                "flex items-center gap-2",
                redesigned && "flex-wrap",
              )}
            >
              <Input
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder={label}
                maxLength={60}
                className="h-8"
                aria-label={t("rename")}
              />
              <Button
                size="sm"
                onClick={() =>
                  rename.mutate({
                    slug,
                    spaceId: space.id,
                    name: draftName,
                  })
                }
                disabled={rename.isPending}
              >
                {t("save")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setEditingId(null)}
              >
                {t("cancel")}
              </Button>
            </div>
          ) : (
            <button
              type="button"
              dir={redesigned ? "auto" : undefined}
              aria-label={
                redesigned ? copy("rename", { name: label }) : undefined
              }
              className={cn(
                "text-sm font-medium hover:underline",
                redesigned &&
                  "focus-visible:outline-ring min-h-11 text-start wrap-anywhere focus-visible:outline-2 lg:min-h-8",
              )}
              onClick={() => {
                setEditingId(space.id);
                setDraftName(space.name ?? "");
              }}
            >
              {label}
            </button>
          )}
        </div>

        <div
          className={
            redesigned ? "flex shrink-0 items-center gap-2" : "contents"
          }
        >
          {redesigned && (
            <span className="text-muted-foreground max-w-32 text-end text-xs lg:max-w-none">
              <span id={statusId}>{copy(enabled ? "shown" : "hidden")}</span>
              {archived && (
                <span id={`${statusId}-archived`} className="block">
                  {copy(space.enabled ? "willArchive" : "archived")}
                </span>
              )}
            </span>
          )}
          <Switch
            aria-describedby={
              redesigned
                ? archived
                  ? `${statusId} ${statusId}-archived`
                  : statusId
                : undefined
            }
            checked={enabled}
            onCheckedChange={async (checked) => {
              if (
                redesigned &&
                !checked &&
                space.enabled &&
                space.kind === "room" &&
                !(await askArchive(label, true))
              )
                return;
              if (redesigned) {
                setVisibility((current) => {
                  const next = { ...current };
                  if (checked === space.enabled) delete next[space.id];
                  else next[space.id] = checked;
                  return next;
                });
              } else {
                setEnabled.mutate({
                  slug,
                  spaceId: space.id,
                  enabled: checked,
                });
              }
            }}
            disabled={
              redesigned &&
              (savingSurfaces || archiveRoom.isPending || !!restoringRoom)
            }
            aria-label={
              redesigned ? copy("toggle", { name: label }) : t("enabledToggle")
            }
          />
        </div>
      </>
    );

    return redesigned ? (
      <SortableSpace
        key={space.id}
        id={space.id}
        disabled={reorder.isPending || savingSurfaces}
      >
        {controls}
      </SortableSpace>
    ) : (
      <li key={space.id} className="flex items-center gap-3 px-4 py-3">
        {controls}
      </li>
    );
  });

  return (
    <div className={redesigned ? "space-y-8" : "space-y-10"}>
      {/* ── Surfaces section ── */}
      <div className="space-y-6">
        <div>
          <h2 className="font-community-heading text-lg font-semibold tracking-tight">
            {redesigned ? sidebar("spaces") : t("title")}
          </h2>
          <p className="text-muted-foreground text-sm">
            {redesigned ? copy("surfacesHint") : t("description")}
          </p>
        </div>

        <div>
          {redesigned ? (
            <>
              <SectionLabel id="spaces-order" tabIndex={-1}>
                {copy("surfaces")}
              </SectionLabel>
              <SpaceOrder
                ids={ordered.map((space) => space.id)}
                onReorder={reorderSpaces}
              >
                {spaceRows}
              </SpaceOrder>
              <SettingsSaveBar
                dirty={surfacesDirty}
                pending={savingSurfaces}
                saved={feedback.saved}
                error={surfaceError}
                disabled={archiveRoom.isPending || !!restoringRoom}
                onSave={() => void saveSurfaces()}
                onDiscard={discardSurfaces}
              />
            </>
          ) : (
            <ul className="divide-y rounded-lg border">{spaceRows}</ul>
          )}
        </div>
      </div>

      {/* ── Rooms section ── */}
      <div className="space-y-6">
        <div>
          {redesigned ? (
            <SectionLabel id="rooms-settings">{copy("rooms")}</SectionLabel>
          ) : (
            <h2 className="font-community-heading text-lg font-semibold tracking-tight">
              {tRooms("title")}
            </h2>
          )}
        </div>

        {!redesigned && createRoomForm}
        {/* Rooms list */}
        {roomsLoading ? (
          redesigned ? (
            <SettingsLoading />
          ) : (
            <div className="flex items-center justify-center py-8">
              <Spinner className="size-5" />
            </div>
          )
        ) : roomsError ? (
          <ErrorState onRetry={roomsRefetch} />
        ) : redesigned && !rooms?.length ? (
          <EmptyState
            title={copy("emptyRooms")}
            description={copy("emptyRoomsHint")}
            className="items-start px-0 py-1 text-start"
          />
        ) : (
          <ul
            className={
              redesigned
                ? "divide-border divide-y border-b"
                : "divide-y rounded-lg border"
            }
          >
            {(rooms ?? []).map((room, index) => (
              <li key={room.id} className={redesigned ? "py-3" : "px-4 py-3"}>
                {editingRoomId === room.id ? (
                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <label
                        htmlFor={`edit-room-name-${room.id}`}
                        className="text-sm font-medium"
                      >
                        {tRooms("name")}
                      </label>
                      <Input
                        id={`edit-room-name-${room.id}`}
                        value={draftRoomName}
                        onChange={(e) => setDraftRoomName(e.target.value)}
                        maxLength={60}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label
                        htmlFor={`edit-room-purpose-${room.id}`}
                        className="text-sm font-medium"
                      >
                        {tRooms("purpose")}
                      </label>
                      <Input
                        id={`edit-room-purpose-${room.id}`}
                        value={draftRoomPurpose}
                        onChange={(e) => setDraftRoomPurpose(e.target.value)}
                        maxLength={500}
                      />
                    </div>
                    <div
                      className={cn(
                        "flex items-center gap-3",
                        redesigned && "flex-wrap",
                      )}
                    >
                      <Switch
                        id={`edit-room-visibility-${room.id}`}
                        checked={draftRoomPublic}
                        onCheckedChange={setDraftRoomPublic}
                        aria-label={tRooms("visibility")}
                      />
                      <label
                        htmlFor={`edit-room-visibility-${room.id}`}
                        className="cursor-pointer text-sm font-medium select-none"
                      >
                        {draftRoomPublic ? tRooms("public") : tRooms("private")}
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() =>
                          updateRoom.mutate({
                            slug,
                            spaceId: room.id,
                            name: draftRoomName.trim(),
                            purpose: draftRoomPurpose.trim() || undefined,
                            visibility: draftRoomPublic ? "public" : "private",
                          })
                        }
                        disabled={updateRoom.isPending || !draftRoomName.trim()}
                      >
                        {t("save")}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingRoomId(null)}
                      >
                        {t("cancel")}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div
                    className={cn(
                      "flex items-center gap-3",
                      redesigned && "flex-wrap",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        dir={redesigned ? "auto" : undefined}
                        className="text-sm font-medium"
                      >
                        {room.name ?? tRooms("untitled")}
                      </p>
                      {room.purpose && (
                        <p
                          dir={redesigned ? "auto" : undefined}
                          className="text-muted-foreground text-xs"
                        >
                          {room.purpose}
                        </p>
                      )}
                      {redesigned ? (
                        <Badge variant="outline">
                          {room.visibility === "private"
                            ? tRooms("private")
                            : tRooms("public")}
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground font-mono text-xs">
                          /{" "}
                          {room.visibility === "private"
                            ? tRooms("private").toLowerCase()
                            : tRooms("public").toLowerCase()}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`${tRooms("edit")} ${room.name ?? ""}`}
                        onClick={() => {
                          setEditingRoomId(room.id);
                          setDraftRoomName(room.name ?? "");
                          setDraftRoomPurpose(room.purpose ?? "");
                          setDraftRoomPublic(room.visibility === "public");
                        }}
                      >
                        {tRooms("edit")}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className={
                          redesigned
                            ? "text-destructive hover:bg-secondary/50 hover:text-destructive dark:hover:bg-secondary/50"
                            : undefined
                        }
                        aria-label={`${tRooms("archive")} ${room.name ?? ""}`}
                        id={
                          redesigned && index === 0
                            ? "archive-first-room"
                            : undefined
                        }
                        onClick={async () => {
                          if (
                            redesigned &&
                            !(await askArchive(room.name ?? tRooms("untitled")))
                          )
                            return;
                          archiveRoom.mutate({ slug, spaceId: room.id });
                        }}
                        disabled={
                          archiveRoom.isPending ||
                          savingSurfaces ||
                          !!restoringRoom
                        }
                      >
                        {tRooms("archive")}
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {redesigned && (
          <div className="space-y-2">
            <SectionLabel id="archived-rooms">
              {copy("archivedRooms")}
            </SectionLabel>
            {archivedRooms.length > 0 ? (
              <ul
                aria-labelledby="archived-rooms"
                className="divide-border divide-y border-b"
              >
                {archivedRooms.map((room, index) => {
                  const name = spaceLabel(room);
                  return (
                    <li
                      key={room.id}
                      className="flex items-center justify-between gap-3 py-2"
                    >
                      <span
                        dir="auto"
                        className="min-w-0 text-sm font-medium wrap-anywhere"
                      >
                        {name}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        id={index === 0 ? "restore-first-room" : undefined}
                        aria-label={copy("restoreRoom", { name })}
                        disabled={
                          !!restoringRoom ||
                          savingSurfaces ||
                          archiveRoom.isPending
                        }
                        onClick={() => void restoreRoom(room.id)}
                      >
                        {copy(
                          restoringRoom === room.id ? "restoring" : "restore",
                        )}
                      </Button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-muted-foreground text-sm">
                {copy("noArchivedRooms")}
              </p>
            )}
          </div>
        )}
        {redesigned && createRoomForm}
      </div>
    </div>
  );
}
