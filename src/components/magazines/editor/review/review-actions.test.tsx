import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { REVIEW_NOTE_MAX } from "@/lib/magazines/review";

import en from "../../../../../messages/en.json";
import { lexicalWithHeadings } from "../../test-fixtures";
import { renderWithIntl } from "../../test-intl";

type MutationOptions = {
  onSuccess: (data: {
    reviewStatus: "approved" | "changes_requested" | "rejected";
  }) => void;
  onError: (error: unknown) => void;
};

const trpc = vi.hoisted(() => ({
  calls: [] as Record<string, unknown>[],
  outcome: { reviewStatus: "approved" } as
    | { reviewStatus: "approved" | "changes_requested" | "rejected" }
    | { message: string }
    | null,
  isPending: false,
  push: vi.fn(),
  refresh: vi.fn(),
  toast: vi.fn(),
  editorial: false,
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => trpc.editorial,
}));
vi.mock("../../reading/magazine-font-scope", () => ({
  MagazineFontScope: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: React.ComponentProps<"a">) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: trpc.push, refresh: trpc.refresh }),
}));
vi.mock("sonner", () => ({ toast: { success: trpc.toast } }));
vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({
      magazines: {
        pickerCandidates: { invalidate: vi.fn() },
        availableArticles: { invalidate: vi.fn() },
      },
    }),
    magazines: {
      reviewArticle: {
        useMutation: (opts: MutationOptions) => ({
          isPending: trpc.isPending,
          mutate: (input: Record<string, unknown>) => {
            trpc.calls.push(input);
            const outcome = trpc.outcome;
            if (!outcome) return;
            if ("reviewStatus" in outcome) opts.onSuccess(outcome);
            else opts.onError(outcome);
          },
        }),
      },
    },
  },
}));

import { ReviewActions } from "./review-actions";
import { ArticleReviewView } from "./article-review-view";

const view = (editorial = false) => (
  <ReviewActions
    communitySlug="night-owls"
    articleId={7}
    articleTitle="Why evals matter"
    statusLabel={editorial ? "Waiting for review" : undefined}
  />
);

beforeEach(() => {
  trpc.calls = [];
  trpc.outcome = { reviewStatus: "approved" };
  trpc.isPending = false;
  trpc.push.mockReset();
  trpc.refresh.mockReset();
  trpc.toast.mockReset();
  trpc.editorial = false;
});

function expectSuccess(message: string) {
  expect(trpc.toast).toHaveBeenCalledWith(message);
  expect(trpc.push).toHaveBeenCalledWith("/communities/night-owls/magazine");
  expect(trpc.refresh).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("status")).toHaveTextContent(message);
  expect(screen.getByRole("region", { name: "Your decision" })).toHaveAttribute(
    "aria-busy",
    "false",
  );
}

describe("ReviewActions", () => {
  it("places the decision before the reader's prose only with the redesign", () => {
    const data = {
      magazine: { id: 1, name: "Gazette" },
      article: {
        id: 7,
        slug: "why-evals-matter",
        title: "Why evals matter",
        type: null,
        authorName: "Ada",
        content: lexicalWithHeadings("A good review starts with evidence.", [
          "What to measure",
        ]),
        reviewStatus: "pending_review",
        reviewNote: null,
        updatedAt: "2026-10-21T00:00:00.000Z",
      },
    };
    const view = <ArticleReviewView data={data} communitySlug="night-owls" />;
    const { rerender } = renderWithIntl(view);
    const isAfter = (first: Element, second: Element) =>
      Boolean(
        first.compareDocumentPosition(second) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    const actions = () => screen.getByRole("region", { name: "Your decision" });
    const heading = () =>
      screen.getByRole("heading", { name: /^What to measure/ });
    expect(isAfter(heading(), actions())).toBe(true);
    trpc.editorial = true;
    rerender(<ArticleReviewView data={data} communitySlug="night-owls" />);
    expect(isAfter(actions(), heading())).toBe(true);
    expect(
      isAfter(
        screen.getByRole("heading", { name: data.article.title }),
        actions(),
      ),
    ).toBe(true);
    expect(actions().parentElement).toHaveClass("sticky");
    expect(
      within(actions()).getByText(
        en.magazineEditor.contributorDesk.status.pending_review,
      ),
    ).toBeVisible();
    expect(
      heading().closest(
        ".magazine-article-copy .magazine-article-body .editorial-body",
      ),
    ).not.toBeNull();
  });
  it("opens and focuses the editorial send-back note and uses the existing decision", () => {
    trpc.outcome = { reviewStatus: "changes_requested" };
    renderWithIntl(view(true));
    expect(screen.getByRole("button", { name: "Approve" })).toBeVisible();
    const trigger = screen.getByRole("button", {
      name: "Send back with a note",
    });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const note = screen.getByRole("textbox", { name: "What should change?" });
    const send = screen.getByRole("button", {
      name: "Send back to the writer",
    });
    expect(note).toBeVisible();
    expect(note).toHaveFocus();
    expect(send).toBeDisabled();
    fireEvent.change(note, { target: { value: "  Add a date.  " } });
    fireEvent.click(send);
    expect(trpc.calls).toEqual([
      {
        slug: "night-owls",
        articleId: 7,
        decision: "request_changes",
        note: "Add a date.",
      },
    ]);
  });
  it.each([false, true])(
    "approves with one click (redesign %s)",
    (editorial) => {
      renderWithIntl(view(editorial));
      fireEvent.click(screen.getByRole("button", { name: "Approve" }));
      expect(trpc.calls).toEqual([
        { slug: "night-owls", articleId: 7, decision: "approve" },
      ]);
      expectSuccess("Approved. It is ready for an issue.");
    },
  );

  it("asking for changes needs a note", () => {
    trpc.outcome = { reviewStatus: "changes_requested" };
    renderWithIntl(view());
    const ask = screen.getByRole("button", { name: "Ask for changes" });
    expect(ask).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(ask);
    expect(ask).toHaveAttribute("aria-expanded", "true");
    const note = screen.getByRole("textbox", { name: "What should change?" });
    expect(note).toHaveFocus();
    expect(note).toBeRequired();
    expect(note).toHaveAttribute("maxlength", String(REVIEW_NOTE_MAX));
    expect(
      document.getElementById(ask.getAttribute("aria-controls")!),
    ).toContainElement(note);
    const send = screen.getByRole("button", { name: "Send to the writer" });
    expect(send).toBeDisabled();
    fireEvent.change(note, { target: { value: "   " } });
    expect(send).toBeDisabled();
    fireEvent.click(send);
    expect(trpc.calls).toEqual([]);
    fireEvent.change(note, { target: { value: "  Add a source  " } });
    expect(screen.getByText(`16 / ${REVIEW_NOTE_MAX}`)).toHaveClass(
      "font-mono",
    );
    fireEvent.click(send);
    expect(trpc.calls).toEqual([
      {
        slug: "night-owls",
        articleId: 7,
        decision: "request_changes",
        note: "Add a source",
      },
    ]);
    expectSuccess("Sent to the writer.");
  });

  it.each([false, true])(
    "declines only after confirming, with the optional note (redesign %s)",
    (editorial) => {
      trpc.outcome = { reviewStatus: "rejected" };
      renderWithIntl(view(editorial));
      const decline = screen.getByRole("button", { name: "Decline" });
      expect(decline).toHaveClass("text-destructive");
      fireEvent.click(decline);
      expect(trpc.calls).toEqual([]);
      const dialog = screen.getByRole("alertdialog", {
        name: "Decline this article?",
      });
      expect(dialog).toHaveTextContent(
        "The writer gets your note. They cannot send this article again.",
      );
      const note = within(dialog).getByRole("textbox", {
        name: "Note for the writer (optional)",
      });
      expect(note).not.toBeRequired();
      expect(note).toHaveAttribute("maxlength", String(REVIEW_NOTE_MAX));
      fireEvent.change(note, {
        target: { value: "  Outside this issue's topic  " },
      });
      fireEvent.click(
        within(dialog).getByRole("button", { name: "Decline article" }),
      );
      expect(trpc.calls).toEqual([
        {
          slug: "night-owls",
          articleId: 7,
          decision: "reject",
          note: "Outside this issue's topic",
        },
      ]);
      expectSuccess("Article declined.");
    },
  );

  it("can decline without a note and can cancel without deciding", () => {
    trpc.outcome = { reviewStatus: "rejected" };
    renderWithIntl(view());
    const decline = screen.getByRole("button", {
      name: "Decline",
    });
    fireEvent.click(decline);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(trpc.calls).toEqual([]);
    fireEvent.click(decline);
    fireEvent.click(screen.getByRole("button", { name: "Decline article" }));
    expect(trpc.calls).toEqual([
      { slug: "night-owls", articleId: 7, decision: "reject" },
    ]);
  });

  it("shows the friendly message when someone else decided first", () => {
    trpc.outcome = { message: "ARTICLE_NOT_PENDING" };
    renderWithIntl(view());
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(trpc.calls).toEqual([
      { slug: "night-owls", articleId: 7, decision: "approve" },
    ]);
    expect(screen.getByRole("alert")).toHaveTextContent(
      en.magazineEditor.errors.articleNotPending,
    );
    expect(screen.getByRole("alert")).toHaveFocus();
    expect(screen.queryByText("ARTICLE_NOT_PENDING")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(trpc.refresh).toHaveBeenCalledTimes(1);
    expect(trpc.push).not.toHaveBeenCalled();
    expect(trpc.toast).not.toHaveBeenCalled();
  });

  it("keeps a decline error inside the dialog", () => {
    trpc.outcome = { message: "ARTICLE_NOT_PENDING" };
    renderWithIntl(view());
    fireEvent.click(screen.getByRole("button", { name: "Decline" }));
    fireEvent.click(screen.getByRole("button", { name: "Decline article" }));
    expect(trpc.calls).toEqual([
      { slug: "night-owls", articleId: 7, decision: "reject" },
    ]);
    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByRole("alert")).toHaveFocus();
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      en.magazineEditor.errors.articleNotPending,
    );
    expect(
      within(dialog).getByRole("button", { name: "Reload" }),
    ).toBeEnabled();
  });

  it("prevents another decision while one is in flight", () => {
    trpc.outcome = null;
    renderWithIntl(view());
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(trpc.calls).toEqual([
      { slug: "night-owls", articleId: 7, decision: "approve" },
    ]);
  });

  it("focuses the refusal after sending changes fails", () => {
    trpc.outcome = { message: "ARTICLE_NOT_PENDING" };
    renderWithIntl(view());
    fireEvent.click(screen.getByRole("button", { name: "Ask for changes" }));
    fireEvent.change(
      screen.getByRole("textbox", { name: "What should change?" }),
      { target: { value: "Add a source" } },
    );
    const send = screen.getByRole("button", { name: "Send to the writer" });
    send.focus();
    fireEvent.click(send);
    expect(screen.getByRole("alert")).toHaveFocus();
  });

  it("keeps busy decision controls focusable and ignores their clicks", () => {
    trpc.isPending = true;
    renderWithIntl(view());
    for (const button of screen.getAllByRole("button")) {
      expect(button).not.toBeDisabled();
      expect(button).toHaveAttribute("aria-disabled", "true");
      button.focus();
      expect(button).toHaveFocus();
      fireEvent.click(button);
    }
    expect(trpc.calls).toEqual([]);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("every control has a label", () => {
    renderWithIntl(view());
    expect(screen.getByRole("region", { name: "Your decision" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Approve" })).toHaveAttribute(
      "data-variant",
      "default",
    );
    const ask = screen.getByRole("button", { name: "Ask for changes" });
    expect(ask).toHaveAttribute("data-variant", "outline");
    const decline = screen.getByRole("button", {
      name: "Decline",
    });
    expect(decline).toHaveAttribute("data-variant", "ghost");
    fireEvent.click(ask);
    expect(
      screen.getByRole("textbox", { name: "What should change?" }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Send to the writer" }),
    ).toHaveAttribute("data-variant", "ink");
    fireEvent.click(decline);
    expect(
      screen.getByRole("textbox", { name: "Note for the writer (optional)" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Decline article" }),
    ).toHaveAttribute("data-variant", "destructive");
    expect(screen.getByRole("button", { name: "Decline article" })).toHaveClass(
      "bg-destructive",
    );
    expect(
      screen.getByRole("button", { name: "Decline article" }),
    ).not.toHaveClass("bg-primary");
  });
});
