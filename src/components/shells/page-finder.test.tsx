import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, expect, it, vi } from "vitest";

import messages from "../../../messages/en.json";
import { PageFinder } from "./page-finder";

const state = vi.hoisted(() => ({
  threads: vi.fn(),
  roster: vi.fn(),
  people: vi.fn(),
  courses: vi.fn(),
  push: vi.fn(),
}));
vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({
      client: {
        forum: { getThreads: { query: state.threads } },
        communities: { getMembers: { query: state.roster } },
        members: { listMembers: { query: state.people } },
      },
    }),
    classrooms: { list: { useQuery: state.courses } },
  },
}));
vi.mock("@/i18n/navigation", () => ({
  usePathname: () => "/communities/workbench-notes",
  useRouter: () => ({ push: state.push }),
}));

const community = "/communities/workbench-notes";
const locked = `${community}/spaces/hidden-room`;
const scrollIntoView = vi.fn();

function open({ showLocalDirectories = true } = {}) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NextIntlClientProvider
        locale="en"
        messages={messages}
        timeZone="Europe/Amsterdam"
      >
        <PageFinder
          communitySlug="workbench-notes"
          communityName="Workbench Notes"
          communityNames={new Map([["workbench-id", "Workbench Notes"]])}
          signedIn
          groups={[
            {
              label: "Community pages",
              items: [
                { href: `${community}/forum`, label: "Forum" },
                { href: locked, label: "Hidden room", locked: true },
                ...(showLocalDirectories
                  ? [
                      { href: `${community}/events`, label: "Events" },
                      { href: `${community}/members`, label: "People" },
                    ]
                  : []),
              ],
            },
            {
              label: "Account",
              items: [{ href: "/messages", label: "Messages" }],
            },
          ]}
        />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Search" }));
  return screen.getByRole("combobox");
}

function search(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } });
}

function thread(
  title: string,
  slug: string,
  authorName = "Ada",
  createdAt = "2026-11-26",
) {
  return { id: slug, title, slug, authorName, createdAt };
}

beforeEach(() => {
  for (const mock of Object.values(state)) mock.mockReset();
  state.threads.mockResolvedValue({ threads: [], hasNextPage: false });
  state.roster.mockResolvedValue({ items: [] });
  state.people.mockResolvedValue({ items: [] });
  state.courses.mockReturnValue({ data: [] });
  window.history.replaceState({}, "");
  scrollIntoView.mockClear();
  HTMLElement.prototype.scrollIntoView = scrollIntoView;
});

it("scores navigation like cmdk and retains a locked room’s original access route in both scopes", () => {
  const input = open();
  expect(screen.getByRole("group", { name: /Community pages/ })).toBeVisible();
  expect(screen.getByRole("group", { name: /Account/ })).toBeVisible();
  fireEvent.click(screen.getByRole("radio", { name: "All communities" }));
  expect(screen.getByRole("group", { name: /Hub pages/ })).toBeVisible();
  search(input, "hdn rm");
  const result = screen.getByRole("option", {
    name: /Hidden room.*Private room/,
  });
  expect(result.querySelector(".lucide-lock-keyhole")).toBeInTheDocument();
  fireEvent.click(result);
  expect(state.push).toHaveBeenCalledWith(locked);
});

it("queries only the existing sources, ranks and highlights matches, and restores after selection", async () => {
  state.threads.mockResolvedValue({
    threads: [
      thread("A repair note", "note"),
      thread("Repair records", "records"),
    ],
  });
  state.roster.mockResolvedValue({
    items: [
      {
        userId: "friend",
        displayName: "Repair guide",
        canOpenProfile: true,
        role: "member",
      },
      { userId: "other", displayName: "Repair private", canOpenProfile: false },
    ],
  });
  state.courses.mockReturnValue({
    data: [
      {
        id: 1,
        slug: "clinic",
        title: "Repair clinic",
        createdAt: "2026-11-27",
      },
      { id: 2, slug: "unmatched", title: "Woodwork", createdAt: "2026-11-27" },
    ],
  });
  const input = open();
  search(input, "repair");
  expect(state.threads).not.toHaveBeenCalled();
  const first = await screen.findByRole("option", { name: /Repair records/ });
  expect(first.querySelector("mark")).toHaveTextContent("Repair");
  await waitFor(() =>
    expect(screen.getByRole("option", { name: /Repair guide/ })).toBeVisible(),
  );
  expect(
    screen
      .getAllByRole("option")
      .map((node) => node.getAttribute("data-value")),
  ).toEqual([
    `threads:${community}/forum/records`,
    `threads:${community}/forum/note`,
    "members:/members/friend",
    `courses:${community}/classroom/clinic`,
    `pages:${locked}`,
    "destination:/communities/workbench-notes/forum?q=repair",
    `destination:${community}/members?q=repair`,
    "destination:/communities?q=repair#all-communities-title",
    "destination:/communities/workbench-notes/events",
  ]);
  expect(state.threads).toHaveBeenCalledWith(
    { search: "repair", limit: 24, page: 1, communitySlug: "workbench-notes" },
    { signal: expect.any(AbortSignal) },
  );
  expect(state.roster).toHaveBeenCalledWith(
    { slug: "workbench-notes", q: "repair", limit: 24, cursor: null },
    { signal: expect.any(AbortSignal) },
  );
  expect(state.courses).toHaveBeenLastCalledWith(
    { communitySlug: "workbench-notes" },
    expect.objectContaining({ enabled: true }),
  );
  fireEvent.pointerMove(first);
  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(state.push).toHaveBeenCalledWith(`${community}/forum/note`);
  await act(async () => window.dispatchEvent(new PopStateEvent("popstate")));
  expect(screen.getByRole("combobox")).toHaveValue("repair");
});

it("cancels stale requests, keeps partial results and retries only the failing Hub source", async () => {
  state.threads
    .mockImplementationOnce(() => new Promise(() => undefined))
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce({ threads: [] });
  state.people.mockResolvedValue({
    items: [{ profile: { userId: "ada", displayName: "Zadie" } }],
  });
  const input = open();
  fireEvent.click(screen.getByRole("radio", { name: "All communities" }));
  search(input, "obsolete");
  await waitFor(() => expect(state.threads).toHaveBeenCalledTimes(1));
  const stale = state.threads.mock.calls[0]![1].signal as AbortSignal;
  search(input, "zadie");
  expect(stale.aborted).toBe(true);
  expect(await screen.findByRole("option", { name: "Zadie" })).toBeVisible();
  fireEvent.click(
    await screen.findByRole("option", { name: /Discussions · Retry/ }),
  );
  await waitFor(() => expect(state.threads).toHaveBeenCalledTimes(3));
  expect(state.threads).toHaveBeenLastCalledWith(
    { search: "zadie", limit: 24, page: 1, communitySlug: undefined },
    expect.anything(),
  );
  expect(state.people).toHaveBeenLastCalledWith(
    { search: "zadie", limit: 24, cursor: 0 },
    expect.anything(),
  );
  expect(state.roster).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole("button", { name: "Show all 1" }));
  expect(screen.queryByRole("tab", { name: /Events|Courses/ })).toBeNull();
});

it("keeps expanded tabs, newest sorting, author filtering and continuation", async () => {
  state.threads
    .mockResolvedValueOnce({
      threads: [
        thread("Repair", "exact", "Lin", "2026-11-24"),
        thread("Other repair", "newest"),
        thread("Third repair", "third", "Lin", "2026-11-25"),
        thread("Fourth repair", "fourth", "Ada", "2026-11-23"),
      ],
      hasNextPage: true,
    })
    .mockResolvedValueOnce({
      threads: [thread("Repair", "exact"), thread("More repair", "fifth")],
      hasNextPage: false,
    });
  const input = open();
  search(input, "repair");
  const group = await screen.findByRole("group", { name: /Discussions · 4/ });
  expect(within(group).getAllByRole("option")).toHaveLength(3);
  fireEvent.click(screen.getByRole("button", { name: "Show 5+ results" }));
  expect(screen.getByRole("dialog", { name: "Search results" })).toBeVisible();
  fireEvent.mouseDown(screen.getByRole("tab", { name: /Discussions 4/ }), {
    button: 0,
  });
  fireEvent.change(screen.getByRole("combobox", { name: "Sort" }), {
    target: { value: "newest" },
  });
  expect(
    within(screen.getByRole("listbox")).getAllByRole("option")[0],
  ).toHaveTextContent("Other repair");
  fireEvent.change(screen.getByRole("combobox", { name: "Author" }), {
    target: { value: "Lin" },
  });
  expect(screen.queryByText("Other repair")).toBeNull();
  fireEvent.change(screen.getByRole("combobox", { name: "Author" }), {
    target: { value: "" },
  });
  fireEvent.click(
    screen.getByRole("option", { name: "Load more · Discussions" }),
  );
  expect(
    await screen.findByRole("option", { name: /More repair/ }),
  ).toBeVisible();
  expect(
    document.querySelectorAll('[data-value$="/forum/exact"]'),
  ).toHaveLength(1);
  expect(state.threads).toHaveBeenLastCalledWith(
    expect.objectContaining({ page: 2 }),
    expect.anything(),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Back to search preview" }),
  );
  expect(screen.getByRole("dialog", { name: "Search" })).toBeVisible();
});

it("offers a next action when a search is empty", async () => {
  const input = open();
  search(input, "zzzzzzz");
  const broaden = await screen.findByRole("button", {
    name: "Search all communities",
  });
  expect(broaden.closest('[role="status"]')).toBeNull();
  fireEvent.click(broaden);
  fireEvent.click(await screen.findByRole("button", { name: "Clear" }));
  expect(input).toHaveValue("");
});

it.each([
  ["Search the forum for", "/communities/workbench-notes/forum?q=A%26B"],
  ["Filter members by", `${community}/members?q=A%26B`],
  ["Filter communities by", "/communities?q=A%26B#all-communities-title"],
  ["See events", "/communities/workbench-notes/events"],
])("opens the existing destination for %s", (label, href) => {
  const input = open();
  search(input, "A&B");
  fireEvent.click(screen.getByRole("option", { name: new RegExp(label) }));
  expect(state.push).toHaveBeenCalledWith(href);
});

it.each([
  ["Filter members by", "/members?q=A%26B"],
  ["See events", "/events"],
])("opens the Hub destination for %s in All communities", (label, href) => {
  const input = open();
  fireEvent.click(screen.getByRole("radio", { name: "All communities" }));
  search(input, "A&B");
  fireEvent.click(screen.getByRole("option", { name: new RegExp(label) }));
  expect(state.push).toHaveBeenCalledWith(href);
});

it("offers Hub actions in All communities when local directories are unavailable", () => {
  const input = open({ showLocalDirectories: false });
  search(input, "A&B");
  expect(
    screen.queryByRole("option", { name: /Filter members by/ }),
  ).toBeNull();
  expect(screen.queryByRole("option", { name: "See events" })).toBeNull();
  fireEvent.click(screen.getByRole("radio", { name: "All communities" }));
  expect(
    screen.getByRole("option", { name: /Filter members by/ }),
  ).toBeVisible();
  expect(screen.getByRole("option", { name: "See events" })).toBeVisible();
});

it("shows the community name from shell data in All communities results", async () => {
  state.threads.mockResolvedValue({
    threads: [
      { ...thread("Repair yours", "repair"), communityId: "workbench-id" },
    ],
  });
  const input = open();
  fireEvent.click(screen.getByRole("radio", { name: "All communities" }));
  search(input, "repair");
  expect(
    await screen.findByRole("option", {
      name: /Repair yours.*Workbench Notes/,
    }),
  ).toBeVisible();
});

it("suppresses the trigger ring only after a pointer close", async () => {
  const input = open();
  const close = screen.getByRole("button", { name: "Close" });
  fireEvent.pointerDown(close);
  fireEvent.click(close);
  const trigger = screen.getByRole("button", { name: "Search", hidden: true });
  await waitFor(() => expect(trigger).toHaveAttribute("data-pointer-return"));
  expect(trigger).toHaveFocus();
  fireEvent.keyDown(trigger, { key: "Enter" });
  fireEvent.click(trigger);
  expect(screen.getByRole("combobox")).not.toBe(input);
  fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
  await waitFor(() => expect(trigger).toHaveFocus());
  expect(trigger).not.toHaveAttribute("data-pointer-return");
});
