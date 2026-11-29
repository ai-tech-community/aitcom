import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ViewerJoinAction } from "@/server/communities/invite-policy";

const s = vi.hoisted(() => ({
  action: { kind: "join" } as ViewerJoinAction,
  run: vi.fn(() => Promise.resolve()),
  busy: false,
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    prefetch,
    ...props
  }: React.ComponentProps<"a"> & { prefetch?: boolean }) => (
    <a href={href} data-prefetch={prefetch} {...props} />
  ),
}));
vi.mock("next-intl", () => ({ useTranslations: () => (k: string) => k }));
vi.mock("@/components/communities/use-community-join", () => ({
  useCommunityJoin: () => ({ action: s.action, run: s.run, busy: s.busy }),
}));

import { JoinAction } from "./join-action";

function renderAction() {
  return render(<JoinAction slug="acme" name="ACME" joinPolicy="open" />);
}

afterEach(() => {
  s.action = { kind: "join" };
  s.busy = false;
  s.run.mockClear();
});

describe("JoinAction", () => {
  it.each([false, true])(
    "joins with one click for redesign=%s, naming the community for screen readers",
    (redesigned) => {
      render(
        <JoinAction
          slug="acme"
          name="ACME"
          joinPolicy="open"
          redesigned={redesigned}
        />,
      );
      const button = screen.getByRole("button", { name: "joinAction: ACME" });
      expect(button).toHaveAttribute("data-variant", "outline");
      fireEvent.click(button);
      expect(s.run).toHaveBeenCalledTimes(1);
    },
  );

  it("requests to join in the redesign without leaving the directory", () => {
    s.action = { kind: "request" };
    render(
      <JoinAction
        slug="acme"
        name="ACME"
        joinPolicy="approval_required"
        redesigned
      />,
    );
    const button = screen.getByRole("button", { name: "requestAction: ACME" });
    expect(button).toHaveAttribute("data-variant", "outline");
    fireEvent.click(button);
    expect(s.run).toHaveBeenCalledOnce();
  });

  it("asks to join an approval community", () => {
    s.action = { kind: "request" };
    renderAction();
    expect(
      screen.getByRole("button", { name: "requestAction: ACME" }),
    ).toBeInTheDocument();
  });

  it("cannot be pressed twice while working, and says it is busy", () => {
    s.busy = true;
    renderAction();
    expect(screen.getByRole("button")).toBeDisabled();
    expect(screen.getByRole("button")).toHaveAttribute("aria-busy", "true");
  });

  it("tells the caller it was pressed", () => {
    const onPress = vi.fn();
    render(
      <JoinAction
        slug="acme"
        name="ACME"
        joinPolicy="open"
        onPress={onPress}
      />,
    );
    fireEvent.click(screen.getByRole("button"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("keeps the user's place: focus moves to the new status", () => {
    const view = renderAction();
    fireEvent.click(screen.getByRole("button"));
    s.action = { kind: "member", canLeave: true };
    view.rerender(<JoinAction slug="acme" name="ACME" joinPolicy="open" />);
    expect(screen.getByText("youreIn").closest("span[tabindex]")).toHaveFocus();
  });

  it.each([
    ["member", "joined"],
    ["pending", "requested"],
  ] as const)("updates a card in place on %s", (kind, label) => {
    const props = {
      slug: "acme",
      name: "ACME",
      joinPolicy: "open",
      redesigned: true,
      showOpenLink: true,
    } as const;
    const view = render(<JoinAction {...props} />);
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    try {
      fireEvent.click(screen.getByRole("button"));
      s.action = kind === "member" ? { kind, canLeave: true } : { kind };
      view.rerender(<JoinAction {...props} />);
      const status = screen.getByText(label);
      const target =
        kind === "member"
          ? screen.getByRole("link", { name: "openJoined" })
          : status;
      if (kind === "member")
        expect(target).toHaveAttribute("href", "/communities/acme");
      expect(target).toHaveFocus();
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    } finally {
      focus.mockRestore();
    }
  });

  it("does not steal focus when the status was already there", () => {
    s.action = { kind: "member", canLeave: true };
    renderAction();
    expect(document.body).toHaveFocus();
  });

  it.each([
    [{ kind: "pending" } as const, "pendingAction"],
    [{ kind: "invite_only" } as const, "inviteOnly"],
    [{ kind: "invited" } as const, "invitedAction"],
    [{ kind: "member", canLeave: true } as const, "youreIn"],
  ])("shows %o as plain status, not a button", (action, label) => {
    s.action = action;
    renderAction();
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows nothing to a banned visitor", () => {
    s.action = { kind: "unavailable" };
    const { container } = renderAction();
    expect(container).toBeEmptyDOMElement();
  });
});
