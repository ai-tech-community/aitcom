import type { ReactNode } from "react";
import { ArrowDown, ArrowRight, Compass } from "lucide-react";
import { useInitialAuthUser } from "@/components/auth/session-provider";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { HubPageHeader } from "@/components/shells/hub-page-header";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { CreateCommunityButton } from "../create-community-dialog";
import { ALL_COMMUNITIES_ID } from "./discover-communities";
import { OrganizerInvite } from "./organizer-invite";
import { SquareHero } from "./square-hero";
import { RoomsPanel, RoomsStrip, useSquareRooms } from "./square-rooms";

const SQUARE_ID = "discovery-square";

function BelowDirectoryRooms({ hasRooms }: { hasRooms: boolean }) {
  const t = useTranslations("redesign.discovery");
  const rooms = useSquareRooms();
  const roomsPresent =
    (rooms.data?.talking.length ?? 0) + (rooms.data?.quiet.length ?? 0) > 0;
  const roomLoadFailed = rooms.isError && !roomsPresent;
  return (
    <div className={cn("mt-8", hasRooms && !roomLoadFailed && "xl:hidden")}>
      {roomsPresent ? (
        <RoomsStrip part="open" />
      ) : rooms.isLoading ? (
        <div aria-busy="true" className="space-y-3">
          <Skeleton className="h-3 w-1/2 motion-reduce:animate-none" />
          <Skeleton className="h-16 w-full motion-reduce:animate-none" />
        </div>
      ) : rooms.isError ? (
        <ErrorState
          className="px-0 py-4 [&_button]:min-h-11"
          onRetry={() => void rooms.refetch()}
        />
      ) : (
        <p className="text-muted-foreground text-sm">{t("noRooms")}</p>
      )}
    </div>
  );
}

export function DirectoryDiscoveryFrame({
  children,
  hasRooms,
}: {
  children: ReactNode;
  hasRooms: boolean;
}) {
  const t = useTranslations("redesign.discovery");
  const discover = useTranslations("communities.discover");
  const hub = useTranslations("redesign.hubSlim");
  const viewer = useInitialAuthUser();
  return (
    <>
      <div>
        <HubPageHeader
          title={t("title")}
          description={t("intro")}
          actions={
            <>
              {viewer && (
                <Button asChild variant="ghost" className="min-h-11">
                  <Link href="/dashboard/communities">
                    {hub("yourCommunities")}
                  </Link>
                </Button>
              )}
              <Button
                asChild
                variant="ghost"
                className={cn(
                  "min-h-11 has-[>svg]:px-2",
                  hasRooms && "xl:hidden",
                )}
              >
                <a href={`#${SQUARE_ID}`}>
                  <Compass aria-hidden />
                  {t("explore")}
                </a>
              </Button>
              <CreateCommunityButton
                variant="outline"
                className="min-h-11 shadow-none max-sm:has-[>svg]:px-2.5"
              >
                {t("create")}
              </CreateCommunityButton>
            </>
          }
        />

        <div className="pb-10 xl:pb-16">
          <RoomsStrip part="talking" className="mb-8 xl:hidden" />
          <div
            className={cn(
              hasRooms &&
                "xl:grid xl:grid-cols-[minmax(0,1fr)_17rem] xl:gap-10",
            )}
          >
            {hasRooms ? (
              <div className="border-border hidden min-w-0 [scrollbar-width:thin] xl:sticky xl:top-20 xl:col-start-2 xl:row-start-1 xl:block xl:max-h-[calc(100dvh-6rem)] xl:self-start xl:overflow-y-auto xl:border-l xl:px-6">
                <Button asChild variant="ghost" className="min-h-11 px-0">
                  <a href={`#${SQUARE_ID}`}>
                    {t("explore")}
                    <ArrowDown aria-hidden />
                  </a>
                </Button>
                <p className="text-muted-foreground mt-1 text-sm text-pretty">
                  {t("squareIntro")}
                </p>
                <RoomsPanel className="border-border mt-5 border-t pt-5" />
              </div>
            ) : null}
            <div className="min-w-0 xl:col-start-1 xl:row-start-1">
              {children}
            </div>
          </div>
        </div>
      </div>

      <section
        id={SQUARE_ID}
        tabIndex={-1}
        aria-labelledby="discovery-square-title"
        className="border-border scroll-mt-16 border-t"
      >
        <SquareHero
          compact
          returnAnchor={SQUARE_ID}
          headline={
            <>
              <h2
                id="discovery-square-title"
                className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl"
              >
                {discover("headline")}
              </h2>
              <p className="text-muted-foreground mt-2 max-w-prose text-sm text-pretty sm:text-base">
                {discover("tagline")}
              </p>
              <Button asChild variant="ghost" className="mt-2 min-h-11 px-0">
                <a href={`#${ALL_COMMUNITIES_ID}`}>
                  {discover("browseAction")}
                  <ArrowRight aria-hidden />
                </a>
              </Button>
            </>
          }
        />
        <div className="pb-10 sm:pb-14">
          <BelowDirectoryRooms hasRooms={hasRooms} />
          <OrganizerInvite className="mt-8" redesigned />
        </div>
      </section>
    </>
  );
}
