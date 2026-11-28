"use client";

import { Lock, Pin } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { api } from "@/trpc/react";
import type { ForumThread } from "@/payload-types";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { DiscussionMenu } from "./discussion-ui";

export function ThreadActions({
  thread,
  canModerate,
  children,
  triggerRef,
  onCloseAutoFocus,
}: {
  thread: Pick<ForumThread, "id" | "slug" | "title" | "isPinned" | "isLocked">;
  canModerate: boolean;
  children?: React.ReactNode;
  triggerRef?: React.Ref<HTMLButtonElement>;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const t = useTranslations("forum");
  const td = useTranslations("redesign.discussions");
  const utils = api.useUtils();
  const onSuccess = async () => {
    await Promise.all([
      utils.forum.getThread.invalidate({ slug: thread.slug }),
      utils.forum.getThreads.invalidate(),
    ]);
  };
  const onError = () => toast.error(td("actionFailed"));
  const pin = api.forum.pinThread.useMutation({ onSuccess, onError });
  const lock = api.forum.lockThread.useMutation({ onSuccess, onError });
  const pending = pin.isPending || lock.isPending;

  return (
    <DiscussionMenu
      label={td(canModerate ? "moderateThread" : "threadActions", {
        title: thread.title,
      })}
      triggerRef={triggerRef}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      {canModerate && (
        <>
          <DropdownMenuItem
            disabled={pending}
            onSelect={() =>
              pin.mutate({ threadId: thread.id, isPinned: !thread.isPinned })
            }
          >
            <Pin aria-hidden="true" />
            {thread.isPinned ? t("unpinThread") : t("pinThread")}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={pending}
            onSelect={() =>
              lock.mutate({ threadId: thread.id, isLocked: !thread.isLocked })
            }
          >
            <Lock aria-hidden="true" />
            {thread.isLocked ? t("unlockThread") : t("lockThread")}
          </DropdownMenuItem>
        </>
      )}
      {children}
    </DiscussionMenu>
  );
}
