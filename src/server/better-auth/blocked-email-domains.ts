import { APIError } from "better-auth/api";

/**
 * Email domains that may not create an account or start a session.
 * Subdomains are blocked too. Add an entry only with evidence of abuse,
 * and say what that evidence was.
 */
const BLOCKED_EMAIL_DOMAINS: readonly string[] = [
  // December 2026: 60 automated accounts, 44 advert-only communities.
  "thereisnomoat.fyi",
];

export const BLOCKED_EMAIL_DOMAIN_CODE = "EMAIL_DOMAIN_BLOCKED";

export function isBlockedEmail(email: string): boolean {
  const domain = email
    .slice(email.lastIndexOf("@") + 1)
    .trim()
    .toLowerCase()
    .replace(/\.$/, "");
  return BLOCKED_EMAIL_DOMAINS.some(
    (blocked) => domain === blocked || domain.endsWith(`.${blocked}`),
  );
}

function assertEmailAllowed(email: string): void {
  if (!isBlockedEmail(email)) return;
  throw new APIError("FORBIDDEN", {
    code: BLOCKED_EMAIL_DOMAIN_CODE,
    message: "This email address can’t be used on AIT Community.",
  });
}

/**
 * `databaseHooks` guards. They sit on the rows rather than on one endpoint so
 * password, social and verify-link flows all pass through them.
 */
export function createBlockedEmailGuard(
  loadEmail: (userId: string) => Promise<string | undefined>,
) {
  return {
    beforeUserCreate: async (user: { email: string }): Promise<void> => {
      assertEmailAllowed(user.email);
    },
    // Accounts created before their domain was blocked must not sign in again.
    beforeSessionCreate: async (session: { userId: string }): Promise<void> => {
      const email = await loadEmail(session.userId);
      if (email) assertEmailAllowed(email);
    },
  };
}
