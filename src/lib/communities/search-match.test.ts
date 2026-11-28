import { expect, it } from "vitest";
import { matchingExcerpt, searchMatchPattern } from "./search-match";

it("highlights case-insensitive terms and treats punctuation literally", () => {
  const matches = [
    ..."A C++ REPAIR differs from a C repair.".matchAll(
      searchMatchPattern("c++ repair")!,
    ),
  ];
  expect(matches.map(([match]) => match)).toEqual(["C++", "REPAIR", "repair"]);
});

it("returns the matching sentence without a leading cut marker", () => {
  const excerpt = matchingExcerpt(
    "First, put down your tools. Check that the repair is stable before you leave. Take another photo.",
    "repair",
  );
  expect(excerpt).toBe("Check that the repair is stable before you leave.");
});

it("keeps the match on a word boundary without Intl.Segmenter", () => {
  const segmenter = Intl.Segmenter;
  try {
    Object.defineProperty(Intl, "Segmenter", { value: undefined });
    expect(
      matchingExcerpt(
        "First put down all your tools. Check that the repair is stable before you leave.",
        "repair",
        28,
      ),
    ).toBe("that the repair is stable…");
  } finally {
    Object.defineProperty(Intl, "Segmenter", { value: segmenter });
  }
});
