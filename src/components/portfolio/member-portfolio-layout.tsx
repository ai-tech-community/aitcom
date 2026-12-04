import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export function MemberPortfolioLayout({
  name,
  title,
  bio,
  avatarUrl,
  profileHref,
  profileLabel,
  actions,
  children,
}: {
  name: string;
  title: string;
  bio: string | null;
  avatarUrl?: string | null;
  profileHref: string;
  profileLabel: string;
  /** Share and contact controls. */
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
      <header className="bg-card from-muted/70 to-card grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-2 rounded-2xl border bg-linear-to-b p-5 lg:grid-cols-1 lg:justify-items-center lg:gap-3 lg:px-5 lg:py-7 lg:text-center">
        <Avatar className="border-background ring-border size-14 border ring-1 lg:size-20">
          {avatarUrl && (
            <AvatarImage src={avatarUrl} alt="" className="object-cover" />
          )}
          <AvatarFallback
            className="bg-secondary text-lg font-semibold"
            aria-hidden
          >
            {name
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part.charAt(0))
              .join("")
              .toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <h1 className="text-xl leading-tight font-semibold tracking-tight [overflow-wrap:anywhere]">
          {title}
        </h1>
        {bio && (
          <p className="text-muted-foreground col-span-full text-sm leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap">
            {bio}
          </p>
        )}
        <Button
          asChild
          size="sm"
          variant="outline"
          className="bg-card col-span-full h-auto min-h-9 w-fit max-w-full rounded-lg whitespace-normal shadow-none"
        >
          <Link href={profileHref}>
            {profileLabel}
            <ArrowUpRight aria-hidden />
          </Link>
        </Button>
        {actions && (
          <div className="col-span-full flex flex-wrap items-center gap-2 lg:justify-center">
            {actions}
          </div>
        )}
      </header>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
