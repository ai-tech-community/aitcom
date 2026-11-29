import { fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { renderToString } from "react-dom/server";
import { expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { SiteShellContext } from "@/components/shells/site-shell-context";
import { parseNewsTableQuery } from "@/lib/news/table-query";
import { NewsTableBrowser } from "./news-table-browser";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({
  Link: "a",
  useRouter: () => ({ push }),
}));

function archive() {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <SiteShellContext.Provider value={{ shell: "hub", community: false }}>
        <NewsTableBrowser
          query={parseNewsTableQuery({
            source: "example",
            sort: "title",
            story: "linked",
            page: "2",
          })}
          sources={[{ value: "example", label: "Example source" }]}
          companies={[]}
          writers={[]}
          resultCount="1"
          loadingLabel="Loading"
          filtersLabel="Active filters"
          filtersToggleLabel="Toggle filters"
          filtersButtonLabel="Filters"
          chips={[
            {
              id: "source",
              label: "Example source",
              clearLabel: "Remove source",
              href: "/news?sort=title&story=linked",
            },
          ]}
          clearHref="/news"
          filtered
          clearLabel="Clear"
          applyLabel="Apply"
          labels={{
            search: "Search archive",
            searchPlaceholder: "Search news",
            type: "Type",
            typeAll: "All types",
            typeVerified: "Verified",
            typeRumor: "Rumor",
            source: "Source",
            sourceAll: "All sources",
            company: "Company",
            companyAll: "All companies",
            writer: "Writer",
            writerAll: "All writers",
            sector: "Sector",
            sectorAll: "All sectors",
            sort: "Sort",
            sortDate: "Date",
            sortTitle: "Title",
            sortSource: "Source",
          }}
        >
          <div>Results</div>
        </NewsTableBrowser>
      </SiteShellContext.Provider>
    </NextIntlClientProvider>
  );
}

it("provides a labelled GET fallback with the linked story and all filter fields", () => {
  const html = renderToString(archive());
  const fallback = /<noscript>(.*?)<\/noscript>/.exec(html)?.[1];
  expect(fallback).toContain('method="get"');
  for (const field of [
    "q",
    "type",
    "source",
    "company",
    "writer",
    "sector",
    "sort",
    "story",
  ]) {
    expect(fallback).toContain(`name="${field}"`);
  }
});

it("shows design-system filters and clears the source through the existing archive URL", () => {
  push.mockClear();
  render(archive());
  const [desktop] = screen.getAllByRole("button", {
    name: "Filters (1 active)",
  });
  expect(desktop).toHaveAttribute("aria-expanded", "true");
  const panel = within(
    document.querySelector<HTMLElement>("[data-hub-filter-panel]")!,
  );
  expect(panel.getByRole("combobox", { name: "Source" })).toHaveTextContent(
    "Example source",
  );
  fireEvent.click(panel.getByRole("button", { name: "Clear all" }));
  expect(push).toHaveBeenCalledExactlyOnceWith("/news?sort=title&story=linked");
});
