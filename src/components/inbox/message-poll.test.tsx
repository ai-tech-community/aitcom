import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MessagePoll } from "./message-poll";

const vote = vi.hoisted(() => vi.fn());
vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
  useNow: () => new Date("2026-12-03T12:00:00Z"),
}));
vi.mock("@/trpc/react", () => ({
  api: {
    inbox: {
      pollResults: {
        useQuery: () => ({
          data: [{ choice: 0, mine: true, count: 1 }],
          refetch: vi.fn(),
        }),
      },
      vote: { useMutation: () => ({ mutate: vote, isPending: false }) },
    },
  },
}));
const poll = {
  id: "poll-42",
  kind: "poll" as const,
  position: 0,
  options: ["Monday", "Friday"],
  closesAt: "2026-12-10T12:00:00Z",
};
describe("inbox poll", () => {
  it("changes and takes back votes in the same conversation", () => {
    render(<MessagePoll conversationId="c1" poll={poll} />);
    fireEvent.click(screen.getByRole("button", { name: /Friday/ }));
    expect(vote).toHaveBeenLastCalledWith({
      conversationId: "c1",
      id: "poll-42",
      choice: 1,
    });
    fireEvent.click(screen.getByRole("button", { name: /Monday/ }));
    expect(vote).toHaveBeenLastCalledWith({
      conversationId: "c1",
      id: "poll-42",
      choice: null,
    });
  });
  it("shows a closed poll without accepting votes", () => {
    render(
      <MessagePoll
        conversationId="c1"
        poll={{ ...poll, closesAt: "2026-12-01T00:00:00Z" }}
      />,
    );
    expect(screen.getByRole("button", { name: /Monday/ })).toBeDisabled();
  });
});
