import createMiddleware from "next-intl/middleware";
import { type NextRequest, NextResponse } from "next/server";
import { routing } from "./i18n/routing";
import { localeFromPathname, stripLocalePrefix } from "./i18n/locale-path";
import { investigationStartupRewriteTarget } from "./lib/investigations/startup-url-policy";
import { getAuthAliasRedirect, getJoinDoorRedirect } from "./lib/join-path";
import { prefersMarkdown } from "./lib/agent-docs/negotiation";
import {
  markdownPageFor,
  markdownRoutePath,
  markdownTwinPath,
} from "./lib/agent-docs/paths";
import { getApexToWwwRedirectUrl } from "./server/better-auth/base-url";

const intlMiddleware = createMiddleware(routing);

const DISCOVERY_LINKS =
  '</llms.txt>; rel="describedby"; type="text/plain", </sitemap.xml>; rel="sitemap"; type="application/xml", </.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json", </openapi.json>; rel="service-desc"; type="application/vnd.oai.openapi+json"';

// Invite pages explain the invitation to guests; only redemption requires auth.
const protectedPaths = ["/dashboard"];

export default function middleware(request: NextRequest) {
  const apexToWww = getApexToWwwRedirectUrl(request.url);
  if (apexToWww) {
    return NextResponse.redirect(apexToWww, 307);
  }

  const { pathname } = request.nextUrl;

  // Redirect old /community/* routes to /communities/ait/forum/*
  const communityMatch = /^\/([a-z]{2})\/community(?:\/(.*))?$/.exec(pathname);
  if (communityMatch) {
    const locale = communityMatch[1];
    const rest = communityMatch[2] ? `/${communityMatch[2]}` : "";
    return NextResponse.redirect(
      new URL(`/${locale}/communities/ait/forum${rest}`, request.url),
      301,
    );
  }

  // Same-entity startup profiles 301 in the node route. A slug whose
  // /startups page is a different entity renders instead.
  const startupRewrite = investigationStartupRewriteTarget(pathname);
  if (startupRewrite) {
    const url = request.nextUrl.clone();
    url.pathname = startupRewrite;
    return NextResponse.rewrite(url);
  }

  const pathWithoutLocale = stripLocalePrefix(pathname);
  const authAlias = getAuthAliasRedirect(pathname, request.nextUrl.search);
  if (authAlias) {
    return NextResponse.redirect(new URL(authAlias, request.url));
  }

  const sessionToken =
    request.cookies.get("better-auth.session_token") ??
    request.cookies.get("__Secure-better-auth.session_token");

  // Signed-in /en/join and /nl/join: hop to Hub. Guests fall through to
  // the indexable join page. Bare /join is prefixed by next-intl.
  const joinDoor = getJoinDoorRedirect(
    pathname,
    Boolean(sessionToken),
    request.nextUrl.search,
  );
  if (joinDoor) {
    return NextResponse.redirect(new URL(joinDoor, request.url));
  }

  const isProtected = protectedPaths.some((p) =>
    pathWithoutLocale.startsWith(p),
  );

  if (isProtected && !sessionToken) {
    const locale = localeFromPathname(pathname) ?? routing.defaultLocale;
    const signInUrl = new URL(`/${locale}/auth/signin`, request.url);
    signInUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(signInUrl);
  }

  const markdownPage = markdownPageFor(pathname);
  if (markdownPage && prefersMarkdown(request.headers.get("accept"))) {
    const url = request.nextUrl.clone();
    url.pathname = markdownRoutePath(markdownPage);
    return NextResponse.rewrite(url);
  }

  const response = intlMiddleware(request);
  response.headers.append("Link", DISCOVERY_LINKS);
  if (markdownPage) {
    response.headers.append(
      "Link",
      `<${markdownTwinPath(markdownPage)}>; rel="alternate"; type="text/markdown"`,
    );
    response.headers.append("Vary", "Accept");
  }
  return response;
}

export const config = {
  matcher: ["/((?!api|admin|_next|.*\\..*).*)"],
};
