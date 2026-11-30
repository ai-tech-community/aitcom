import type { ReactNode } from "react";
import { useInitialAuthUser } from "@/components/auth/session-provider";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { HubPageHeader } from "@/components/shells/hub-page-header";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { CreateCommunityButton } from "../create-community-dialog";
import { OrganizerInvite } from "./organizer-invite";
import { RoomsPanel, RoomsStrip, useSquareRooms } from "./square-rooms";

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
                <RoomsPanel />
              </div>
            ) : null}
            <div className="min-w-0 xl:col-start-1 xl:row-start-1">
              {children}
            </div>
          </div>
        </div>
      </div>

      <div className="pb-10 sm:pb-14">
        <BelowDirectoryRooms hasRooms={hasRooms} />
        <OrganizerInvite className="mt-8" redesigned />
      </div>
    </>
  );
}
