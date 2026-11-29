import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, expect, it, vi } from "vitest";

import en from "../../../../messages/en.json";
import { AgentIssueReviewActions } from "./agent-issue-review-actions";

const redesignEnabled = vi.hoisted(() => vi.fn(() => false));
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: redesignEnabled,
}));
const approve = vi.hoisted(() => vi.fn());
const reject = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/trpc/react", () => ({
  api: {
    magazineAgentReview: {
      approve: {
        useMutation: () => ({ mutate: approve, isPending: false }),
      },
      reject: {
        useMutation: () => ({ mutate: reject, isPending: false }),
      },
    },
  },
}));

beforeEach(() => {
  redesignEnabled.mockReturnValue(false);
  approve.mockClear();
  reject.mockClear();
});

function renderActions(canApprove: boolean) {
  return render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <AgentIssueReviewActions draftId="draft-1" canApprove={canApprove} />
    </NextIntlClientProvider>,
  );
}

it("approves through the human review action and does not offer a separate publish", () => {
  renderActions(true);
  expect(
    screen.queryByRole("button", { name: "Publish" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Approve and publish" }));
  expect(approve).toHaveBeenCalledWith({ draftId: "draft-1" });
  fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
  expect(reject).toHaveBeenCalledWith({ draftId: "draft-1" });
});

it("hides approval when the issue is not waiting for a person", () => {
  renderActions(false);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

it("uses the original approval only after the publication confirmation", () => {
  redesignEnabled.mockReturnValue(true);
  renderActions(true);
  fireEvent.click(screen.getByRole("button", { name: "Approve and publish…" }));
  expect(screen.getByRole("alertdialog")).toBeVisible();
  expect(approve).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Keep reviewing" }));
  expect(approve).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Approve and publish…" }));
  fireEvent.click(screen.getByRole("button", { name: "Approve and publish" }));
  expect(approve).toHaveBeenCalledExactlyOnceWith({ draftId: "draft-1" });
  fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
  expect(reject).toHaveBeenCalledExactlyOnceWith({ draftId: "draft-1" });
});
