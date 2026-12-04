import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { ClearIntent } from "./clear-intent";

it("removes only the sign-in intent from the address", () => {
  window.history.replaceState(
    null,
    "",
    "/en/portfolio?hire=1&page=2&ask=a&add=1",
  );
  render(<ClearIntent />);
  expect(window.location.search).toBe("?hire=1&page=2");
});
