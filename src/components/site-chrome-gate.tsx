"use client";

import {
  createContext,
  useContext,
  type ComponentProps,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { useSelectedLayoutSegments } from "next/navigation";
import { Toaster } from "sonner";
import { usePathname } from "@/i18n/navigation";
import { isWorkspacePath } from "@/lib/communities/layout-variant";
import { ShellUnreadProvider } from "@/components/shells/shell-unread";
import { isMagazineReadingPath } from "@/lib/magazines/typography";
import { ShellMain } from "./page-main";

import {
  SiteShellContext,
  useSiteShell,
  type ShellRoute,
  type SiteShell,
} from "@/components/shells/site-shell-context";

export { useSiteShell, type SiteShell };

const HubShell = dynamic(() =>
  import("@/components/shells/hub-shell").then((module) => module.HubShell),
);

/** Use the matched family, so the localized catch-all keeps its Hub frame. */
export function resolveSiteShell(
  pathname: string,
  segments: readonly string[],
  recovery = false,
): SiteShell {
  const [family] = routeSegments(segments);
  const community = isCommunityRoute(segments);

  if (community && recovery) return "hub";

  if (
    (community && isWorkspacePath(pathname)) ||
    family === "og" ||
    (family === "members" &&
      /^\/members\/[^/]+\/badges\/[^/]+\/image\/?$/.test(pathname))
  ) {
    return "focus";
  }
  if (family === "magazines" && isMagazineReadingPath(pathname)) {
    return "magazine";
  }
  return community ? "community" : "hub";
}

function routeSegments(segments: readonly string[]) {
  return segments.filter((segment) => !segment.startsWith("("));
}

function isCommunityRoute(segments: readonly string[]) {
  const [family, slug] = routeSegments(segments);
  return family === "communities" && slug !== undefined;
}

type HubAuth = Pick<
  ComponentProps<typeof HubShell>,
  "initialUser" | "initialMemberships"
>;

const HubAuthContext = createContext<HubAuth>({
  initialUser: null,
  initialMemberships: [],
});

function SiteFrame({
  route,
  children,
}: {
  route: ShellRoute;
  children: ReactNode;
}) {
  return (
    <SiteShellContext.Provider value={route}>
      <div data-site-frame={route.shell} className="contents">
        {children}
      </div>
    </SiteShellContext.Provider>
  );
}

export function SiteShellProvider({
  children,
  hubAuth,
}: {
  children: ReactNode;
  hubAuth?: HubAuth;
}) {
  const initialAuth = useContext(HubAuthContext);
  const segments = useSelectedLayoutSegments();
  const shell = resolveSiteShell(usePathname(), segments);

  return (
    <HubAuthContext.Provider value={hubAuth ?? initialAuth}>
      <SiteFrame route={{ shell, community: isCommunityRoute(segments) }}>
        <ShellUnreadProvider active={shell === "community" || shell === "hub"}>
          {children}
        </ShellUnreadProvider>
      </SiteFrame>
    </HubAuthContext.Provider>
  );
}

export function useCommunityShellRoute() {
  return useContext(SiteShellContext)?.community ?? false;
}

/** The locale boundary takes over when the community layout cannot render. */
export function SiteRecovery({ children }: { children: ReactNode }) {
  const route = useContext(SiteShellContext);
  const segments = useSelectedLayoutSegments();
  const pathname = usePathname();
  if (!route?.community) return children;

  const shell = resolveSiteShell(pathname, segments, true);
  const frame = (
    <SiteFrame route={{ shell, community: false }}>
      <SiteContent>{children}</SiteContent>
    </SiteFrame>
  );
  return route.shell === "focus" ? (
    <ShellUnreadProvider active>{frame}</ShellUnreadProvider>
  ) : (
    frame
  );
}

export function SiteToaster() {
  const shell = useSiteShell();
  const hasMobileBar = shell === "community" || shell === "hub";
  return (
    <Toaster
      position="bottom-right"
      offset={
        hasMobileBar
          ? "max(60px, calc(var(--community-mobile-bar-height) + 12px))"
          : 60
      }
      mobileOffset={
        hasMobileBar
          ? { bottom: "calc(var(--community-mobile-bar-height) + 12px)" }
          : undefined
      }
    />
  );
}

export function SiteContent({
  children,
  hubFooter,
}: {
  children: ReactNode;
  hubFooter?: ReactNode;
}) {
  const route = useContext(SiteShellContext);
  const hubAuth = useContext(HubAuthContext);
  if (!route) return <main className="flex-1">{children}</main>;
  // Community and its workspaces own the content landmark. A locale fallback
  // uses SiteRecovery when that layout cannot mount.
  if (route.community) return children;
  if (route.shell === "hub")
    return (
      <HubShell {...hubAuth} footer={hubFooter}>
        {children}
      </HubShell>
    );
  return (
    <ShellMain data-site-shell={route.shell} className="flex-1">
      {children}
    </ShellMain>
  );
}

export function SiteChromeGate({
  children,
  slot = "legacy",
}: {
  children: ReactNode;
  slot?: "legacy" | "footer" | "session";
}) {
  const shell = useSiteShell();
  const pathname = usePathname();

  if (!shell) {
    return isMagazineReadingPath(pathname) ? null : children;
  }
  if (slot === "footer" || slot === "legacy") return null;
  return shell === "community" || shell === "hub" ? children : null;
}
