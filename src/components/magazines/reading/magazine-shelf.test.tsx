// A magazine's shelf: who makes it, then every issue the viewer may read.
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
const redesign = vi.hoisted(() => vi.fn(() => false));
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: redesign,
}));
beforeEach(() => redesign.mockReturnValue(false));

vi.mock("./subscribe-button", () => ({
  SubscribeButton: ({
    magazineSlug,
    magazineName,
  }: {
    magazineSlug: string;
    magazineName: string;
  }) => (
    <div data-testid="subscribe" data-slug={magazineSlug}>
      {magazineName}
    </div>
  ),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: React.ComponentProps<"a">) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { issueCard, shelfData } from "../test-fixtures";
import { renderWithIntl } from "../test-intl";

import { MagazineShelf } from "./magazine-shelf";

function issueList() {
  return within(screen.getByRole("region", { name: /Issues/ })).getAllByRole(
    "listitem",
  );
}

describe("MagazineShelf", () => {
  it("typesets the publication, title and edition when an issue has no photo", () => {
    redesign.mockReturnValue(true);
    renderWithIntl(
      <MagazineShelf
        data={shelfData({ issues: [issueCard({ coverImageUrl: null })] })}
      />,
    );
    const art = issueList()[0]?.querySelector('[aria-hidden="true"]');
    expect(art).toHaveTextContent("Agents Weekly");
    expect(art).toHaveTextContent("Issue 04");
    expect(art).toHaveTextContent(issueCard().title);
  });
  it("shows the magazine cover and logo alt text", () => {
    renderWithIntl(
      <MagazineShelf
        data={shelfData({
          magazine: {
            ...shelfData().magazine,
            logoUrl: "https://cdn.example.test/logo.png",
            logoAlt: "Town press",
            coverImageUrl: "https://cdn.example.test/masthead.png",
            coverAlt: "October masthead",
          },
          issues: [
            issueCard({
              coverImageUrl: "https://cdn.example.test/issue.png",
              coverAlt: "Issue breakfast",
            }),
          ],
        })}
      />,
    );
    expect(document.querySelectorAll("header img")).toHaveLength(2);
    expect(
      document.querySelectorAll(
        'img[src="https://cdn.example.test/issue.png"]',
      ),
    ).toHaveLength(1);
    expect(document.querySelector("[data-magazine-logo]")).toHaveAttribute(
      "alt",
      "Town press",
    );
    expect(document.querySelector("[data-magazine-cover]")).toHaveAttribute(
      "alt",
      "October masthead",
    );
    expect(
      screen.getByRole("img", { name: "Issue breakfast" }),
    ).toHaveAttribute("src", "https://cdn.example.test/issue.png");
  });

  it("uses a text masthead when only an issue has artwork", () => {
    renderWithIntl(
      <MagazineShelf
        data={shelfData({
          magazine: {
            ...shelfData().magazine,
            coverImageUrl: null,
            logoUrl: null,
          },
          issues: [
            issueCard({ coverImageUrl: "https://cdn.example.test/issue.png" }),
          ],
        })}
      />,
    );
    expect(document.querySelector("header img")).toBeNull();
    expect(
      screen.getByRole("link", { name: "Read the latest issue" }),
    ).toHaveAttribute("href", "/magazines/agents-weekly/issue-4");
  });

  it("labels a preview issue 'Members read in full'", () => {
    renderWithIntl(
      <MagazineShelf
        data={shelfData({
          issues: [
            issueCard({
              visibility: "public",
              effectiveVisibility: "teaser",
              outsiderReach: "teaser",
            }),
          ],
        })}
      />,
    );
    expect(
      within(issueList()[0]!).getByText("Members read in full"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Members only")).toBeNull();
  });

  it("offers to subscribe beside the topics", () => {
    renderWithIntl(
      <MagazineShelf data={shelfData({ viewerIsEditor: true })} />,
    );
    const subscribe = screen.getByTestId("subscribe");
    expect(subscribe).toHaveAttribute("data-slug", "agents-weekly");
    expect(subscribe).toHaveTextContent("Agents Weekly");
    const actions = subscribe.parentElement!;
    expect(
      within(actions).getByRole("list", { name: "Topics" }),
    ).toBeInTheDocument();
    const manage = within(actions).getByRole("link", {
      name: "Manage magazine",
    });
    expect(
      subscribe.compareDocumentPosition(manage) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("shows the magazine, its community and its topics", () => {
    renderWithIntl(<MagazineShelf data={shelfData()} />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Agents Weekly" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Amsterdam AI Builders" }),
    ).toHaveAttribute("href", "/communities/amsterdam-ai");
    expect(
      screen.getByText("A monthly magazine about agents that work."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "agents" })).toHaveAttribute(
      "href",
      "/magazines?topic=agents",
    );
  });

  it("marks members-only issues for members", () => {
    renderWithIntl(<MagazineShelf data={shelfData()} />);
    const [membersOnly, open] = issueList();
    expect(within(membersOnly!).getByText("Members only")).toBeInTheDocument();
    expect(within(open!).queryByText("Members only")).toBeNull();
  });

  it("keys the badge off the effective visibility, not the stored one", () => {
    // An unconfirmed public issue in an unlisted community (preflight F10).
    renderWithIntl(
      <MagazineShelf
        data={shelfData({
          issues: [
            issueCard({ visibility: "public", effectiveVisibility: "members" }),
          ],
        })}
      />,
    );
    expect(
      within(issueList()[0]!).getByText("Members only"),
    ).toBeInTheDocument();
  });

  it("links every cover to its issue path", () => {
    renderWithIntl(<MagazineShelf data={shelfData()} />);
    const hrefs = issueList().map((item) =>
      within(item).getByRole("link").getAttribute("href"),
    );
    expect(hrefs).toEqual([
      "/magazines/agents-weekly/issue-5",
      "/magazines/agents-weekly/issue-4",
    ]);
  });

  it("teaches readers and editors what comes next on an empty shelf", () => {
    const { unmount } = renderWithIntl(
      <MagazineShelf data={shelfData({ issues: [] })} />,
    );
    expect(
      screen.queryByRole("link", { name: "Read the latest issue" }),
    ).toBeNull();
    expect(screen.getByText("No issues yet")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Visit Amsterdam AI Builders" }),
    ).toHaveAttribute("href", "/communities/amsterdam-ai");
    expect(screen.queryByRole("link", { name: "Manage magazine" })).toBeNull();
    unmount();

    renderWithIntl(
      <MagazineShelf data={shelfData({ issues: [], viewerIsEditor: true })} />,
    );
    expect(
      screen.getByText(/Make the first issue from your community/),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "Manage magazine" })[0],
    ).toHaveAttribute("href", "/communities/amsterdam-ai/magazine");
  });

  it("does not tell an editor there are no issues when drafts exist", () => {
    renderWithIntl(
      <MagazineShelf
        data={shelfData({
          issues: [],
          viewerIsEditor: true,
          unpublishedForEditor: true,
        })}
      />,
    );
    expect(screen.queryByText("No issues yet")).toBeNull();
    expect(screen.getByText("Nothing published yet")).toBeInTheDocument();
    expect(
      screen.getByText(/Drafts are on your community's Magazine tab/),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("link", { name: "Manage magazine" })[0],
    ).toHaveAttribute("href", "/communities/amsterdam-ai/magazine");
  });
});
