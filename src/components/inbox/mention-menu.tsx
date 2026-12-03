"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/trpc/react";
import type { PostMention } from "@/lib/post-mentions";
export function InboxMentionMenu({
  conversationId,
  onPick,
  onClose,
}: {
  conversationId: string;
  onPick: (member: PostMention) => void;
  onClose: () => void;
}) {
  const t = useTranslations("inbox");
  const [query, setQuery] = useState("");
  const members = api.inbox.mentionMembers.useQuery({ conversationId });
  return (
    <div className="space-y-1 px-3 pt-2">
      <input
        autoFocus
        aria-label={t("mentionMember")}
        placeholder={t("mentionMember")}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          if (e.key === "Enter") e.preventDefault();
        }}
      />
      <div className="max-h-28 overflow-auto">
        {members.data
          ?.filter((m) => m.name.toLowerCase().includes(query.toLowerCase()))
          .map((m) => (
            <button
              type="button"
              key={m.userId}
              className="hover:bg-muted block rounded px-2 py-1"
              onClick={() => onPick(m)}
            >
              {m.name}
            </button>
          ))}
      </div>
    </div>
  );
}
