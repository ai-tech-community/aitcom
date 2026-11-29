import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { Link } from "@/i18n/navigation";
import en from "../../messages/en.json";
import nl from "../../messages/nl.json";

const replace = vi.hoisted(() => vi.fn());

vi.mock("@/i18n/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ replace }),
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { Footer } from "./footer";

function renderIn(locale: "en" | "nl" = "en", hub = false, landing = false) {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? en : nl}
    >
      <Footer
        hub={hub}
        guides={landing ? <Link href="/join">Getting started</Link> : undefined}
        disclosure={
          landing ? <button type="button">Terminal</button> : undefined
        }
      />
    </NextIntlClientProvider>,
  );
}

function openColumn(label: string) {
  const summary = screen.getByText(label, { selector: "summary" });
  const details = summary.closest("details")!;
  expect(details).not.toHaveAttribute("open");
  fireEvent.click(summary);
  expect(details).toHaveAttribute("open");
  return details;
}

/** A neutral OKLCH token's lightness, read from a theme block of globals.css. */
function lightness(block: string, token: string): number {
  const match = new RegExp(`--${token}:\\s*oklch\\(([\\d.]+) 0 0\\)`).exec(
    block,
  );
  if (!match) throw new Error(`--${token} is not a neutral oklch()`);
  return Number(match[1]);
}

/**
 * WCAG contrast of two neutral OKLCH greys. For a grey, OKLab's l, m and s
 * are all L³, so the relative luminance is exactly L³.
 */
function contrast(a: number, b: number): number {
  const [hi, lo] = [a ** 3, b ** 3].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe("Footer", () => {
  it("uses the dark token set in both themes", () => {
    renderIn();
    const footer = screen.getByRole("contentinfo");
    expect(footer.className).toMatch(/(^|\s)dark(\s|$)/);
    expect(footer.className).toMatch(/\bbg-background\b/);
    // Separated from a dark page by the dark --card surface and a border.
    expect(footer.className).toMatch(/\bdark:bg-card\b/);
    expect(footer.className).toMatch(/\bborder-t\b/);
    // No inverted tokens: they flipped the footer to near-white in dark mode.
    expect(footer.className).not.toMatch(
      /\bbg-foreground\b|\btext-background\b/,
    );
  });

  it("keeps muted footer text at 4.5:1 or more", () => {
    const css = readFileSync(
      join(process.cwd(), "src/styles/globals.css"),
      "utf8",
    );
    const dark = /\.dark\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    const ratio = contrast(
      lightness(dark, "muted-foreground"),
      lightness(dark, "background"),
    );
    expect(ratio).toBeGreaterThanOrEqual(4.5);
    // On a dark page the footer steps up to --card; still readable.
    expect(
      contrast(lightness(dark, "muted-foreground"), lightness(dark, "card")),
    ).toBeGreaterThanOrEqual(4.5);
    expect(lightness(dark, "card")).toBeGreaterThan(
      lightness(dark, "background"),
    );
    // The old pairing (light muted grey on ink) was below the bar.
    const root = /:root\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(
      contrast(
        lightness(root, "muted-foreground"),
        lightness(root, "foreground"),
      ),
    ).toBeLessThan(4.5);
  });

  it("labels its columns with h2s that name their nav landmarks", () => {
    const { container } = renderIn();
    expect(container.querySelector("h3, h4, h5, h6")).toBeNull();
    const footer = screen.getByRole("contentinfo");
    const headings = within(footer).getAllByRole("heading", { level: 2 });
    expect(headings.map((h) => h.textContent)).toEqual([
      `/ ${en.footer.navigation}`,
      `/ ${en.footer.connect}`,
      `/ ${en.footer.legal}`,
    ]);
    for (const name of [
      en.footer.navigation,
      en.footer.connect,
      en.footer.legal,
    ]) {
      expect(
        within(footer).getByRole("navigation", { name }),
      ).toBeInTheDocument();
    }
  });

  it("names the landmarks in Dutch on /nl", () => {
    renderIn("nl");
    expect(
      screen.getByRole("navigation", { name: nl.footer.legal }),
    ).toBeInTheDocument();
  });

  it("keeps every legacy destination in the full-width landing footer", () => {
    const legacy = renderIn();
    const before = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    legacy.unmount();

    renderIn("en", true, true);
    const footer = screen.getByRole("contentinfo");
    expect(
      Array.from(footer.querySelectorAll("a[href]"), (link) =>
        link.getAttribute("href"),
      ),
    ).toEqual(expect.arrayContaining(before));
    expect(
      footer.querySelectorAll('a[href="https://github.com/ai-tech-community"]'),
    ).toHaveLength(1);
  });

  it("names each landing link group", () => {
    renderIn("en", true, true);
    const expected = [
      [en.redesign.landing.footer.discover, "/communities"],
      [en.redesign.landing.footer.read, "/blog"],
      [en.redesign.landing.footer.work, "/jobs"],
      [en.footer.legal, "/security"],
      [en.footer.connect, "https://github.com/ai-tech-community"],
    ] as const;
    for (const [name, href] of expected) {
      const column = openColumn(name);
      const group = within(within(column).getByRole("navigation", { name }));
      expect(
        group.getAllByRole("link").map((link) => link.getAttribute("href")),
      ).toContain(href);
    }
  });

  it("switches locale through the existing router while preserving the query and anchor", () => {
    renderIn("en", true);
    const language = screen.getByRole("combobox", { name: en.language.label });
    const initialUrl = window.location.href;
    window.history.replaceState({}, "", "/en?ref=home#upcoming-events");
    try {
      expect(language).toHaveAttribute("data-slot", "select-trigger");
      fireEvent.keyDown(language, { key: "Enter" });
      expect(
        screen.getAllByRole("option").map((option) => option.textContent),
      ).toEqual(["English", "Nederlands", "Français"]);
      fireEvent.click(screen.getByRole("option", { name: "Français" }));
      expect(replace).toHaveBeenCalledWith("/?ref=home#upcoming-events", {
        locale: "fr",
      });
    } finally {
      window.history.replaceState({}, "", initialUrl);
    }
  });

  it("starts the landing phone disclosures closed and exposes Connect links when opened", () => {
    renderIn("en", true, true);
    const connect = openColumn(en.footer.connect);
    expect(
      within(connect).getByRole("link", { name: en.footer.github }),
    ).toHaveAttribute("href", "https://github.com/ai-tech-community");
    const footer = screen.getByRole("contentinfo");
    expect(
      within(footer).getAllByRole("button", { name: "Terminal", hidden: true }),
    ).toHaveLength(1);
    fireEvent.click(
      within(connect).getByText(en.footer.connect, { selector: "summary" }),
    );
    expect(connect).not.toHaveAttribute("open");
  });

  it("uses the same text link treatment in Discover and Connect on the landing", () => {
    renderIn("en", true, true);
    const discover = within(openColumn(en.redesign.landing.footer.discover));
    const connect = within(openColumn(en.footer.connect));
    const linkClass = discover.getByRole("link", {
      name: en.nav.home,
    }).className;
    const socials = connect.getAllByRole("link");
    expect(socials).toHaveLength(4);
    for (const link of socials) {
      expect(link.className).toBe(linkClass);
      expect(link.querySelector("svg")).toBeNull();
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("links sourced jobs and startups by their nav names in every footer", () => {
    for (const [hub, landing] of [
      [false, false],
      [true, false],
      [true, true],
    ] as const) {
      const view = renderIn("en", hub, landing);
      const footer = screen.getByRole("contentinfo");
      expect(
        within(footer).getByRole("link", { name: en.nav.jobs }),
      ).toHaveAttribute("href", "/jobs");
      expect(
        within(footer).getByRole("link", { name: en.nav.startups }),
      ).toHaveAttribute("href", "/startups");
      view.unmount();
    }
  });

  it("links to sponsors from the footer", () => {
    const english = renderIn();
    expect(screen.getByRole("link", { name: en.nav.sponsors })).toHaveAttribute(
      "href",
      "/sponsors",
    );
    english.unmount();
    renderIn("nl");
    expect(screen.getByRole("link", { name: nl.nav.sponsors })).toHaveAttribute(
      "href",
      "/sponsors",
    );
  });
});
