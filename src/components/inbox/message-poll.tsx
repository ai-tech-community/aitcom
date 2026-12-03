"use client";
import { useNow, useTranslations } from "next-intl";
import { toast } from "sonner";
import { api } from "@/trpc/react";
import type { MessageAttachmentView } from "@/server/inbox/message-attachments";
export function MessagePoll({
  conversationId,
  poll,
}: {
  conversationId: string;
  poll: Extract<MessageAttachmentView, { kind: "poll" }>;
}) {
  const t = useTranslations("communities.feed.poll");
  const now = useNow({ updateInterval: 30000 });
  const closed = now.getTime() >= Date.parse(poll.closesAt);
  const input = { conversationId, id: poll.id };
  const results = api.inbox.pollResults.useQuery(input, {
    refetchInterval: closed ? false : 30000,
  });
  const vote = api.inbox.vote.useMutation({
    onSuccess: () => results.refetch(),
    onError: () => toast.error(t("voteFailed")),
  });
  return (
    <div role="group" aria-label={t("label")} className="grid gap-1">
      {poll.options.map((label, choice) => {
        const row = results.data?.find((r) => r.choice === choice);
        return (
          <button
            type="button"
            className="flex items-center justify-between gap-3 rounded border px-3 py-2 text-start aria-pressed:font-semibold"
            key={choice}
            disabled={closed || vote.isPending || !results.data}
            aria-pressed={row?.mine ?? false}
            onClick={() =>
              vote.mutate({ ...input, choice: row?.mine ? null : choice })
            }
          >
            <span>{label}</span>
            <span>
              {row?.mine ? "✓ " : ""}
              {row?.count ?? 0}
            </span>
          </button>
        );
      })}
      {closed && <span className="text-xs">{t("finalResults")}</span>}
    </div>
  );
}
