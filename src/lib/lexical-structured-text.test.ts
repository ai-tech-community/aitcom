import { expect, it } from "vitest";

import { lexicalStructuredText } from "./lexical-text";

const text = (value: string) => ({ type: "text", text: value });
const item = (...children: object[]) => ({ type: "listitem", children });
const state = {
  root: {
    children: [
      {
        type: "paragraph",
        children: [text("a"), { type: "linebreak" }, text("b")],
      },
      {
        type: "list",
        children: [
          item(text("18:00 Doors")),
          item({ type: "list", children: [item(text("Coffee"))] }),
        ],
      },
      {
        type: "paragraph",
        children: [
          {
            type: "link",
            fields: { url: "https://x.example" },
            children: [text("Site")],
          },
        ],
      },
    ],
  },
};
const expected =
  "a\nb\n\n- 18:00 Doors\n  - Coffee\n\nSite (https://x.example)";

it("keeps lines, lists and link addresses", () => {
  expect(lexicalStructuredText(state)).toBe(expected);
});

it("reads content stored as a JSON string", () => {
  expect(lexicalStructuredText(JSON.stringify(state))).toBe(expected);
  expect(lexicalStructuredText(null)).toBe("");
});
