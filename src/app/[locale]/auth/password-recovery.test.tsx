import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  flag: false,
  params: new URLSearchParams(),
  push: vi.fn(),
  searchParams: vi.fn(),
  reset: vi.fn(),
  community: vi.fn(() => ({ data: undefined as unknown })),
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => mocks.flag,
}));
vi.mock("@/trpc/react", () => ({
  api: { communities: { getBySlug: { useQuery: mocks.community } } },
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => {
    mocks.searchParams();
    return mocks.params;
  },
}));
vi.mock("next-intl", () => ({
  useFormatter: () => ({ list: (items: string[]) => items.join(", ") }),
  useLocale: () => "fr",
  useTranslations: () => (key: string) => key,
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
  Link: (props: ComponentProps<"a">) => <a {...props} />,
}));
vi.mock("@/server/better-auth/client", () => ({
  authClient: { resetPassword: mocks.reset },
}));

import ForgotPasswordPage from "./forgot-password/page";
import ResetPasswordPage from "./reset-password/page";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  mocks.flag = false;
  mocks.community.mockReturnValue({ data: undefined });
});

describe("password recovery", () => {
  const target = "/fr/invite/opaque-code?accept=1&ref=member";

  it("keeps the community identity visible during password recovery", () => {
    mocks.flag = true;
    mocks.params = new URLSearchParams({
      redirect: "/fr/communities/workbench-notes",
      token: "test-token",
    });
    mocks.community.mockReturnValue({
      data: {
        name: "Workbench Notes",
        logoUrl: null,
        joinPolicy: "open",
        description: "Share everyday repairs.",
      },
    });

    render(<ResetPasswordPage />);

    expect(mocks.community).toHaveBeenCalledWith(
      { slug: "workbench-notes" },
      { enabled: true, retry: false },
    );
    expect(screen.getByText("WN")).toBeVisible();
    expect(screen.getByText("Share everyday repairs.")).toBeVisible();
  });

  it("preserves the localized invite and its query across the reset request and sign-in", async () => {
    mocks.flag = true;
    const fetch = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetch);
    mocks.params = new URLSearchParams({ redirect: target });
    const first = render(<ForgotPasswordPage />);

    fireEvent.change(screen.getByLabelText("email"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "sendResetLink" }));
    expect(
      await screen.findByRole("heading", { name: "resetSentTitle" }),
    ).toHaveFocus();
    const body = JSON.parse(fetch.mock.calls[0]?.[1]?.body as string) as {
      email: string;
      redirectTo: string;
    };
    const callback = new URL(body.redirectTo, "https://www.aitcommunity.org");
    expect(callback.pathname).toBe("/fr/auth/reset-password");
    expect(callback.searchParams.get("redirect")).toBe(target);
    expect(body.email).toBe("ada@example.com");
    first.unmount();

    callback.searchParams.set("token", "reset-token");
    mocks.params = callback.searchParams;
    mocks.reset.mockResolvedValue({ error: null });
    render(<ResetPasswordPage />);
    fireEvent.change(screen.getByLabelText("newPassword"), {
      target: { value: "password12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "resetPassword" }));
    await waitFor(() => expect(mocks.push).toHaveBeenCalled());
    const signIn = new URL(
      String(mocks.push.mock.calls[0]?.[0]),
      "https://www.aitcommunity.org",
    );
    expect(signIn.pathname).toBe("/auth/signin");
    expect(signIn.searchParams.get("redirect")).toBe(target);
    expect(signIn.searchParams.has("token")).toBe(false);
  });

  it("shows the server message when the reset-link request fails", async () => {
    mocks.flag = true;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        json: async () => ({
          message: "Reset requests are temporarily limited.",
        }),
      }),
    );
    render(<ForgotPasswordPage />);
    fireEvent.change(screen.getByLabelText("email"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "sendResetLink" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Reset requests are temporarily limited.",
    );
  });

  it("shows the server message when resetting the password fails", async () => {
    mocks.flag = true;
    mocks.params = new URLSearchParams({ token: "reset-token" });
    mocks.reset.mockResolvedValue({
      error: { message: "Password exceeds the allowed length." },
    });
    render(<ResetPasswordPage />);
    fireEvent.change(screen.getByLabelText("newPassword"), {
      target: { value: "password12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "resetPassword" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Password exceeds the allowed length.",
    );
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("keeps the legacy request for a reset link when the flag is off", async () => {
    mocks.params = new URLSearchParams({ redirect: target });
    const fetch = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetch);
    render(<ForgotPasswordPage />);
    expect(mocks.searchParams).not.toHaveBeenCalled();
    expect(mocks.community).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("EMAIL"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "sendResetLink" }));
    expect(await screen.findByText("resetLinkSent")).toBeVisible();
    expect(fetch).toHaveBeenCalledWith(
      "/api/auth/request-password-reset",
      expect.objectContaining({
        body: JSON.stringify({
          email: "ada@example.com",
          redirectTo: "/auth/reset-password",
        }),
      }),
    );
    expect(screen.getByRole("link", { name: "backToSignIn" })).toHaveAttribute(
      "href",
      "/auth/signin",
    );
  });
});
