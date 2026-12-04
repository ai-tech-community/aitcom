// @vitest-environment node
import { expect, it } from "vitest";

import { portfolioIntentParams, readPortfolioIntent } from "./portfolio-routes";

it("reads back every intent it writes", () => {
  for (const intent of [{}, { ask: "piece" }, { add: true }]) {
    expect(readPortfolioIntent(portfolioIntentParams(intent))).toEqual(intent);
  }
});

it("ignores malformed intents", () => {
  expect(readPortfolioIntent({ ask: ["a", "b"], add: "yes" })).toEqual({});
});
