import type { ReactNode } from "react";
import { MoreLink } from "@/components/ui/more-link";
import { cn } from "@/lib/utils";

const layouts = {
  inline: "items-end gap-x-8 sm:grid-cols-[minmax(0,1fr)_auto]",
  stacked: "justify-items-start",
  centered: "justify-items-center text-center",
  rail: "content-start justify-items-start",
};

type LandingSectionHeadingProps = {
  id: string;
  layout?: keyof typeof layouts;
  title: string;
  intro: string;
  links: readonly { href: string; label: string }[];
};

export function LandingSectionHeading({
  id,
  title,
  intro,
  links,
  layout = "inline",
}: LandingSectionHeadingProps) {
  return (
    <div className={cn("grid min-w-0", layouts[layout])}>
      <div className="min-w-0">
        <h2
          id={id}
          className="text-3xl leading-[1.08] font-semibold tracking-[-0.035em] text-balance wrap-anywhere sm:text-5xl"
        >
          {title}
        </h2>
        <p className="text-muted-foreground mt-3 max-w-[43ch] text-base leading-relaxed text-pretty sm:mt-4">
          {intro}
        </p>
      </div>
      <div
        className={cn(
          "mt-1 flex flex-wrap items-center gap-x-5",
          layout === "inline" && "sm:justify-end",
          layout === "centered" && "justify-center",
        )}
      >
        {links.map(({ href, label }) => (
          <MoreLink
            key={href}
            href={href}
            className="text-foreground min-h-11 font-sans text-sm font-medium tracking-normal hover:underline"
          >
            {label}
          </MoreLink>
        ))}
      </div>
    </div>
  );
}

export function LandingSection({
  id,
  layout = "inline",
  children,
  ...heading
}: LandingSectionHeadingProps & { children: ReactNode }) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      id={id}
      data-section={id}
      className="border-border border-t"
    >
      <div
        className={cn(
          "landing-width grid min-w-0 gap-7 py-12 sm:gap-9 sm:py-18",
          layout === "rail" &&
            "lg:grid-cols-[minmax(0,1fr)_minmax(0,2.7fr)] lg:gap-10",
        )}
      >
        <LandingSectionHeading
          id={`${id}-title`}
          layout={layout}
          {...heading}
        />
        <div className="min-w-0">{children}</div>
      </div>
    </section>
  );
}
