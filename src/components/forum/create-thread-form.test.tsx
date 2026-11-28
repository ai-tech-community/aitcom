import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";

const m = vi.hoisted(() => ({
  mutate: vi.fn(),
  push: vi.fn(),
  shell: "hub" as "hub" | null,
  error: null as Error | null,
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("community=workbench-notes"),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: "a",
  useRouter: () => ({ push: m.push }),
}));
vi.mock("@/trpc/react", () => ({
  api: {
    forum: {
      createThread: {
        useMutation: () => ({
          mutate: m.mutate,
          isPending: false,
          isError: !!m.error,
          error: m.error,
        }),
      },
    },
  },
}));
vi.mock("@/server/better-auth/client", () => ({
  authClient: {
    useSession: () => ({ data: { user: { id: "member", name: "Member" } } }),
  },
}));
vi.mock("@/components/auth/session-provider", () => ({
  useInitialAuthUser: () => null,
  usePageDocumentAuthUser: () => null,
}));
vi.mock("@/components/auth/auth-required-dialog", () => ({
  useRequireAuth: () => ({ promptAuth: vi.fn() }),
}));
vi.mock("@/components/site-chrome-gate", () => ({
  useSiteShell: () => m.shell,
}));

import { CreateThreadForm } from "./create-thread-form";

function editor() {
  return (
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <CreateThreadForm />
    </NextIntlClientProvider>
  );
}

describe("CreateThreadForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    m.shell = "hub";
    m.error = null;
  });

  it("uses the existing community destination and submits the labelled fields", () => {
    render(editor());
    expect(screen.getByRole("link", { name: "Back to forum" })).toHaveAttribute(
      "href",
      "/communities/workbench-notes/forum",
    );
    const form = screen.getByRole("form", { name: "New thread" });
    const post = screen.getByRole("button", { name: en.forum.post });
    expect(post).toBeDisabled();
    fireEvent.change(screen.getByLabelText(en.forum.titleLabel), {
      target: { value: "A better guide" },
    });
    fireEvent.change(screen.getByLabelText(en.forum.contentLabel), {
      target: { value: "Here is how I did it." },
    });
    expect(post).toBeEnabled();
    fireEvent.submit(form);
    expect(m.mutate).toHaveBeenCalledWith({
      communitySlug: "workbench-notes",
      title: "A better guide",
      content: "Here is how I did it.",
      category: "general",
    });
  });

  it.each([
    [
      "A thread with this title already exists.",
      "A thread with this title already exists.",
    ],
    ["", en.redesign.discussions.publishFailed],
    ["RULES_NOT_ACCEPTED", en.community.rules.mustAccept],
  ])(
    "explains a failed submission and retains the draft (%s)",
    (message, reason) => {
      const { rerender } = render(editor());
      const title = screen.getByLabelText(en.forum.titleLabel);
      const content = screen.getByLabelText(en.forum.contentLabel);
      const post = screen.getByRole("button", { name: en.forum.post });
      fireEvent.change(title, { target: { value: "A better guide" } });
      fireEvent.change(content, { target: { value: "Here is how I did it." } });
      fireEvent.click(post);

      m.error = new Error(message);
      rerender(editor());
      expect(screen.getByRole("alert")).toHaveTextContent(reason);
      expect(title).toHaveValue("A better guide");
      expect(content).toHaveValue("Here is how I did it.");
      fireEvent.click(post);
      expect(m.mutate).toHaveBeenCalledTimes(2);
      expect(m.mutate).toHaveBeenLastCalledWith({
        communitySlug: "workbench-notes",
        title: "A better guide",
        content: "Here is how I did it.",
        category: "general",
      });
    },
  );

  it("renders the existing form when the Hub shell is off", () => {
    m.shell = null;
    const { container } = render(editor());
    expect(container.querySelector("[data-discussion-create]")).toBeNull();
    expect(
      screen.getByRole("heading", { name: en.forum.createThread }),
    ).toBeVisible();
  });
});
