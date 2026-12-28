/** @vitest-environment node */

import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";

import {
  BLOCKED_EMAIL_DOMAIN_CODE,
  createBlockedEmailGuard,
  isBlockedEmail,
} from "./blocked-email-domains";

const PASSWORD = "a-secure-password-123";

type Row = Record<string, unknown>;

function createAuth({ guarded }: { guarded: boolean }, users: Row[] = []) {
  const store = {
    user: users,
    session: [] as Row[],
    account: [] as Row[],
    verification: [] as Row[],
  };
  const sendVerificationEmail = vi.fn(async () => undefined);
  const guard = createBlockedEmailGuard(
    async (userId) =>
      store.user.find((row) => row.id === userId)?.email as string | undefined,
  );
  const options = (withGuard: boolean) => ({
    baseURL: "https://www.aitcommunity.org",
    secret: "test-secret-for-blocked-domains-at-least-32-chars",
    database: memoryAdapter(store),
    emailAndPassword: { enabled: true },
    emailVerification: { sendOnSignUp: true, sendVerificationEmail },
    databaseHooks: withGuard
      ? {
          user: { create: { before: guard.beforeUserCreate } },
          session: { create: { before: guard.beforeSessionCreate } },
        }
      : {},
  });
  return {
    auth: betterAuth(options(guarded)),
    guardedAuth: betterAuth(options(true)),
    store,
    sendVerificationEmail,
  };
}

describe("isBlockedEmail", () => {
  it.each([
    "bot@thereisnomoat.fyi",
    "Bot@ThereIsNoMoat.FYI",
    "bot@mail.thereisnomoat.fyi",
    "bot@thereisnomoat.fyi.",
  ])("blocks %s", (email) => {
    expect(isBlockedEmail(email)).toBe(true);
  });

  it.each([
    "member@example.com",
    "member@notthereisnomoat.fyi",
    "member@thereisnomoat.fyi.example.com",
    "thereisnomoat.fyi@example.com",
  ])("allows %s", (email) => {
    expect(isBlockedEmail(email)).toBe(false);
  });
});

describe("blocked email guard inside Better Auth", () => {
  it("refuses sign-up without creating a user or sending mail", async () => {
    const { auth, store, sendVerificationEmail } = createAuth({
      guarded: true,
    });

    await expect(
      auth.api.signUpEmail({
        body: { email: "bot@thereisnomoat.fyi", password: PASSWORD, name: "B" },
      }),
    ).rejects.toMatchObject({
      status: "FORBIDDEN",
      body: { code: BLOCKED_EMAIL_DOMAIN_CODE },
    });
    expect(store.user).toHaveLength(0);
    expect(store.session).toHaveLength(0);
    expect(sendVerificationEmail).not.toHaveBeenCalled();
  });

  it("refuses sign-in for an account that predates the block", async () => {
    const { auth, guardedAuth, store } = createAuth({ guarded: false });
    const body = { email: "bot@thereisnomoat.fyi", password: PASSWORD };
    await auth.api.signUpEmail({ body: { ...body, name: "B" } });
    const sessionsBefore = store.session.length;

    await expect(guardedAuth.api.signInEmail({ body })).rejects.toMatchObject({
      status: "FORBIDDEN",
      body: { code: BLOCKED_EMAIL_DOMAIN_CODE },
    });
    expect(store.session).toHaveLength(sessionsBefore);
  });

  it("lets other domains sign up and sign in", async () => {
    const { auth, store } = createAuth({ guarded: true });
    const body = { email: "member@example.com", password: PASSWORD };
    await auth.api.signUpEmail({ body: { ...body, name: "M" } });
    await expect(auth.api.signInEmail({ body })).resolves.toMatchObject({
      user: { email: "member@example.com" },
    });
    expect(store.user).toHaveLength(1);
  });
});

it("is registered on the real auth config", () => {
  const config = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "config.ts"),
    "utf8",
  );
  expect(config).toContain("before: blockedEmailGuard.beforeUserCreate");
  expect(config).toContain("before: blockedEmailGuard.beforeSessionCreate");
});
