import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { TableScrollArea } from "./table";

describe("TableScrollArea", () => {
  it("contains screen-reader-only labels, so they cannot widen the page", () => {
    const { container } = render(
      <TableScrollArea>
        <table />
      </TableScrollArea>,
    );
    expect(container.firstChild).toHaveClass("relative", "overflow-x-auto");
  });

  it("is a focusable region when labelled, so a keyboard can scroll it", () => {
    render(<TableScrollArea label="Collected jobs" />);
    expect(
      screen.getByRole("region", { name: "Collected jobs" }),
    ).toHaveAttribute("tabindex", "0");
  });

  it("adds no landmark or tab stop without a label", () => {
    render(<TableScrollArea data-testid="area" />);
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.getByTestId("area")).not.toHaveAttribute("tabindex");
  });
});
