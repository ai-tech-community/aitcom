import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { PieceInquiry } from "./piece-inquiry";

const { start, send, openChat } = vi.hoisted(() => ({
  start: vi.fn().mockResolvedValue({ conversationId: "dm" }),
  send: vi.fn().mockResolvedValue({}),
  openChat: vi.fn(),
}));
vi.mock("@/trpc/react", () => ({
  api: {
    inbox: {
      startConversation: { useMutation: () => ({ mutateAsync: start }) },
      sendMessage: { useMutation: () => ({ mutateAsync: send }) },
    },
  },
}));
vi.mock("@/components/inbox/inbox-provider", () => ({
  useInbox: () => ({ openChat }),
}));

it("sends the project title and question to the maker only after submission", async () => {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <PieceInquiry
        ownerId="maker"
        title="Portrait series"
        makerName="Lee Kent"
      />
    </NextIntlClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Ask about this work" }));
  expect(
    screen.getByRole("dialog", { name: "Ask about this work" }),
  ).toBeVisible();
  expect(screen.getByText("To Lee Kent")).toBeVisible();
  expect(screen.getByRole("button", { name: "Send inquiry" })).toBeDisabled();
  expect(start).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole("textbox"), {
    target: { value: "Can you photograph our workshop?" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Send inquiry" }));
  await waitFor(() => expect(openChat).toHaveBeenCalledWith("dm"));
  expect(start).toHaveBeenCalledWith({ recipientId: "maker" });
  expect(send).toHaveBeenCalledWith({
    conversationId: "dm",
    content: "About “Portrait series”\n\nCan you photograph our workshop?",
  });
});
