import { fireEvent, render, screen } from "@testing-library/react";
import Link from "next/link";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ShellMain } from "@/components/page-main";
import {
  HubExtrasFrame,
  HubExtrasHeading,
  HubExtrasVerification,
} from "./hub-extras-frame";

const shell = vi.hoisted(() => ({
  current: null as "hub" | "community" | null,
}));

vi.mock("@/components/shells/site-shell-context", () => ({
  useSiteShell: () => shell.current,
}));

beforeEach(() => {
  shell.current = null;
});

describe("Hub extras frame", () => {
  it("renders the original heading and wrapper with the flag off", () => {
    render(
      <HubExtrasFrame className="legacy-page">
        <HubExtrasHeading
          title="Hub heading"
          legacy={<h1>Original heading</h1>}
        />
      </HubExtrasFrame>,
    );

    const original = screen.getByRole("heading", { name: "Original heading" });
    expect(original.parentElement).toHaveClass("legacy-page", { exact: true });
    expect(original.parentElement).not.toHaveAttribute("data-hub-extras");
    expect(screen.queryByText("Hub heading")).not.toBeInTheDocument();
  });

  it("uses a single main and runs the existing action inside the Hub frame", () => {
    shell.current = "hub";
    const onAction = vi.fn();
    render(
      <ShellMain>
        <HubExtrasFrame as="page" width="reading">
          <HubExtrasHeading
            title="Projects"
            description="See what members are building."
            actions={<button onClick={onAction}>Add project</button>}
          />
        </HubExtrasFrame>
      </ShellMain>,
    );

    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("main").firstElementChild).toHaveAttribute(
      "data-hub-extras",
      "reading",
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Projects",
    );
    expect(screen.getByText("See what members are building.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Add project" }));
    expect(onAction).toHaveBeenCalledOnce();
  });

  it("keeps the extras header out of a community shell", () => {
    shell.current = "community";
    render(
      <HubExtrasHeading title="Hub tools" legacy={<h2>Community tools</h2>} />,
    );
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
      "Community tools",
    );
    expect(screen.queryByText("Hub tools")).not.toBeInTheDocument();
  });
});

it("keeps the verification copy and original method reachable from the summary", () => {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <HubExtrasVerification kind="jobs">
        <Link href="/startups">Startup directory</Link>
      </HubExtrasVerification>
    </NextIntlClientProvider>,
  );

  const summary = screen.getByText("How we verify");
  expect(summary.tagName).toBe("SUMMARY");
  const disclosure = summary.closest("details")!;
  expect(disclosure).not.toHaveAttribute("open");
  fireEvent.click(summary);
  expect(disclosure).toHaveAttribute("open");
  expect(
    screen.getByRole("link", { name: "Startup directory" }),
  ).toHaveAttribute("href", "/startups");
});
