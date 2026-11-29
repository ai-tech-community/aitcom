import { cn } from "@/lib/utils";

interface HeroTitleProps {
  title: string;
  tagline: string;
  redesigned?: boolean;
}

/**
 * Homepage headline: the display-size name (DESIGN.md display, capped at
 * 3.5rem) with the tagline as its subheading, grouped in an <hgroup>.
 */
export function HeroTitle({
  title,
  tagline,
  redesigned = false,
}: HeroTitleProps) {
  return (
    <hgroup>
      <h1
        className={cn(
          "text-[clamp(2rem,5vw,3.5rem)] leading-[1.05] font-semibold tracking-[-0.02em] text-balance",
          redesigned &&
            "text-[clamp(2rem,5vw,3.5rem)] leading-[1.05] tracking-[-0.04em]",
        )}
      >
        {title}
      </h1>
      <p className="text-foreground mt-3 text-xl leading-snug tracking-[-0.01em] text-pretty sm:text-2xl">
        {tagline}
      </p>
    </hgroup>
  );
}
