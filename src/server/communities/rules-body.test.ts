import { describe, expect, it } from "vitest";

import { heading, lexical, text } from "@/server/challenge-engine/lexical";
import { ruleLexicalToText, ruleTextToLexical } from "./rules-body";

describe("ruleTextToLexical", () => {
  it("stores plain rule text as a Lexical document", () => {
    const state = ruleTextToLexical("Be kind.\n\n- No spam\n- No ads");
    expect(state.root.type).toBe("root");
    expect(state.root.children).toEqual([
      expect.objectContaining({ type: "paragraph" }),
      expect.objectContaining({ type: "list", listType: "bullet" }),
    ]);
  });
});

describe("ruleLexicalToText", () => {
  it("gives back the text the form saved", () => {
    const source = "Be **kind**.\n\n- No spam\n- No ads";
    expect(ruleLexicalToText(ruleTextToLexical(source))).toBe(source);
  });

  it("keeps the words of richer content instead of an empty box", () => {
    const state = lexical(heading("h2", text("Respect")));
    expect(ruleLexicalToText(state)).toBe("Respect");
  });

  it("reads content stored as a JSON string or as legacy plain text", () => {
    const state = ruleTextToLexical("Be kind.");
    expect(ruleLexicalToText(JSON.stringify(state))).toBe("Be kind.");
    expect(ruleLexicalToText("  Old text  ")).toBe("Old text");
    expect(ruleLexicalToText(null)).toBe("");
  });
});
