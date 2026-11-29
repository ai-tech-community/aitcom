"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { api } from "@/trpc/react";
import type { JoinSource } from "@/lib/communities/join-source";
import { useRequireAuth } from "@/components/auth/auth-required-dialog";
import { useConfirm } from "@/components/confirm-dialog";
import { useInitialAuthUser } from "@/components/auth/session-provider";
import { HUB_SLUG } from "@/server/communities/hub";
import {
  viewerJoinAction,
  type JoinPolicy,
  type MembershipStatus,
  type ViewerJoinAction,
} from "@/server/communities/invite-policy";
import type { CommunityRole } from "@/server/communities/role-utils";
import {
  JOIN_COMMUNITY_PARAM,
  joinReturnPath,
  rememberJoinIntent,
  takeJoinIntent,
} from "./join-community-link";

export type Membership = {
  status: MembershipStatus;
  role: CommunityRole;
};

/**
 * Whether the viewer is signed in. Trusts the client session once it has
 * answered; while it is still loading (or failed to load) it trusts the
 * user the server rendered the page for, so a member who clicks early is
 * never asked to sign in.
 */
export function useViewerSignedIn(): boolean {
  const { authStatus } = useRequireAuth();
  const initialUser = useInitialAuthUser();
  if (authStatus === "authenticated") return true;
  if (authStatus === "guest") return false;
  return !!initialUser?.id;
}

/**
 * The signed-in viewer's memberships by community slug (empty for guests).
 * One query for the whole page, shared by every join control on it.
 */
export function useMyMemberships(): ReadonlyMap<string, Membership> {
  const signedIn = useViewerSignedIn();
  const query = api.communities.getMyCommunities.useQuery(undefined, {
    enabled: signedIn,
  });
  return useMemo(
    () =>
      new Map(
        (query.data ?? []).map((m) => [
          m.slug,
          { status: m.status, role: m.role },
        ]),
      ),
    [query.data],
  );
}

// ─── A join finishing in the background (after sign-in) ────────────────────

let finishingSlug: string | null = null;
const listeners = new Set<() => void>();

function setFinishingSlug(slug: string | null) {
  finishingSlug = slug;
  for (const listener of listeners) listener();
}

/** The slug a deep-link join is finishing, so its controls show busy. */
function useFinishingSlug(): string | null {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    () => finishingSlug,
    () => null,
  );
}

// ─── The one way a membership change is performed ──────────────────────────

type Verb = "join" | "request" | "leave" | "accept" | "decline";

const SAID: Record<Verb, { done: string; failed: string }> = {
  join: { done: "joined", failed: "joinFailed" },
  request: { done: "requested", failed: "requestFailed" },
  leave: { done: "left", failed: "leaveFailed" },
  accept: { done: "joined", failed: "acceptFailed" },
  decline: { done: "declined", failed: "declineFailed" },
};

/** Answering an invitation also changes Home: its Next up and community feed. */
const CHANGES_HOME: ReadonlySet<Verb> = new Set(["accept", "decline"]);

/**
 * Runs a membership change for a community and refreshes what reads it:
 * the viewer's memberships and that community's page data (and Home, when
 * an invitation is answered). The directory is left alone — its counts
 * come from a cached snapshot, and re-sorting it under the pointer would
 * move the card that was just joined.
 */
function useMembershipRunner() {
  const t = useTranslations("communities.discover");
  const locale = useLocale();
  const utils = api.useUtils();
  const join = api.communities.join.useMutation();
  const request = api.communities.requestToJoin.useMutation();
  const leave = api.communities.leave.useMutation();
  const accept = api.communities.acceptInvite.useMutation();
  const decline = api.communities.declineInvite.useMutation();

  return async (
    verb: Verb,
    slug: string,
    name: string | undefined,
    source?: JoinSource,
  ): Promise<boolean> => {
    const said = (key: string) =>
      name ? t(key, { community: name }) : t(`${key}Generic`);
    try {
      if (verb === "join" || verb === "request") {
        await (verb === "join" ? join : request).mutateAsync({
          slug,
          ...(source ? { source } : {}),
        });
      } else {
        const mutation = { leave, accept, decline }[verb];
        await mutation.mutateAsync({ slug });
      }
      toast.success(said(SAID[verb].done));
      void utils.communities.getMyCommunities.invalidate();
      void utils.communities.getBySlug.invalidate({ slug });
      void utils.communities.getMembers.invalidate({ slug });
      if (CHANGES_HOME.has(verb)) {
        void utils.home.nextUp.invalidate();
        void utils.feed.getHomeActivity.invalidate();
      }
      return true;
    } catch (error) {
      if (
        (verb === "join" || verb === "accept") &&
        error &&
        typeof error === "object" &&
        "data" in error &&
        (error.data as { code?: string } | undefined)?.code ===
          "PRECONDITION_FAILED"
      ) {
        window.location.assign(
          `/${locale}/communities/${encodeURIComponent(slug)}/offers`,
        );
        return false;
      }
      // Name the problem and the way forward; never the raw server error.
      toast.error(said(SAID[verb].failed));
      return false;
    }
  };
}

export type CommunityJoin = {
  action: ViewerJoinAction;
  /** Joins or requests; a guest is asked to sign in and comes back joined. */
  run: () => Promise<void>;
  leave: () => Promise<void>;
  busy: boolean;
};

/**
 * One community's join control state and actions, following
 * `viewerJoinAction`. `membership` overrides the page-wide lookup when the
 * caller already knows it (e.g. the community page's server data).
 */
export function useCommunityJoin({
  slug,
  name,
  joinPolicy,
  membership,
  source,
  onChange,
  returnFocusAfterLeave,
  returnAnchor,
  showConfirmedJoin = false,
}: {
  slug: string;
  /** For messages ("You're in …"); generic wording when absent. */
  name?: string;
  joinPolicy: JoinPolicy;
  membership?: Membership | null;
  source?: JoinSource;
  /** After a successful join, request or leave (e.g. refresh server data). */
  onChange?: () => void;
  returnFocusAfterLeave?: () => HTMLElement | null;
  /** Scroll target inside the current page after a guest signs in. */
  returnAnchor?: string;
  /** Keep a completed card action visible while memberships refetch. */
  showConfirmedJoin?: boolean;
}): CommunityJoin {
  const t = useTranslations("communities.discover");
  const { promptAuth } = useRequireAuth();
  const signedIn = useViewerSignedIn();
  const mine = useMyMemberships();
  const runMembership = useMembershipRunner();
  const finishing = useFinishingSlug();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState<{
    slug: string;
    previous: Membership | null;
    status: "active" | "pending_approval";
  } | null>(null);

  const current =
    membership !== undefined ? membership : (mine.get(slug) ?? null);
  const hasConfirmation =
    confirmed?.slug === slug && signedIn && confirmed.previous === current;
  if (confirmed && !hasConfirmation) setConfirmed(null);
  const action = viewerJoinAction({
    joinPolicy,
    status: hasConfirmation ? confirmed.status : (current?.status ?? null),
    role: current?.role ?? null,
    isHub: slug === HUB_SLUG,
  });

  const perform = async (verb: Verb) => {
    setBusy(true);
    const ok = await runMembership(verb, slug, name, source);
    setBusy(false);
    if (!ok) return;
    if (showConfirmedJoin && (verb === "join" || verb === "request")) {
      setConfirmed({
        slug,
        previous: current,
        status: verb === "join" ? "active" : "pending_approval",
      });
    }
    onChange?.();
  };

  const run = async () => {
    if (!signedIn) {
      const here = `${window.location.pathname}${window.location.search}`;
      // Only a join this browser asked for may finish after sign-in.
      rememberJoinIntent(slug, undefined, source);
      promptAuth(
        name
          ? t("signInToJoin", { community: name })
          : t("signInToJoinGeneric"),
        {
          returnTo: joinReturnPath(here, slug, returnAnchor),
          description: name
            ? t("signInToJoinBody", { community: name })
            : t("signInToJoinBodyGeneric"),
        },
      );
      return;
    }
    if (action.kind === "join") await perform("join");
    else if (action.kind === "request") await perform("request");
  };

  const leave = async () => {
    if (action.kind !== "member" || !action.canLeave || busy) return;
    // Leaving ends the membership, like declining an invitation: ask first.
    const sure = await confirm({
      title: name
        ? t("leaveConfirmTitle", { community: name })
        : t("leaveConfirmTitleGeneric"),
      description: t("leaveConfirmBody"),
      confirmLabel: t("leaveConfirmAction"),
      destructive: true,
      ...(returnFocusAfterLeave ? { returnFocus: returnFocusAfterLeave } : {}),
    });
    if (sure) await perform("leave");
  };

  return { action, run, leave, busy: busy || finishing === slug };
}

export type InviteAnswer = "accept" | "decline";

export type InviteResponse = {
  accept: () => Promise<void>;
  /** Asks the member to confirm first; nothing happens if they cancel. */
  decline: () => Promise<void>;
  /** The answer being sent, so only its button shows it is working. */
  pending: InviteAnswer | null;
};

/**
 * Accepting or declining a direct invitation to a community. Declining
 * removes the invitation, so it is confirmed first.
 */
export function useInviteResponse({
  slug,
  name,
  onChange,
}: {
  slug: string;
  /** For messages; generic wording when absent. */
  name?: string;
  /** After a successful accept or decline (e.g. refresh, move focus). */
  onChange?: (answer: InviteAnswer) => void;
}): InviteResponse {
  const t = useTranslations("communities.invite");
  const confirm = useConfirm();
  const runMembership = useMembershipRunner();
  const [pending, setPending] = useState<InviteAnswer | null>(null);

  const perform = async (answer: InviteAnswer) => {
    setPending(answer);
    const ok = await runMembership(answer, slug, name);
    setPending(null);
    if (ok) onChange?.(answer);
  };

  const decline = async () => {
    if (pending) return;
    const sure = await confirm({
      title: name
        ? t("declineConfirmTitle", { community: name })
        : t("declineConfirmTitleGeneric"),
      description: t("declineConfirmBody"),
      confirmLabel: t("decline"),
      destructive: true,
    });
    if (sure) await perform("decline");
  };

  const accept = async () => {
    if (pending) return;
    await perform("accept");
  };

  return { accept, decline, pending };
}

/**
 * Finishes a join a guest started before signing in. On `?join=<slug>`,
 * once signed in, it joins (or requests to join, or accepts the invitation
 * already waiting for them in) that community — but only
 * when this browser recorded that intent when Join was pressed, so a link
 * someone else sent can never make a member join anything. The param is
 * always dropped, so refresh or Back does not repeat it. Mounted wherever a
 * join control can send a guest to sign in (the directory and community
 * pages).
 */
export function useJoinDeepLink(onDone?: () => void): void {
  const { authStatus } = useRequireAuth();
  const utils = api.useUtils();
  const runMembership = useMembershipRunner();
  const handled = useRef(false);
  const latest = useRef({ onDone, runMembership });
  useEffect(() => {
    latest.current = { onDone, runMembership };
  });

  useEffect(() => {
    if (handled.current || authStatus !== "authenticated") return;
    const url = new URL(window.location.href);
    const slug = url.searchParams.get(JOIN_COMMUNITY_PARAM);
    if (!slug) return;
    handled.current = true;
    url.searchParams.delete(JOIN_COMMUNITY_PARAM);
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
    const intent = takeJoinIntent(slug);
    if (!intent) return;

    void (async () => {
      setFinishingSlug(slug);
      try {
        const [community, mine] = await Promise.all([
          utils.communities.getBySlug.fetch({ slug }),
          utils.communities.getMyCommunities.fetch(),
        ]);
        const membership = mine.find((m) => m.slug === slug);
        const action = viewerJoinAction({
          joinPolicy: community.joinPolicy,
          status: membership?.status ?? null,
          role: membership?.role ?? null,
          isHub: slug === HUB_SLUG,
        });
        // Pressing Join was the intent to join: an invitation waiting for
        // them is accepted, with the same feedback as a join.
        const verb =
          action.kind === "join"
            ? "join"
            : action.kind === "request"
              ? "request"
              : action.kind === "invited"
                ? "accept"
                : null;
        if (verb) {
          const ok = await latest.current.runMembership(
            verb,
            slug,
            community.name,
            intent.source ?? undefined,
          );
          if (ok) latest.current.onDone?.();
        }
      } catch {
        // The community could not be read (gone, or offline): nothing to join.
      } finally {
        setFinishingSlug(null);
      }
    })();
  }, [authStatus, utils]);
}
