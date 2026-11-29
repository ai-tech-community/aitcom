import Image from "next/image";
import type { ReactNode, Ref } from "react";
import { PageMain } from "@/components/page-main";
import { SectionLabel } from "@/components/ui/section-label";
import { cn } from "@/lib/utils";

/** A quiet form column with an optional companion panel. */
export function EntryFrame({
  label,
  title,
  description,
  titleRef,
  illustrated = false,
  illustration,
  alignContentTop = false,
  children,
}: {
  label: string;
  title: ReactNode;
  description?: ReactNode;
  titleRef?: Ref<HTMLHeadingElement>;
  illustrated?: boolean;
  illustration?: ReactNode;
  alignContentTop?: boolean;
  children?: ReactNode;
}) {
  return (
    <PageMain
      className={cn(
        "hub-page-column mx-auto grid w-full max-w-6xl items-center px-5 py-8 sm:px-8 sm:py-12",
        (illustrated || illustration) && "lg:grid-cols-2 lg:gap-16 lg:py-8",
      )}
    >
      <div
        className={cn(
          "hub:mx-0 mx-auto w-full max-w-[26rem]",
          alignContentTop && "self-start",
        )}
      >
        <header className="mb-6 space-y-3">
          <SectionLabel as="p">{label}</SectionLabel>
          <h1
            ref={titleRef}
            tabIndex={titleRef ? -1 : undefined}
            className="focus-visible:ring-ring text-foreground rounded-sm text-3xl leading-tight font-semibold tracking-tight text-balance wrap-break-word focus-visible:ring-2 focus-visible:outline-none sm:text-4xl"
          >
            {title}
          </h1>
          {description && (
            <p className="text-muted-foreground text-sm leading-relaxed text-pretty wrap-break-word sm:text-base">
              {description}
            </p>
          )}
        </header>
        <div className="space-y-4">{children}</div>
      </div>
      {illustration ?? (illustrated && <TownSquareEntryArt />)}
    </PageMain>
  );
}

export function TownSquareEntryArt() {
  return (
    <div
      aria-hidden="true"
      className="border-border bg-muted dark:bg-card hidden aspect-square max-h-[36rem] w-full items-center justify-center overflow-hidden rounded-lg border p-8 lg:flex"
    >
      <Image
        src="/images/isometric-illustrated-town-square.png"
        width={1024}
        height={1024}
        sizes="(min-width: 1024px) 480px, 0px"
        alt=""
        className="h-auto w-full"
      />
    </div>
  );
}
