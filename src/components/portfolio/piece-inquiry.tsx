"use client";

import { useState } from "react";
import { MessageCircle, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { api } from "@/trpc/react";
import { useInbox } from "@/components/inbox/inbox-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

import { useIntentDialog } from "./use-intent-dialog";

export function PieceInquiry({
  ownerId,
  title,
  makerName,
  defaultOpen = false,
}: {
  ownerId: string;
  title: string;
  makerName?: string;
  defaultOpen?: boolean;
}) {
  const t = useTranslations("portfolio");
  const [open, setOpen] = useIntentDialog(defaultOpen);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const start = api.inbox.startConversation.useMutation();
  const send = api.inbox.sendMessage.useMutation();
  const { openChat } = useInbox();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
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
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-auto min-h-9 max-w-full rounded-full whitespace-normal shadow-none"
        >
          <MessageCircle aria-hidden />
          {t("ask")}
        </Button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={!busy}
        className="max-h-[calc(100dvh-1rem)] gap-0 overflow-auto rounded-2xl p-0"
      >
        <header className="border-b px-5 py-4 pr-12 sm:px-6">
          <DialogTitle className="text-xl tracking-tight">
            {t("ask")}
          </DialogTitle>
        </header>
        <form onSubmit={submit}>
          <div className="space-y-5 p-5 sm:px-6">
            <div className="border-foreground/50 border-l-2 pl-3">
              <p className="font-semibold break-words">
                {t("subject", { title })}
              </p>
              {makerName && (
                <p className="text-muted-foreground mt-0.5 text-sm">
                  {t("to", { name: makerName })}
                </p>
              )}
            </div>
            <label className="grid gap-2 text-sm font-medium">
              {t("message")}
              <Textarea
                className="min-h-28 rounded-lg shadow-none"
                required
                disabled={busy}
                maxLength={2000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>
          </div>
          <footer className="flex justify-end gap-2 border-t px-5 py-3 sm:px-6">
            <Button
              type="button"
              variant="ghost"
              className="rounded-full"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              {t("cancel")}
            </Button>
            <Button
              variant="ink"
              className="rounded-full"
              disabled={busy || !message.trim()}
            >
              <Send aria-hidden />
              {t("send")}
            </Button>
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  );
}
