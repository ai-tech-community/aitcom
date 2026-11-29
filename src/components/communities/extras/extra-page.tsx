import type { ComponentProps, ReactNode, Ref } from "react";
import { Inbox } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const extraTarget = "min-h-11 sm:min-h-9 motion-reduce:transition-none";

export const extraControls =
  "max-sm:[&_[data-slot=button]]:min-h-11 max-sm:[&_[data-slot=button][data-size^=icon]]:min-w-11 max-sm:[&_[data-slot=select-trigger]]:min-h-11 max-sm:[&_[data-slot=tabs-trigger]]:min-h-11 motion-reduce:[&_button]:transition-none";

export function ExtraHeading({
  title,
  description,
  action,
  headingRef,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 space-y-2">
        <h1
          ref={headingRef}
          tabIndex={headingRef ? -1 : undefined}
          className="font-community-heading focus-visible:ring-ring/50 w-fit rounded-sm text-3xl leading-tight font-semibold tracking-[-0.035em] text-balance wrap-break-word outline-none focus-visible:ring-[3px] sm:text-4xl"
        >
          {title}
        </h1>
        {description && (
          <p className="text-muted-foreground max-w-[62ch] text-sm leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {action}
    </header>
  );
}

export function ExtraEmpty({
  className,
  icon,
  preview,
  ...props
}: ComponentProps<typeof EmptyState> & { preview?: ReactNode }) {
  const t = useTranslations("redesign.communityExtras");
  return (
    <div
      className={cn(
        "border-border bg-card/60 space-y-5 border-y px-4 py-6 sm:px-6",
        className,
      )}
    >
      <EmptyState
        {...props}
        icon={
          <span className="bg-secondary text-foreground inline-grid size-11 place-items-center rounded-lg [&_svg]:size-5!">
            {icon ?? <Inbox />}
          </span>
        }
        className="items-start p-0 text-left [&_[data-slot=button]]:min-h-11 sm:[&_[data-slot=button]]:min-h-9 [&_p:first-child]:text-base [&_p:first-child]:font-semibold"
      />
      {preview && (
        <figure aria-hidden="true" inert className="space-y-2">
          <figcaption className="text-muted-foreground text-xs">
            {t("preview")}
          </figcaption>
          <div className="opacity-55">{preview}</div>
        </figure>
      )}
    </div>
  );
}

export function ExtraLoading({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={cn("space-y-3", className)}
    >
      <Skeleton className="h-16" />
      <Skeleton className="h-36" />
    </div>
  );
}
