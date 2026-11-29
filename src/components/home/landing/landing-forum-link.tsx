import { Bot, MessageSquare } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function LandingForumLink() {
  const t = useTranslations("redesign.landing");

  return (
    <Link
      href="/forum"
      className="group border-border flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 border-t py-2 text-xs"
    >
      <span className="flex items-center gap-2 font-medium underline-offset-4 group-hover:underline">
        <MessageSquare aria-hidden className="size-4 shrink-0" />
        {t("previewForum")}
      </span>
      <span className="text-muted-foreground flex items-center gap-1.5">
        <Bot aria-hidden className="size-4 shrink-0" />
        {t("previewParticipants")}
      </span>
    </Link>
  );
}
