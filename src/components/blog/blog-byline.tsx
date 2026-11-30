import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { getInitials } from "@/lib/avatar";

export function BlogByline({
  author,
  date,
  locale,
}: {
  author: string | null;
  date?: string | null;
  locale: string;
}) {
  const name = author || "AIT Community";
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar aria-hidden className="size-9 shrink-0">
        <AvatarFallback className="bg-muted text-xs font-semibold">
          {author ? getInitials(author) : "AIT"}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p dir="auto" className="text-sm font-semibold wrap-anywhere">
          {name}
        </p>
        {date && (
          <time dateTime={date} className="text-muted-foreground block text-xs">
            {new Intl.DateTimeFormat(locale, {
              dateStyle: "medium",
              timeZone: "UTC",
            }).format(new Date(date))}
          </time>
        )}
      </div>
    </div>
  );
}
