import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";
import { SiteShellContext } from "@/components/shells/site-shell-context";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";

import { StartupsJobsFilters } from "./startups-jobs-filters";
import { parseStartupJobsQuery } from "@/lib/investigations/startup-roles";

const replace = vi.fn();

vi.mock("@/i18n/navigation", () => ({
  usePathname: () => "/jobs",
  useRouter: () => ({ replace }),
}));

const LABELS = {
  search: "Search roles…",
  company: "Filter by company",
  companyAll: "All companies",
  location: "Filter by location",
  locationAll: "All locations",
  locationRemote: "Remote",
  workType: "Filter by work type",
  workTypeAll: "All work types",
  ai: "Filter by AI",
  aiAll: "All roles",
  aiYes: "AI roles",
  aiNo: "Not AI",
  sortMatch: "Best match",
  sortRole: "Role A–Z",
  sortCompany: "Company A–Z",
  sortLocation: "Location A–Z",
  filters: "Filters",
  remoteToggle: "Remote",
  tryLabel: "Try:",
  results: "3 open roles",
  clear: "Clear",
};

function renderFilters(raw: Record<string, string> = {}, redesigned = false) {
  const filters = (query: Record<string, string>) => (
    <NextIntlClientProvider locale="en" messages={en}>
      <SiteShellContext.Provider
        value={redesigned ? { shell: "hub", community: false } : null}
      >
        <StartupsJobsFilters
          query={parseStartupJobsQuery(query)}
          locale="en"
          companies={[]}
          locations={[]}
          workTypes={[]}
          labels={LABELS}
          totals={{ roles: 1, companies: 1 }}
        />
      </SiteShellContext.Provider>
    </NextIntlClientProvider>
  );
  const view = render(filters(raw));
  return {
    update: (query: Record<string, string>) => view.rerender(filters(query)),
  };
}

describe("StartupsJobsFilters search box", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    replace.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("offers an AI filter that writes ?ai=1", () => {
    renderFilters();
    expect(screen.getByLabelText(LABELS.ai)).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: LABELS.ai })).toHaveTextContent(
      LABELS.aiAll,
    );
  });

  it("shows each keystroke at once and searches once typing pauses", () => {
    renderFilters();
    const box = screen.getByLabelText(LABELS.search);

    for (const value of ["e", "en", "eng", "engineer"]) {
      fireEvent.change(box, { target: { value } });
      expect(box).toHaveValue(value);
    }
    expect(replace).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/jobs?q=engineer", {
      scroll: false,
    });
  });

  it("keeps a filter picked while a search is still pending", () => {
    renderFilters();
    fireEvent.change(screen.getByLabelText(LABELS.search), {
      target: { value: "eng" },
    });
    fireEvent.click(screen.getByRole("button", { name: LABELS.remoteToggle }));

    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenLastCalledWith("/jobs?q=eng&location=remote", {
      scroll: false,
    });

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("keeps a trailing space when the trimmed search comes back", () => {
    const { update } = renderFilters();
    const box = screen.getByLabelText(LABELS.search);
    fireEvent.change(box, { target: { value: "senior " } });
    act(() => {
      vi.advanceTimersByTime(300);
    });

    update({ q: "senior" });
    expect(box).toHaveValue("senior ");
  });

  it("searches a quick-search chip at once and drops a pending search", () => {
    renderFilters();
    fireEvent.change(screen.getByLabelText(LABELS.search), {
      target: { value: "des" },
    });
    // The chips hide while the box has text; clear it to bring them back.
    fireEvent.change(screen.getByLabelText(LABELS.search), {
      target: { value: "" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Research" }));

    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/jobs?q=Research", { scroll: false });
    expect(screen.getByLabelText(LABELS.search)).toHaveValue("Research");

    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(replace).toHaveBeenCalledTimes(1);
  });

  it("keeps a picked order while typing a search", () => {
    renderFilters({ sort: "role" });
    fireEvent.change(screen.getByLabelText(LABELS.search), {
      target: { value: "engineer" },
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(replace).toHaveBeenLastCalledWith("/jobs?q=engineer&sort=role", {
      scroll: false,
    });
  });

  it("goes back to company A–Z when a best-match search is cleared", () => {
    renderFilters({ q: "engineer" });
    fireEvent.change(screen.getByLabelText(LABELS.search), {
      target: { value: "" },
    });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(replace).toHaveBeenLastCalledWith("/jobs", { scroll: false });
  });

  it("keeps a picked order when the search is cleared", () => {
    renderFilters({ q: "engineer", sort: "role" });
    fireEvent.click(screen.getByRole("button", { name: LABELS.clear }));
    expect(replace).toHaveBeenLastCalledWith("/jobs?sort=role", {
      scroll: false,
    });
  });
});

it("opens the compact Jobs filters and applies the original Remote URL", () => {
  replace.mockClear();
  renderFilters({}, true);
  const [trigger] = screen.getAllByRole("button", { name: "Filters" });
  const panel = document.getElementById(
    trigger!.getAttribute("aria-controls")!,
  );
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  expect(panel).toHaveAttribute("hidden");
  expect(screen.getByRole("status")).toHaveTextContent(
    "1 open role at 1 company",
  );
  fireEvent.click(trigger!);
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(panel).not.toHaveAttribute("hidden");
  fireEvent.click(screen.getByRole("button", { name: LABELS.remoteToggle }));
  expect(replace).toHaveBeenCalledWith("/jobs?location=remote", {
    scroll: false,
  });
});

it("opens a filtered Jobs URL with removable chips for the active filters and search", () => {
  replace.mockClear();
  renderFilters(
    { q: "engineer", location: "remote", sort: "role", page: "2" },
    true,
  );
  const [trigger] = screen.getAllByRole("button", {
    name: "Filters (1 active)",
  });
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(
    screen.getByRole("combobox", { name: LABELS.location }),
  ).toHaveTextContent("Remote");
  const chips = within(screen.getByRole("list", { name: "Applied filters" }));
  expect(
    chips.getByRole("button", { name: "Remove Search: engineer" }),
  ).toBeVisible();
  fireEvent.click(
    chips.getByRole("button", { name: "Remove Filter by location: Remote" }),
  );
  expect(replace).toHaveBeenCalledExactlyOnceWith(
    "/jobs?q=engineer&sort=role",
    { scroll: false },
  );
});

it("opens the Jobs filter panel for a search-only URL", () => {
  renderFilters({ q: "engineer" }, true);
  const [trigger] = screen.getAllByRole("button", { name: "Filters" });
  expect(trigger).toHaveAttribute("aria-expanded", "true");
});

it("stages the Remote shortcut in the sheet and applies the same URL once", () => {
  replace.mockClear();
  renderFilters({ sort: "role", page: "2" }, true);
  const [, mobile] = screen.getAllByRole("button", { name: "Filters" });
  fireEvent.click(mobile!);
  const sheet = within(screen.getByRole("dialog", { name: "Filters" }));
  fireEvent.click(sheet.getByRole("button", { name: LABELS.remoteToggle }));
  expect(
    sheet.getByRole("button", { name: LABELS.remoteToggle }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(replace).not.toHaveBeenCalled();
  fireEvent.click(sheet.getByRole("button", { name: "Apply" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(replace).toHaveBeenCalledExactlyOnceWith(
    "/jobs?location=remote&sort=role",
    { scroll: false },
  );
});
