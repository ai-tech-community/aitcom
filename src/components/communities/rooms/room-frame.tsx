"use client";

import {
  useId,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  ArrowUpRight,
  Link2,
  Lock,
  PanelsTopLeft,
  Settings,
  Users,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { getPathname, Link } from "@/i18n/navigation";
import { ConversationView } from "@/components/messages/conversation-view";
import { useInboxStream } from "@/components/inbox/use-inbox-stream";
import { ChatAvatar } from "@/components/messages/chat-avatar";
import { Button } from "@/components/ui/button";
import { SectionLabel } from "@/components/ui/section-label";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { api, type RouterOutputs } from "@/trpc/react";
import { useSpaceWindows } from "@/components/communities/explore/space-window-provider";
import { windowKey } from "@/components/communities/explore/space-window-reducer";
import { RoomMembersPanel } from "./room-members-panel";
import { SpaceAvatar } from "./space-avatar";

type Room = RouterOutputs["spaces"]["getRoom"];

const detailsToggle =
  "border border-transparent aria-expanded:border-border aria-expanded:bg-secondary aria-expanded:text-foreground";

/** Whether the room details stay docked on wide screens, across visits. */
const DOCKED_KEY = "aitcom:room-details-docked";

/** The stored docked choice; null when none is stored or storage is blocked. */
function readDocked(): boolean | null {
  try {
    const stored = window.localStorage.getItem(DOCKED_KEY);
    return stored === null ? null : stored === "true";
  } catch {
    return null;
  }
}

function saveDocked(docked: boolean) {
  try {
    window.localStorage.setItem(DOCKED_KEY, String(docked));
  } catch {
    // Blocked storage (private browsing): the choice lasts for this visit.
  }
}

/** Another tab changing the choice updates this one. */
function subscribeDocked(onChange: () => void) {
  const listener = (event: StorageEvent) => {
    if (event.key === DOCKED_KEY) onChange();
  };
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}

/** A heading level below the room's title: 2 under a page's h1, 3 under a window's or sheet's h2. */
type Level = 2 | 3;
const headingTag = (level: Level) => (level === 2 ? "h2" : "h3");

/** The room's purpose when it has words, else null. */
function purposeOf(room: Room): string | null {
  return room.purpose?.trim() ? room.purpose : null;
}

/** Faces shown in the header's member button before the count. */
const PILE_SIZE = 3;

export const roomFrameHeight =
  "h-[calc(100dvh-var(--shell-top-offset)-var(--shell-header-border)-var(--shell-bottom-offset)-2rem)] min-h-80 lg:h-[calc(100dvh-var(--shell-top-offset)-var(--shell-header-border)-3rem)]";

/** Members with a name to show, in the order the room previews them. */
function namedMembers(room: Room) {
  return room.memberAvatars.filter((member) => member.displayName);
}

/** Copies the room's own page address, for sharing it with others. */
function useCopyRoomLink(slug: string, spaceSlug: string) {
  const t = useTranslations("redesign.chat");
  const locale = useLocale();
  return async () => {
    const path = getPathname({
      href: `/communities/${slug}/spaces/${spaceSlug}`,
      locale,
    });
    try {
      await navigator.clipboard.writeText(window.location.origin + path);
      toast.success(t("roomLinkCopied"));
    } catch {
      toast.error(t("roomLinkCopyError"));
    }
  };
}

function CopyRoomLinkButton({
  slug,
  spaceSlug,
  className,
}: {
  slug: string;
  spaceSlug: string;
  className?: string;
}) {
  const t = useTranslations("redesign.chat");
  const copy = useCopyRoomLink(slug, spaceSlug);
  return (
    <Button
      type="button"
      variant="outline"
      className={cn("min-h-11 shadow-none", className)}
      onClick={() => void copy()}
    >
      <Link2 aria-hidden />
      {t("copyRoomLink")}
    </Button>
  );
}

/**
 * The header's member button: a few faces and the count. It opens the room
 * details, where the members are listed, so the count is never a dead end.
 */
const MemberPile = ({
  room,
  ...props
}: { room: Room } & ComponentProps<typeof Button>) => {
  const t = useTranslations("redesign.chat");
  const faces = namedMembers(room).slice(0, PILE_SIZE);
  const label = t("roomDetailsFor", { count: room.memberCount });
  return (
    <Button
      type="button"
      variant="ghost"
      aria-label={label}
      title={label}
      {...props}
      className={cn(detailsToggle, "min-h-11 gap-2 px-2", props.className)}
    >
      {faces.length > 0 ? (
        <span aria-hidden className="flex -space-x-2">
          {faces.map((member) => (
            <ChatAvatar
              key={member.userId}
              name={member.displayName}
              image={member.avatarUrl}
              className="ring-background size-7 text-[0.625rem] ring-2"
            />
          ))}
        </span>
      ) : (
        <Users aria-hidden />
      )}
      <span aria-hidden className="font-mono text-xs tabular-nums">
        {room.memberCount}
      </span>
    </Button>
  );
};

function RoomDetails({
  room,
  slug,
  spaceSlug,
  inWindow,
  headingLevel,
}: {
  room: Room;
  slug: string;
  spaceSlug: string;
  inWindow: boolean;
  headingLevel: Level;
}) {
  const t = useTranslations("redesign.chat");
  const rooms = useTranslations("communities.rooms");
  const purpose = purposeOf(room);
  const { closeSpace, openSpace } = useSpaceWindows();
  const utils = api.useUtils();
  const windowRef = { communitySlug: slug, spaceSlug };
  const shownMembers = namedMembers(room);
  const isPrivate = room.visibility === "private";

  return (
    <div className="flex flex-col gap-7">
      <section>
        <SectionLabel as={headingTag(headingLevel)} bordered={false}>
          {t("aboutRoom")}
        </SectionLabel>
        {purpose ? (
          <p dir="auto" className="mt-2 text-sm leading-relaxed wrap-anywhere">
            {purpose}
          </p>
        ) : null}
        <p className="text-muted-foreground mt-2 flex items-center gap-1.5 text-xs">
          {isPrivate ? <Lock aria-hidden className="size-3" /> : null}
          {rooms(isPrivate ? "private" : "public")}
        </p>
      </section>
      <section>
        <SectionLabel
          as={headingTag(headingLevel)}
          bordered={false}
          marker={false}
          className="flex items-baseline justify-between gap-2"
        >
          <span>
            <span aria-hidden="true">/ </span>
            {t("roomMembers")}
          </span>
          <span className="tabular-nums">
            <span className="sr-only">: </span>
            {room.memberCount}
          </span>
        </SectionLabel>
        {shownMembers.length > 0 ? (
          <ul className="mt-3 space-y-2.5">
            {shownMembers.map((member) => (
              <li key={member.userId} className="flex items-center gap-2.5">
                <ChatAvatar
                  name={member.displayName}
                  image={member.avatarUrl}
                />
                <span dir="auto" className="min-w-0 text-sm wrap-anywhere">
                  {member.displayName}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {room.memberCount > shownMembers.length ? (
          <p className="text-muted-foreground mt-2.5 text-xs">
            {t("moreRoomMembers", {
              count: room.memberCount - shownMembers.length,
            })}
          </p>
        ) : null}
      </section>
      <div className="flex flex-col items-stretch gap-2 border-t pt-5">
        <CopyRoomLinkButton slug={slug} spaceSlug={spaceSlug} />
        {room.viewerIsAdmin ? (
          <RoomMembersPanel
            slug={slug}
            spaceId={room.id}
            spaceSlug={spaceSlug}
            viewerIsAdmin={room.viewerIsAdmin}
            redesigned
          />
        ) : null}
        {inWindow ? (
          <Button asChild variant="ghost" className="min-h-11 justify-start">
            <Link
              href={`/communities/${slug}/spaces/${spaceSlug}`}
              onClick={() => closeSpace(windowKey(windowRef))}
            >
              <ArrowUpRight aria-hidden />
              {t("openRoom")}
            </Link>
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            className="text-muted-foreground hidden min-h-11 justify-start md:inline-flex"
            onClick={() => {
              const community = utils.communities.getBySlug.getData({ slug });
              openSpace({
                ...windowRef,
                spaceName: room.name,
                communityName: community?.name ?? slug,
              });
            }}
          >
            <PanelsTopLeft aria-hidden />
            {t("openInWindow")}
          </Button>
        )}
        {room.viewerIsAdmin ? (
          <Button
            asChild
            variant="ghost"
            className="text-muted-foreground min-h-11 justify-start"
          >
            <Link href={`/communities/${slug}/settings/spaces`}>
              <Settings aria-hidden />
              {t("roomSettings")}
            </Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * What an empty room shows: the room introducing itself, the way a place
 * greets someone walking in, with a way to bring others along. It sits at
 * the bottom, just above the composer, where the first message will go.
 */
function RoomWelcome({
  room,
  name,
  slug,
  spaceSlug,
  headingLevel,
}: {
  room: Room;
  name: string;
  slug: string;
  spaceSlug: string;
  headingLevel: Level;
}) {
  const t = useTranslations("redesign.chat");
  const Heading = headingTag(headingLevel);
  const purpose = purposeOf(room);
  return (
    <div data-chat-room-welcome="" className="mt-auto max-w-[60ch] pt-10 pb-2">
      <SpaceAvatar name={name} className="size-12 text-sm" />
      <Heading
        dir="auto"
        className="mt-4 text-xl font-semibold tracking-tight wrap-anywhere"
      >
        {t("roomWelcome", { name })}
      </Heading>
      {purpose ? (
        <p dir="auto" className="mt-1.5 text-sm leading-relaxed wrap-anywhere">
          {purpose}
        </p>
      ) : null}
      <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
        {t("roomWelcomeHint")}
      </p>
      <CopyRoomLinkButton slug={slug} spaceSlug={spaceSlug} className="mt-4" />
    </div>
  );
}

export function RoomFrame({
  room,
  slug,
  spaceSlug,
  conversationId,
  inWindow,
}: {
  room: Room;
  slug: string;
  spaceSlug: string;
  conversationId: string;
  inWindow: boolean;
}) {
  const t = useTranslations("redesign.chat");
  const rooms = useTranslations("communities.rooms");
  const detailsId = useId();
  // The stored choice is read before paint (none on the server), so an
  // undocked panel never flashes open; this visit's toggle wins over it.
  const stored = useSyncExternalStore(subscribeDocked, readDocked, () => null);
  const [chosen, setChosen] = useState<boolean | null>(null);
  const docked = chosen ?? stored ?? true;
  const [sheetOpen, setSheetOpen] = useState(false);
  useInboxStream();

  const toggleDocked = () => {
    saveDocked(!docked);
    setChosen(!docked);
  };

  const name = room.name ?? rooms("untitled");
  const Heading = inWindow ? "h2" : "h1";
  const isPrivate = room.visibility === "private";
  const purpose = purposeOf(room);
  // Below the page's h1, or below the window's or sheet's h2.
  const level: Level = inWindow ? 3 : 2;
  const details = (headingLevel: Level) => (
    <RoomDetails
      room={room}
      slug={slug}
      spaceSlug={spaceSlug}
      inWindow={inWindow}
      headingLevel={headingLevel}
    />
  );
  const welcome: ReactNode = (
    <RoomWelcome
      room={room}
      name={name}
      slug={slug}
      spaceSlug={spaceSlug}
      headingLevel={level}
    />
  );

  return (
    <div
      data-chat-room=""
      className={cn(
        "bg-background flex min-w-0 flex-col",
        inWindow ? "h-full min-h-0" : `overflow-hidden ${roomFrameHeight}`,
      )}
    >
      <header className="flex min-h-16 shrink-0 items-center gap-3 border-b px-3 py-2 sm:px-5">
        <SpaceAvatar name={name} className="size-10 text-sm" />
        <div className="min-w-0 flex-1">
          <Heading
            dir="auto"
            className="truncate text-base leading-tight font-semibold sm:text-lg"
          >
            {name}
          </Heading>
          <p className="text-muted-foreground mt-0.5 flex min-w-0 items-center gap-1.5 text-xs leading-tight">
            {/* The lock speaks only when the words beside it do not say
                "Private" already. */}
            {isPrivate && purpose ? (
              <Lock
                aria-label={rooms("private")}
                role="img"
                className="size-3 shrink-0"
              />
            ) : isPrivate ? (
              <Lock aria-hidden className="size-3 shrink-0" />
            ) : null}
            <span dir="auto" className="truncate">
              {purpose ?? rooms(isPrivate ? "private" : "public")}
            </span>
          </p>
        </div>
        {!inWindow ? (
          <MemberPile
            room={room}
            className="hidden xl:inline-flex"
            aria-expanded={docked}
            aria-controls={detailsId}
            onClick={toggleDocked}
          />
        ) : null}
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <MemberPile room={room} className={cn(!inWindow && "xl:hidden")} />
          </SheetTrigger>
          <SheetContent
            showCloseButton={false}
            aria-describedby={undefined}
            className="w-[min(90vw,22rem)] gap-0 motion-reduce:animate-none"
          >
            <SheetHeader className="flex-row items-center justify-between gap-2 border-b px-5 py-2">
              <SheetTitle>{t("details")}</SheetTitle>
              <SheetClose asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11"
                  aria-label={t("closeDetails")}
                >
                  <X aria-hidden />
                </Button>
              </SheetClose>
            </SheetHeader>
            <div className="min-h-0 overflow-y-auto p-5">{details(3)}</div>
          </SheetContent>
        </Sheet>
      </header>
      <div className="flex min-h-0 flex-1">
        <div className="min-w-0 flex-1">
          <ConversationView
            key={conversationId}
            conversationId={conversationId}
            peer={{ name, image: null, isAgent: false }}
            hideHeader
            redesigned
            roomAuthors={{ slug, previews: room.memberAvatars }}
            emptyState={welcome}
            placeholder={t("messageRoom", { name })}
            dayHeadingLevel={level}
          />
        </div>
        {!inWindow ? (
          <aside
            id={detailsId}
            aria-label={t("details")}
            className={cn(
              "hidden w-72 shrink-0 overflow-y-auto border-l p-5",
              docked && "xl:block",
            )}
          >
            {docked ? details(2) : null}
          </aside>
        ) : null}
      </div>
    </div>
  );
}

export function RoomLobby({
  room,
  inWindow,
  publicJoin,
  privateRequest,
}: {
  room: Room;
  inWindow: boolean;
  publicJoin: { pending: boolean; run: () => void };
  privateRequest: { pending: boolean; run: () => void };
}) {
  const t = useTranslations("redesign.chat");
  const rooms = useTranslations("communities.rooms");
  const isPrivate = room.visibility === "private";
  const isPending = room.membership === "pending_request";
  const action = isPrivate ? privateRequest : publicJoin;
  const Heading = inWindow ? "h2" : "h1";

  return (
    <div
      data-chat-lobby=""
      className={cn(
        "bg-background flex items-start overflow-y-auto",
        inWindow ? "h-full" : roomFrameHeight,
      )}
    >
      <div className="mx-auto w-full max-w-lg px-6 py-10 sm:py-16">
        <SpaceAvatar name={room.name} className="size-12 text-sm" />
        <Heading
          dir="auto"
          className="mt-4 text-2xl font-semibold tracking-tight wrap-anywhere"
        >
          {room.name ?? rooms("untitled")}
        </Heading>
        <p className="text-muted-foreground mt-1 text-sm">
          {rooms(isPrivate ? "private" : "public")} ·{" "}
          {rooms("memberCount", { count: room.memberCount })}
        </p>
        {purposeOf(room) ? (
          <p dir="auto" className="mt-5 text-sm leading-relaxed wrap-anywhere">
            {purposeOf(room)}
          </p>
        ) : null}
        <div className="mt-6 border-t pt-5">
          <p
            className="text-muted-foreground text-sm leading-relaxed"
            role={isPending ? "status" : undefined}
          >
            {isPending
              ? rooms("pending")
              : t(isPrivate ? "requestRoomHint" : "joinRoomHint")}
          </p>
          {!isPending ? (
            <Button
              className="mt-4 min-h-11"
              onClick={action.run}
              disabled={action.pending}
              aria-busy={action.pending}
            >
              {isPrivate ? <Lock aria-hidden /> : <Users aria-hidden />}
              {rooms(isPrivate ? "requestAccess.label" : "join.label")}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
