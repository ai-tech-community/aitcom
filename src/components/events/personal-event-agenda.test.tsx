import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { PersonalEventAgenda } from "./personal-event-agenda";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/trpc/react", () => ({
  api: { events: { myMatchingAgenda: { useQuery: query } } },
}));

function show(data: unknown) {
  query.mockReturnValue({ data });
  return render(
    <NextIntlClientProvider messages={en} locale="en" timeZone="UTC">
      <PersonalEventAgenda
        eventId={12}
        timezone="Europe/Amsterdam"
        ended={false}
      />
    </NextIntlClientProvider>,
  );
}

it("interleaves the participant’s meetings and shared activities in event time", () => {
  const start = Date.UTC(2026, 11, 10, 8);
  show({
    program: [
      { title: "Opening talk", start: start + 600000, end: start + 1200000 },
    ],
    meetings: [{ partnerName: "Alex", start, end: start + 600000 }],
  });
  const rows = screen.getAllByRole("listitem");
  expect(within(rows[0]!).getByText("Meeting with Alex")).toBeVisible();
  expect(rows[0]).toHaveTextContent(/9:00/);
  expect(within(rows[1]!).getByText("Opening talk")).toBeVisible();
});

it("shows shared activities when a participant has no meetings", () => {
  show({
    program: [{ title: "Workshop", start: 0, end: 600000 }],
    meetings: [],
  });
  expect(screen.getByText("Workshop")).toBeVisible();
});

it("keeps the section hidden for an unselected viewer", () => {
  const { container } = show(null);
  expect(container).toBeEmptyDOMElement();
});
