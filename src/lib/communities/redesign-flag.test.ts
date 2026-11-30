import { expect, it } from "vitest";
import { isOpenCommunitiesEnabled } from "./redesign-flag";

it("selects the new community UI without deployment configuration", () => {
  expect(isOpenCommunitiesEnabled()).toBe(true);
});
