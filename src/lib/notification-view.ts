export const NOTIFICATION_VIEWS = ["all", "unread", "mentions"] as const;
export type NotificationView = (typeof NOTIFICATION_VIEWS)[number];

export const POST_MENTION_NOTIFICATION = "post_mention";
export const INTRODUCTION_NOTICE_ANCHOR = "notification-introductions";

/** A stable local fallback for notices whose original object is unavailable. */
export const notificationNoticeHref = (id: string) =>
  `/dashboard/notifications?notice=${encodeURIComponent(id)}`;
