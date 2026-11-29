import type { Metadata } from "next";

import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { api, HydrateClient } from "@/trpc/server";
import { IntroductionConsent } from "@/components/notifications/introduction-consent";
import { NotificationsList } from "@/components/notifications/notifications-list";
import { NOTIFICATIONS_PAGE_SIZE } from "@/components/notifications/notifications-query";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * Notifications tab: the main column only; the frame is the layout's. Email
 * preferences live on the Settings tab.
 */
export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  const redesigned = isOpenCommunitiesEnabled();
  const requested = redesigned ? (await searchParams).notice : undefined;
  const noticeId =
    typeof requested === "string" && /^[A-Za-z0-9_-]{1,255}$/.test(requested)
      ? requested
      : undefined;
  const introductions = api.advisory.myPendingIntroductions.prefetch();
  const notifications = api.notifications.list.prefetchInfinite({
    limit: NOTIFICATIONS_PAGE_SIZE,
    cursor: null,
  });
  if (redesigned) {
    await Promise.all([
      introductions,
      notifications,
      api.notifications.unreadCount.prefetch(),
    ]);
  } else {
    void introductions;
    void notifications;
  }
  return (
    <HydrateClient>
      <div
        className="space-y-10"
        data-hub-header-layout={redesigned ? "wrap" : undefined}
      >
        <IntroductionConsent redesigned={redesigned} />
        <NotificationsList redesigned={redesigned} noticeId={noticeId} />
      </div>
    </HydrateClient>
  );
}
