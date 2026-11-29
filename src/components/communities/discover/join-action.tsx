"use client";

import { useEffect, useId, useRef } from "react";
import { useTranslations } from "next-intl";
import { Check, Clock, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { JoinPolicy } from "@/server/communities/invite-policy";
import { useCommunityJoin } from "@/components/communities/use-community-join";
import { cn } from "@/lib/utils";

/**
 * The directory's join control for one community: a quiet button to join
 * or request, or a short status ("Request sent", "By invitation",
 * "You're invited", "You're in"). Leaving and answering an invitation
 * live on the community page.
 *
 * When a press succeeds the button becomes a status; focus moves to that
 * status, so keyboard and screen-reader users stay where they were.
 */
export function JoinAction({
  slug,
  name,
  joinPolicy,
  onPress,
  className,
  redesigned = false,
  returnAnchor,
  showOpenLink = false,
}: {
  slug: string;
  name: string;
  joinPolicy: JoinPolicy;
  /** Told when the button is pressed (e.g. to keep a preview pinned). */
  onPress?: () => void;
  className?: string;
  redesigned?: boolean;
  returnAnchor?: string;
  showOpenLink?: boolean;
}) {
  const t = useTranslations("communities.discover");
  const td = useTranslations("redesign.discovery");
  const { action, run, busy } = useCommunityJoin({
    slug,
    name,
    joinPolicy,
    returnAnchor,
    showConfirmedJoin: showOpenLink,
  });
  const pressed = useRef(false);
  const statusRef = useRef<HTMLSpanElement>(null);
  const joinedId = useId();
  const openRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    if (!pressed.current) return;
    if (action.kind === "member" || action.kind === "pending") {
      pressed.current = false;
      (openRef.current ?? statusRef.current)?.focus({
        preventScroll: redesigned,
      });
    }
  }, [action.kind, redesigned]);

  const status = (icon: React.ReactNode, label: string, tone?: string) => (
    <span
      ref={statusRef}
      tabIndex={-1}
      className={cn(
        "focus-visible:ring-ring/50 inline-flex items-center gap-1.5 rounded-sm text-sm font-medium outline-none focus-visible:ring-[3px]",
        tone ?? "text-muted-foreground",
        showOpenLink && "min-h-8",
        className,
      )}
    >
      {icon}
      {label}
    </span>
  );

  switch (action.kind) {
    case "join":
    case "request": {
      const label =
        action.kind === "join" ? t("joinAction") : t("requestAction");
      return (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          aria-busy={busy || undefined}
          onClick={() => {
            pressed.current = true;
            onPress?.();
            void run();
          }}
          aria-label={`${label}: ${name}`}
          className={cn(
            "grid",
            redesigned && "motion-reduce:transition-none max-sm:min-w-11",
            className,
          )}
        >
          {/* Label and spinner share one cell, so the button keeps its
              width while working. */}
          <span className={cn("col-start-1 row-start-1", busy && "invisible")}>
            {label}
          </span>
          {busy ? (
            redesigned ? (
              <span
                aria-hidden
                className="col-start-1 row-start-1 h-3 w-full animate-pulse self-center rounded-md bg-current/25 motion-reduce:animate-none"
              />
            ) : (
              <Loader2
                aria-hidden="true"
                className="col-start-1 row-start-1 animate-spin justify-self-center"
              />
            )
          ) : null}
        </Button>
      );
    }
    case "pending":
      return status(
        <Clock aria-hidden="true" className="size-4" />,
        showOpenLink ? td("requested") : t("pendingAction"),
      );
    case "invited":
      // Answered on the community page, where the card links.
      return status(
        <Mail aria-hidden="true" className="size-4" />,
        t("invitedAction"),
      );
    case "invite_only":
      return status(
        <Mail aria-hidden="true" className="size-4" />,
        t("inviteOnly"),
      );
    case "member":
      if (showOpenLink) {
        return (
          <div
            className={cn(
              "flex min-h-8 items-center gap-1.5 text-sm",
              className,
            )}
          >
            <span
              id={joinedId}
              className="text-success inline-flex items-center gap-1 font-medium"
            >
              <Check aria-hidden className="size-4" />
              {td("joined")}
            </span>
            <span aria-hidden>·</span>
            <Button
              asChild
              size="sm"
              variant="ghost"
              className="h-auto px-1 underline-offset-4 hover:underline max-sm:min-h-11 max-sm:min-w-11"
            >
              <Link
                ref={openRef}
                href={`/communities/${slug}`}
                prefetch={false}
                aria-label={td("openJoined", { name })}
                aria-describedby={joinedId}
              >
                {td("open")}
              </Link>
            </Button>
          </div>
        );
      }
      return status(
        <Check aria-hidden="true" className="size-4" />,
        t("youreIn"),
        "text-success",
      );
    case "unavailable":
      return null;
  }
}
