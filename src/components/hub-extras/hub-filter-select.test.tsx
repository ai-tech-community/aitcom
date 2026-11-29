import { fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HubFilterSelect } from "./hub-filter-select";

const options = [
  { value: "", label: "Any source" },
  { value: "primary", label: "Primary source" },
];

describe("HubFilterSelect", () => {
  it("server-renders selected text and an accessible control name", () => {
    const html = renderToString(
      <HubFilterSelect
        label="Source"
        value=""
        options={options}
        onChange={vi.fn()}
      />,
    );
    expect(html).toMatch(/<label for="[^"]+"[^>]*>Source<\/label>/);
    expect(html).toContain(">Any source</span>");
  });

  it("applies the original filter value when selecting the reset option", () => {
    const onChange = vi.fn();
    render(
      <HubFilterSelect
        label="Source"
        value="primary"
        options={options}
        onChange={onChange}
      />,
    );
    expect(screen.getByText("Source")).toBeVisible();
    const trigger = screen.getByRole("combobox", { name: "Source" });
    expect(trigger).toHaveTextContent("Primary source");
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.click(screen.getByRole("option", { name: "Any source" }));
    expect(onChange).toHaveBeenCalledWith("");
  });
});
