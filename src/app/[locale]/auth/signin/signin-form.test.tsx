import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import type { AuthCommunity } from "@/lib/communities/join-auth-context";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockSignInEmail,
  mockSendVerificationEmail,
  mockUseSession,
  mockPush,
  mockReplace,
  mockRefresh,
  mockParams,
} = vi.hoisted(() => ({
  mockSignInEmail: vi.fn(),
  mockSendVerificationEmail: vi.fn(),
  mockUseSession: vi.fn(),
  mockPush: vi.fn(),
  mockReplace: vi.fn(),
  mockRefresh: vi.fn(),
  mockParams: vi.fn(() => new URLSearchParams()),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    refresh: mockRefresh,
  }),
  useSearchParams: mockParams,
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string, values?: { community?: string }) =>
    values?.community ? `${key} ${values.community}` : key,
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
    signIn: { email: mockSignInEmail },
    sendVerificationEmail: mockSendVerificationEmail,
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

import { SignInForm } from "./signin-form";

const NO_OAUTH_PROVIDERS = { google: false, github: false, linkedin: false };

describe("SignInForm EMAIL_NOT_VERIFIED", () => {
  beforeEach(() => {
    mockParams.mockReturnValue(new URLSearchParams());
    mockSignInEmail.mockReset();
    mockSendVerificationEmail.mockReset();
    mockPush.mockReset();
    mockReplace.mockReset();
    mockRefresh.mockReset();
    mockUseSession.mockReturnValue({ data: null });
  });

  it("shows a resend action instead of swallowing EMAIL_NOT_VERIFIED", async () => {
    mockSignInEmail.mockResolvedValue({
      error: { code: "EMAIL_NOT_VERIFIED", message: "Email not verified" },
    });
    mockSendVerificationEmail.mockResolvedValue({ error: null });

    render(<SignInForm oauthProviders={NO_OAUTH_PROVIDERS} />);

    fireEvent.change(screen.getByLabelText("EMAIL"), {
      target: { value: "greg+qa-human@klevox.com" },
    });
    fireEvent.change(screen.getByLabelText("PASSWORD"), {
      target: { value: "password12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "signIn" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "emailNotVerified",
    );
    expect(mockPush).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "resendVerification" }));

    await waitFor(() => {
      expect(mockSendVerificationEmail).toHaveBeenCalledWith({
        email: "greg+qa-human@klevox.com",
        callbackURL: "/en/communities",
      });
    });
  });

  it("lands on Explore communities after a successful sign-in with no redirect param", async () => {
    mockSignInEmail.mockResolvedValue({ error: null });

    render(<SignInForm oauthProviders={NO_OAUTH_PROVIDERS} />);

    expect(screen.getByTestId("social-oauth")).toHaveTextContent(
      /^\/en\/communities$/,
    );

    fireEvent.change(screen.getByLabelText("EMAIL"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.change(screen.getByLabelText("PASSWORD"), {
      target: { value: "password12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "signIn" }));

    await waitFor(() => {
      expect(mockSignInEmail).toHaveBeenCalledWith({
        email: "ada@example.com",
        password: "password12",
        callbackURL: "/en/communities",
      });
      expect(mockPush).toHaveBeenCalledWith("/en/communities");
    });
    expect(mockRefresh).toHaveBeenCalled();
    expect(mockPush).not.toHaveBeenCalledWith("/");
  });

  it("names the destination and puts provider sign-in ahead of email", () => {
    const target = "/en/communities/workbench-notes?join=workbench-notes";
    mockParams.mockReturnValue(new URLSearchParams({ redirect: target }));
    render(
      <SignInForm
        oauthProviders={{ ...NO_OAUTH_PROVIDERS, github: true }}
        community={{
          name: "Workbench Notes",
          logoUrl: null,
          bannerUrl: null,
          bannerAlt: null,
          themeId: "plain",
          memberCount: null,
          joinPolicy: "open",
        }}
        redesign
      />,
    );
    expect(
      screen.getByRole("heading", {
        name: "signinCommunityTitle Workbench Notes",
      }),
    ).toBeVisible();
    expect(screen.getByText("WN")).toBeVisible();
    const social = screen.getByTestId("social-oauth");
    expect(social).toHaveTextContent(target);
    expect(
      social.compareDocumentPosition(screen.getByLabelText("email")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it.each([
    ["/en/communities/workbench-notes", "destination.page"],
    ["/en/communities/workbench-notes/events/repair-day", "destination.page"],
    [
      "/en/communities/workbench-notes/offers/membership?join=workbench-notes",
      "destination.checkout",
    ],
  ])("continues to %s without implying a new membership", (target, copy) => {
    mockParams.mockReturnValue(new URLSearchParams({ redirect: target }));
    render(
      <SignInForm
        oauthProviders={NO_OAUTH_PROVIDERS}
        community={{
          name: "Workbench Notes",
          logoUrl: null,
          bannerUrl: null,
          bannerAlt: null,
          themeId: "plain",
          memberCount: null,
          joinPolicy: "open",
        }}
        redesign
      />,
    );
    expect(
      screen.getByRole("heading", {
        name: "signinContinueTitle Workbench Notes",
      }),
    ).toBeVisible();
    expect(screen.getByText(copy)).toBeVisible();
    expect(screen.getByTestId("social-oauth")).toHaveTextContent(target);
  });

  it("renders the form while the community lookup is unresolved", async () => {
    mockParams.mockReturnValue(
      new URLSearchParams({ redirect: "/en/communities/workbench" }),
    );
    let resolve!: (value: AuthCommunity) => void;
    const community = new Promise<AuthCommunity>((settle) => {
      resolve = settle;
    });
    await act(async () => {
      render(
        <SignInForm
          oauthProviders={NO_OAUTH_PROVIDERS}
          community={community}
          redesign
        />,
      );
    });
    expect(screen.getByLabelText("email")).toBeEnabled();
    expect(screen.getByRole("button", { name: "signIn" })).toBeEnabled();
    await act(async () =>
      resolve({
        name: "Workbench Notes",
        logoUrl: null,
        bannerUrl: null,
        bannerAlt: null,
        themeId: "plain",
        memberCount: null,
        joinPolicy: "open",
      }),
    );
    expect(
      screen.getByRole("heading", {
        name: "signinContinueTitle Workbench Notes",
      }),
    ).toBeVisible();
    expect(screen.getByLabelText("email")).toBeEnabled();
  });

  it.each([
    [
      {
        code: "INVALID_EMAIL_OR_PASSWORD",
        message: "Invalid email or password",
      },
      "signinError",
    ],
    [
      { status: 429, message: "Too many attempts. Try again later." },
      "Too many attempts. Try again later.",
    ],
  ])("shows an actionable sign-in failure (%j)", async (error, message) => {
    mockSignInEmail.mockResolvedValue({ error });
    mockParams.mockReturnValue(
      new URLSearchParams({ email: "ada@example.com" }),
    );
    render(<SignInForm oauthProviders={NO_OAUTH_PROVIDERS} redesign />);
    fireEvent.change(screen.getByLabelText("password"), {
      target: { value: "password12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "signIn" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("offers password recovery with the full invitation continuation and never displays the token", () => {
    const target = "/en/invite/opaque-token?accept=1&ref=partner";
    mockParams.mockReturnValue(new URLSearchParams({ redirect: target }));

    render(<SignInForm oauthProviders={NO_OAUTH_PROVIDERS} redesign />);

    expect(screen.getByText("destination.invitation")).toBeVisible();
    const reset = new URL(
      screen
        .getByRole("link", { name: "forgotPassword" })
        .getAttribute("href")!,
      "https://www.aitcommunity.org",
    );
    expect(reset.pathname).toBe("/auth/forgot-password");
    expect(reset.searchParams.get("redirect")).toBe(target);
    expect(screen.getByLabelText("password")).toHaveAttribute(
      "type",
      "password",
    );
    fireEvent.click(screen.getByRole("button", { name: "showPassword" }));
    expect(screen.getByLabelText("password")).toHaveAttribute("type", "text");
  });

  it("www password sign-in navigates to the www landing, never apex", async () => {
    const wwwOrigin = "https://www.aitcommunity.org";
    const assign = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: {
        origin: wwwOrigin,
        href: `${wwwOrigin}/en/auth/signin`,
        assign,
      },
    });
    mockSignInEmail.mockResolvedValue({ error: null });

    render(<SignInForm oauthProviders={NO_OAUTH_PROVIDERS} />);

    fireEvent.change(screen.getByLabelText("EMAIL"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.change(screen.getByLabelText("PASSWORD"), {
      target: { value: "password12" },
    });
    fireEvent.click(screen.getByRole("button", { name: "signIn" }));

    const wwwLanding = `${wwwOrigin}/en/communities`;
    await waitFor(() => {
      expect(mockSignInEmail).toHaveBeenCalledWith({
        email: "ada@example.com",
        password: "password12",
        callbackURL: wwwLanding,
      });
      expect(assign).toHaveBeenCalledWith(wwwLanding);
    });
    expect(assign).not.toHaveBeenCalledWith(
      "https://aitcommunity.org/en/communities",
    );
    expect(mockPush).not.toHaveBeenCalledWith("/en/communities");
    expect(mockPush).not.toHaveBeenCalledWith(
      "https://aitcommunity.org/en/communities",
    );
  });
});
