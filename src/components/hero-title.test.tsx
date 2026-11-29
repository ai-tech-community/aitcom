import { render, screen } from "@testing-library/react";
import { twMerge } from "tailwind-merge";
import { describe, expect, it } from "vitest";
import { HeroTitle } from "./hero-title";

describe("HeroTitle", () => {
  it.each([false, true])(
    "preserves the display ceiling and leading after merging (redesign=%s)",
    (redesigned) => {
      render(
        <HeroTitle
          title="AIT Community"
          tagline="Meet the community"
          redesigned={redesigned}
        />,
      );
      const title = screen.getByRole("heading", { level: 1 });
      expect(twMerge(title.className).split(" ")).toEqual(
        expect.arrayContaining([
          "text-[clamp(2rem,5vw,3.5rem)]",
          "leading-[1.05]",
        ]),
      );
    },
  );
});
