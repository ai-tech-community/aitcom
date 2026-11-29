"use client";

import { useState } from "react";
import type { InfiniteData } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { api, type RouterOutputs } from "@/trpc/react";
import type { Notice } from "./notification-groups";
import { NOTIFICATIONS_PAGE_SIZE } from "./notifications-query";

type NotificationPages = InfiniteData<
  RouterOutputs["notifications"]["list"],
  string | null
>;

export function useNotificationActions() {
  const t = useTranslations("dashboard.notifications");
  const copy = useTranslations("redesign.notificationsSearch.inbox");
  const utils = api.useUtils();
  const [pendingCount, setPendingCount] = useState(0);
  const markRead = api.notifications.markRead.useMutation();
  const markUnread = api.notifications.markUnread.useMutation();
  const remove = api.notifications.delete.useMutation();
  const clearRead = api.notifications.deleteAllRead.useMutation();
  const clearAll = api.notifications.deleteAll.useMutation();

  async function commit(
    update: (data: NotificationPages) => NotificationPages,
  ) {
    const input = { limit: NOTIFICATIONS_PAGE_SIZE };
    // A list read started before the mutation could otherwise overwrite the edit.
    await utils.notifications.list.cancel(input);
    utils.notifications.list.setInfiniteData(
      input,
      (data) => data && update(data),
    );
    void utils.notifications.unreadCount.invalidate();
  }

  function editRows(edit: (notices: Notice[]) => Notice[]) {
    return commit((data) => ({
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        notifications: edit(page.notifications),
      })),
    }));
  }

  async function updateRows(
    notices: Notice[],
    mutate: (input: { id: string }) => Promise<unknown>,
    edit: (rows: Notice[], successfulIds: ReadonlySet<string>) => Notice[],
  ) {
    if (!notices.length) return false;
    setPendingCount((count) => count + 1);
    try {
      const outcomes = await Promise.allSettled(
        notices.map(({ id }) => mutate({ id })),
      );
      const successfulIds = new Set(
        notices
          .filter((_, index) => outcomes[index]?.status === "fulfilled")
          .map(({ id }) => id),
      );
      if (successfulIds.size)
        await editRows((rows) => edit(rows, successfulIds));
      const failed = notices.length - successfulIds.size;
      if (failed) {
        toast.error(
          successfulIds.size
            ? copy("partialFailure", { failed, total: notices.length })
            : t("actionFailed"),
        );
      }
      return successfulIds.size > 0;
    } finally {
      setPendingCount((count) => count - 1);
    }
  }

  function setRead(notices: Notice[], read: boolean) {
    const targets = notices.filter((notice) => read !== Boolean(notice.readAt));
    return updateRows(
      targets,
      read ? markRead.mutateAsync : markUnread.mutateAsync,
      (rows, successfulIds) => {
        const readAt = read ? new Date() : null;
        return rows.map((row) =>
          successfulIds.has(row.id) ? { ...row, readAt } : row,
        );
      },
    );
  }

  function deleteNotices(notices: Notice[]) {
    return updateRows(notices, remove.mutateAsync, (rows, successfulIds) =>
      rows.filter((row) => !successfulIds.has(row.id)),
    );
  }

  async function runAction(
    mutate: () => Promise<unknown>,
    update: () => Promise<void>,
  ) {
    setPendingCount((count) => count + 1);
    try {
      await mutate();
      await update();
    } catch {
      toast.error(t("actionFailed"));
    } finally {
      setPendingCount((count) => count - 1);
    }
  }

  function markAllRead() {
    return runAction(
      () => markRead.mutateAsync({}),
      () => {
        const readAt = new Date();
        return editRows((rows) =>
          rows.map((row) => (row.readAt ? row : { ...row, readAt })),
        );
      },
    );
  }

  function clear(which: "read" | "all") {
    return runAction(
      () => (which === "read" ? clearRead : clearAll).mutateAsync(),
      () =>
        which === "read"
          ? editRows((rows) => rows.filter((row) => !row.readAt))
          : commit((data) => ({
              pages: [{ notifications: [], nextCursor: null }],
              pageParams: data.pageParams.slice(0, 1),
            })),
    );
  }

  return {
    pending: pendingCount > 0,
    setRead,
    deleteNotices,
    markAllRead,
    clear,
  };
}
