import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockSignUpEmail,
  mockUseSession,
  mockReplace,
  mockSendVerification,
  mockParams,
} = vi.hoisted(() => ({
  mockSignUpEmail: vi.fn(),
  mockUseSession: vi.fn(),
  mockReplace: vi.fn(),
  mockSendVerification: vi.fn(),
  mockParams: vi.fn(() => new URLSearchParams()),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: mockReplace }),
  useSearchParams: mockParams,
}));

vi.mock("next-intl", () => ({
  useTranslations: () => {
    const t = (key: string, values?: { community?: string }) =>
      values?.community ? `${key} ${values.community}` : key;
    t.rich = (key: string) =>
      key === "signUpTagline" ? "Join AIT. Community" : key;
    return t;
  },
  useFormatter: () => ({ list: (items: string[]) => items.join(", ") }),
  useLocale: () => "en",
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: ComponentProps<"a">) => (
    <a href={typeof href === "string" ? href : String(href)} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/server/better-auth/client", () => ({
  authClient: {
    useSession: mockUseSession,
    signUp: { email: mockSignUpEmail },
    sendVerificationEmail: mockSendVerification,
  },
}));

vi.mock("@/components/auth/social-oauth-buttons", () => ({
  SocialOAuthButtons: ({ callbackURL }: { callbackURL: string }) => (
    <div data-testid="social-oauth">{callbackURL}</div>
  ),
}));

vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

import { toast } from "sonner";

import { SignUpForm } from "./signup-form";

const NO_OAUTH_PROVIDERS = { google: false, github: false, linkedin: false };

describe("SignUpForm post-signup landing", () => {
  beforeEach(() => {
    mockParams.mockReturnValue(new URLSearchParams());
    mockSignUpEmail.mockReset();
    mockReplace.mockReset();
    mockUseSession.mockReturnValue({ data: null });
    vi.mocked(toast.error).mockClear();
    vi.mocked(toast.success).mockClear();
  });

  it("sends verification and OAuth callbacks to Explore communities, not the homepage", async () => {
    mockSignUpEmail.mockResolvedValue({ error: null });

    render(<SignUpForm oauthProviders={NO_OAUTH_PROVIDERS} />);

    expect(screen.getByTestId("social-oauth")).toHaveTextContent(
      /^\/en\/communities$/,
    );

    fireEvent.change(screen.getByLabelText("NAME"), {
      target: { value: "Ada" },
    });
    fireEvent.change(screen.getByLabelText("EMAIL"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.change(screen.getByLabelText("PASSWORD"), {
      target: { value: "password12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "signUp" }));

    await waitFor(() => {
      expect(mockSignUpEmail).toHaveBeenCalledWith({
        name: "Ada",
        email: "ada@example.com",
        password: "password12",
        callbackURL: "/en/communities",
      });
    });
    expect(mockReplace).not.toHaveBeenCalledWith("/");
  });

  it("explains organizer approval and puts provider signup ahead of email", () => {
    const target = "/en/communities/researchers?join=researchers";
    mockParams.mockReturnValue(new URLSearchParams({ redirect: target }));
    render(
      <SignUpForm
        oauthProviders={{ ...NO_OAUTH_PROVIDERS, google: true }}
        community={{
          name: "Research Club",
          logoUrl: null,
          bannerUrl: null,
          bannerAlt: null,
          themeId: "plain",
          memberCount: null,
          joinPolicy: "approval_required",
          description: "Share your latest work.",
        }}
        redesign
      />,
    );
    expect(
      screen.getByRole("heading", {
        name: "signupCommunityTitle Research Club",
      }),
    ).toBeVisible();
    expect(screen.getByText("approvalContinuation")).toBeVisible();
    expect(screen.getByText("Share your latest work.")).toBeVisible();
    const social = screen.getByTestId("social-oauth");
    expect(social).toHaveTextContent(target);
    expect(
      social.compareDocumentPosition(screen.getByLabelText("email")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it.each([
    ["/en/communities/researchers/forum", "destination.page"],
    [
      "/en/communities/researchers/offers/membership?join=researchers",
      "destination.checkout",
    ],
  ])("continues to %s without showing organizer review", (target, copy) => {
    mockParams.mockReturnValue(new URLSearchParams({ redirect: target }));
    render(
      <SignUpForm
        oauthProviders={NO_OAUTH_PROVIDERS}
        community={{
          name: "Research Club",
          logoUrl: null,
          bannerUrl: null,
          bannerAlt: null,
          themeId: "plain",
          memberCount: null,
          joinPolicy: "approval_required",
        }}
        redesign
      />,
    );
    expect(
      screen.getByRole("heading", {
        name: "signupContinueTitle Research Club",
      }),
    ).toBeVisible();
    expect(screen.getByText(copy)).toBeVisible();
    expect(screen.queryByText("approvalContinuation")).toBeNull();
    expect(screen.getByTestId("social-oauth")).toHaveTextContent(target);
  });

  it("shows a verification continuation and resends to the same return destination", async () => {
    const target = "/en/communities/workbench-notes?join=workbench-notes";
    mockParams.mockReturnValue(new URLSearchParams({ redirect: target }));
    mockSignUpEmail.mockResolvedValue({ error: null });
    mockSendVerification.mockResolvedValue({ error: null });

    render(<SignUpForm oauthProviders={NO_OAUTH_PROVIDERS} redesign />);
    fireEvent.change(screen.getByLabelText("fullName"), {
      target: { value: "Ada" },
    });
    fireEvent.change(screen.getByLabelText("email"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.change(screen.getByLabelText("password"), {
      target: { value: "password12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "signUp" }));

    const heading = await screen.findByRole("heading", { name: "verifyTitle" });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(mockReplace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "resendVerification" }));
    await waitFor(() =>
      expect(mockSendVerification).toHaveBeenCalledWith({
        email: "ada@example.com",
        callbackURL: target,
      }),
    );
  });

  it("continues without an email challenge when signup returns a session token", async () => {
    mockSignUpEmail.mockResolvedValue({
      data: { token: "new-session" },
      error: null,
    });
    render(<SignUpForm oauthProviders={NO_OAUTH_PROVIDERS} redesign />);
    fireEvent.change(screen.getByLabelText("fullName"), {
      target: { value: "Ada" },
    });
    fireEvent.change(screen.getByLabelText("email"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.change(screen.getByLabelText("password"), {
      target: { value: "password12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "signUp" }));

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith("/en/communities"),
    );
    expect(screen.queryByRole("heading", { name: "verifyTitle" })).toBeNull();
  });

  it("replaces to Explore communities once a session exists after signup", () => {
    mockUseSession.mockReturnValue({
      data: { user: { id: "user-1" } },
    });

    render(<SignUpForm oauthProviders={NO_OAUTH_PROVIDERS} />);

    expect(mockReplace).toHaveBeenCalledWith("/en/communities");
    expect(mockReplace).not.toHaveBeenCalledWith("/");
  });

  it.each([
    [{ code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" }],
    [new Error("User already exists. Use another email.")],
  ])(
    "offers a prefilled sign-in link for an existing account (%j)",
    async (error) => {
      const target = "/en/invite/invitation-code?accept=1";
      mockParams.mockReturnValue(new URLSearchParams({ redirect: target }));
      mockSignUpEmail.mockResolvedValue({ error });
      render(<SignUpForm oauthProviders={NO_OAUTH_PROVIDERS} redesign />);
      fillSignupForm(true);
      fireEvent.click(screen.getByRole("button", { name: "signUp" }));

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("accountExists");
      const link = alert.parentElement?.querySelector("a");
      expect(link).toHaveAttribute(
        "href",
        `/auth/signin?${new URLSearchParams({
          redirect: target,
          email: "ada@example.com",
        })}`,
      );
    },
  );

  it("shows the server's sign-up error for an unrecognized reason", async () => {
    mockSignUpEmail.mockRejectedValue(new Error("Invalid origin"));
    render(<SignUpForm oauthProviders={NO_OAUTH_PROVIDERS} redesign />);
    fillSignupForm(true);
    fireEvent.click(screen.getByRole("button", { name: "signUp" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid origin",
    );
  });

  it("toasts Invalid origin when signup returns an origin error", async () => {
    mockSignUpEmail.mockResolvedValue({
      error: { message: "Invalid origin", status: 403 },
    });

    render(<SignUpForm oauthProviders={NO_OAUTH_PROVIDERS} />);
    fillSignupForm();
    fireEvent.click(screen.getByRole("button", { name: "signUp" }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("Invalid origin");
    });
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "signUp" })).toBeEnabled();
  });

  it("toasts Invalid origin when signup throws instead of returning error", async () => {
    mockSignUpEmail.mockRejectedValue(new Error("Invalid origin"));

    render(<SignUpForm oauthProviders={NO_OAUTH_PROVIDERS} />);
    fillSignupForm();
    fireEvent.click(screen.getByRole("button", { name: "signUp" }));

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith("Invalid origin");
    });
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "signUp" })).toBeEnabled();
  });
});

function fillSignupForm(redesign = false) {
  fireEvent.change(screen.getByLabelText(redesign ? "fullName" : "NAME"), {
    target: { value: "Ada" },
  });
  fireEvent.change(screen.getByLabelText(redesign ? "email" : "EMAIL"), {
    target: { value: "ada@example.com" },
  });
  fireEvent.change(screen.getByLabelText(redesign ? "password" : "PASSWORD"), {
    target: { value: "password12" },
  });
}
