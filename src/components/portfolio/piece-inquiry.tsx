"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { api } from "@/trpc/react";
import { useInbox } from "@/components/inbox/inbox-provider";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function PieceInquiry({
  ownerId,
  title,
}: {
  ownerId: string;
  title: string;
}) {
  const t = useTranslations("portfolio");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const start = api.inbox.startConversation.useMutation();
  const send = api.inbox.sendMessage.useMutation();
  const { openChat } = useInbox();
  if (!open)
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        {t("ask")}
      </Button>
    );
  return (
    <form
      className="space-y-2"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy || !message.trim()) return;
        setBusy(true);
        try {
          const { conversationId } = await start.mutateAsync({
            recipientId: ownerId,
          });
          await send.mutateAsync({
            conversationId,
            content: t("subject", { title }) + "\n\n" + message.trim(),
          });
          setMessage("");
          setOpen(false);
          openChat(conversationId);
        } catch {
          toast.error(t("failed"));
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="block">
        {t("subject", { title })}
        <Textarea
          required
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>
      <Button disabled={busy || !message.trim()}>{t("send")}</Button>{" "}
      <Button
        type="button"
        variant="ghost"
        disabled={busy}
        onClick={() => setOpen(false)}
      >
        {t("cancel")}
      </Button>
    </form>
  );
}
