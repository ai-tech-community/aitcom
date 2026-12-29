import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it, vi } from "vitest";

vi.mock("next/server", () => ({
  after: vi.fn(),
}));

import { CANONICAL_PRODUCTION_ORIGIN } from "@/server/better-auth/base-url";
import {
  DEFAULT_HUB_MAIL_PREFS,
  HUB_MAIL_CASES,
  canSendHubMail,
  isHubDmConversation,
  resolveHubMailPrefs,
  unreadAnchorKey,
} from "./hub-mail-prefs";
import {
  backfillUnreadHubDmMail,
  hubConversationPath,
  hubDmMailCopy,
  localeFromCookieHeader,
  notifyUnreadHubDm,
  pinHubConversationUrl,
  renderHubDmPingHtml,
  scheduleUnreadHubDmNotify,
  type HubDmMailStore,
  type UnreadHubDm,
} from "./hub-dm-mail";

const SECRET_INVITE =
  "Welcome to AIT — here is the private onboarding copy you must never email.";

function memoryStore(init?: {
  prefs?: Partial<ReturnType<typeof resolveHubMailPrefs>>;
  email?: string;
  lastReadAt?: Date | null;
  unread?: UnreadHubDm[];
}): HubDmMailStore & { claims: string[] } {
  const claims: string[] = [];
  const claimSet = new Set<string>();
  return {
    claims,
    async getPrefs() {
      return init?.prefs === undefined ? null : { ...init.prefs };
    },
    async getRecipient() {
      if (init?.email === null) return null;
      return {
        email: init?.email ?? "member@example.org",
        lastReadAt: init?.lastReadAt ?? null,
      };
    },
    async claim(userId, conversationId, unreadAnchor) {
      const key = `${userId}:${conversationId}:${unreadAnchor}`;
      if (claimSet.has(key)) return false;
      claimSet.add(key);
      claims.push(key);
      return true;
    },
    async release(userId, conversationId, unreadAnchor) {
      const key = `${userId}:${conversationId}:${unreadAnchor}`;
      claimSet.delete(key);
    },
    async listUnreadDms() {
      return init?.unread ?? [];
    },
  };
}

describe("hub mail prefs", () => {
  it("defaults DM and mentions on and the other cases off when no row exists", () => {
    expect(resolveHubMailPrefs(null)).toEqual({
      dm: true,
      mention: true,
      postComment: true,
      forumReply: false,
      digest: false,
      agentJob: false,
    });
    expect(DEFAULT_HUB_MAIL_PREFS.dm).toBe(true);
    expect(HUB_MAIL_CASES).toEqual([
      "dm",
      "mention",
      "postComment",
      "forumReply",
      "digest",
      "agentJob",
    ]);
  });

  it("lets a member turn Hub DM mail off", () => {
    const prefs = resolveHubMailPrefs({ dm: false });
    expect(canSendHubMail(prefs, "dm")).toBe(false);
  });

  it("sends DM, mention and comment mail, and stores the other cases for later", () => {
    const allOn = resolveHubMailPrefs({
      dm: true,
      mention: true,
      postComment: true,
      forumReply: true,
      digest: true,
      agentJob: true,
    });
    expect(canSendHubMail(allOn, "dm")).toBe(true);
    expect(canSendHubMail(allOn, "mention")).toBe(true);
    expect(canSendHubMail({ ...allOn, mention: false }, "mention")).toBe(false);
    expect(canSendHubMail(allOn, "postComment")).toBe(true);
    expect(
      canSendHubMail({ ...allOn, postComment: false }, "postComment"),
    ).toBe(false);
    expect(canSendHubMail(allOn, "forumReply")).toBe(false);
    expect(canSendHubMail(allOn, "digest")).toBe(false);
    expect(canSendHubMail(allOn, "agentJob")).toBe(false);
  });

  it("only treats Hub DM conversations as mail-worthy", () => {
    expect(isHubDmConversation("dm")).toBe(true);
    expect(isHubDmConversation("agent")).toBe(false);
    expect(isHubDmConversation("space")).toBe(false);
  });
});

describe("hub DM ping mail", () => {
  it("sends a ping with a Hub conversation link and no message copy", async () => {
    const send = vi.fn().mockResolvedValue(true);
    const result = await notifyUnreadHubDm(
      memoryStore(),
      {
        recipientUserId: "member-1",
        conversationId: "conv-42",
        locale: "en",
        env: { VERCEL_ENV: "production" },
      },
      send,
    );

    expect(result).toBe("sent");
    expect(send).toHaveBeenCalledOnce();
    const payload = send.mock.calls[0]?.[0] as {
      to: string;
      locale: string;
      hubUrl: string;
      subject: string;
      html: string;
    };
    expect(payload.to).toBe("member@example.org");
    expect(payload.hubUrl).toBe(
      `${CANONICAL_PRODUCTION_ORIGIN}/en/messages/conv-42`,
    );
    expect(payload.hubUrl).not.toContain("https://aitcommunity.org/");
    expect(payload.hubUrl.startsWith("https://www.aitcommunity.org/")).toBe(
      true,
    );
    expect(payload.subject).toBe("You have a message in the community");
    expect(payload.html).toContain("Read your message");
    expect(payload.html).toContain(payload.hubUrl);
    expect(payload.html).not.toContain(SECRET_INVITE);
    expect(JSON.stringify(payload)).not.toContain(SECRET_INVITE);
  });

  it("does not send when the DM toggle is off", async () => {
    const send = vi.fn().mockResolvedValue(true);
    const result = await notifyUnreadHubDm(
      memoryStore({ prefs: { dm: false } }),
      { recipientUserId: "member-1", conversationId: "conv-42" },
      send,
    );
    expect(result).toBe("skipped_pref");
    expect(send).not.toHaveBeenCalled();
  });

  it("deduplicates so one unread conversation cannot spam", async () => {
    const store = memoryStore();
    const send = vi.fn().mockResolvedValue(true);
    const input = {
      recipientUserId: "member-1",
      conversationId: "conv-42",
    } as const;

    expect(await notifyUnreadHubDm(store, input, send)).toBe("sent");
    expect(await notifyUnreadHubDm(store, input, send)).toBe("skipped_dedupe");
    expect(send).toHaveBeenCalledOnce();
  });

  it("releases the claim when send fails so the next unread pass can land", async () => {
    const store = memoryStore();
    const send = vi
      .fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    const input = {
      recipientUserId: "member-1",
      conversationId: "conv-42",
    } as const;

    expect(await notifyUnreadHubDm(store, input, send)).toBe("failed");
    expect(await notifyUnreadHubDm(store, input, send)).toBe("sent");
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("releases the claim when send throws so a Resend blip cannot kill the streak", async () => {
    const store = memoryStore();
    const send = vi
      .fn()
      .mockRejectedValueOnce(new Error("resend down"))
      .mockResolvedValueOnce(true);
    const input = {
      recipientUserId: "member-1",
      conversationId: "conv-42",
    } as const;

    expect(await notifyUnreadHubDm(store, input, send)).toBe("failed");
    expect(await notifyUnreadHubDm(store, input, send)).toBe("sent");
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("renders EN and NL copy without a message body slot", () => {
    const en = hubDmMailCopy("en");
    const nl = hubDmMailCopy("nl");
    expect(en.subject).toMatch(/message in the community/i);
    expect(nl.subject).toMatch(/bericht in de community/i);
    expect(en.cta).toBe("Read your message");
    expect(nl.cta).toBe("Lees je bericht");

    const html = renderHubDmPingHtml(
      "en",
      "https://www.aitcommunity.org/en/messages/x",
    );
    expect(html).not.toMatch(/\{\{.*body.*\}\}/i);
    expect(html).not.toContain(SECRET_INVITE);
    expect(html).toContain("https://www.aitcommunity.org/en/messages/x");
  });

  it("keeps preview Hub links relative and pins production to www", () => {
    expect(hubConversationPath("nl", "conv-9")).toBe("/nl/messages/conv-9");
    expect(
      pinHubConversationUrl("/en/messages/conv-9", { VERCEL_ENV: "preview" }),
    ).toBe("/en/messages/conv-9");
    expect(
      pinHubConversationUrl("/en/messages/conv-9", {
        VERCEL_ENV: "production",
      }),
    ).toBe(`${CANONICAL_PRODUCTION_ORIGIN}/en/messages/conv-9`);
    expect(
      pinHubConversationUrl("/en/messages/conv-9", {
        VERCEL_ENV: "production",
        NEXT_PUBLIC_APP_URL: "https://aitcommunity.org",
      }),
    ).toBe(`${CANONICAL_PRODUCTION_ORIGIN}/en/messages/conv-9`);
    expect(localeFromCookieHeader("NEXT_LOCALE=nl; other=1")).toBe("nl");
    expect(localeFromCookieHeader("NEXT_LOCALE=en")).toBe("en");
  });
});

describe("unread Hub DM backfill", () => {
  it("pings each currently unread conversation once and skips a second run", async () => {
    const unread: UnreadHubDm[] = [
      {
        userId: "m1",
        conversationId: "c1",
        lastReadAt: null,
        email: "one@example.org",
      },
      {
        userId: "m2",
        conversationId: "c2",
        lastReadAt: null,
        email: "two@example.org",
      },
    ];
    const store = memoryStore({ unread });
    const send = vi.fn().mockResolvedValue(true);

    const first = await backfillUnreadHubDmMail(store, send, {
      env: { VERCEL_ENV: "production" },
    });
    const second = await backfillUnreadHubDmMail(store, send, {
      env: { VERCEL_ENV: "production" },
    });

    expect(first).toEqual({ scanned: 2, sent: 2 });
    expect(second).toEqual({ scanned: 2, sent: 0 });
    expect(send).toHaveBeenCalledTimes(2);
    const urls = send.mock.calls.map(
      (call) => (call[0] as { hubUrl: string }).hubUrl,
    );
    expect(urls).toContain(`${CANONICAL_PRODUCTION_ORIGIN}/en/messages/c1`);
    expect(urls).toContain(`${CANONICAL_PRODUCTION_ORIGIN}/en/messages/c2`);
  });

  it("does not backfill members who turned the DM toggle off", async () => {
    const store = memoryStore({
      prefs: { dm: false },
      unread: [
        {
          userId: "m1",
          conversationId: "c1",
          lastReadAt: null,
          email: "one@example.org",
        },
      ],
    });
    const send = vi.fn().mockResolvedValue(true);
    const result = await backfillUnreadHubDmMail(store, send);
    expect(result).toEqual({ scanned: 1, sent: 0 });
    expect(send).not.toHaveBeenCalled();
  });
});

describe("unread anchor", () => {
  it("changes after a read so a later DM can ping again", () => {
    expect(unreadAnchorKey(null)).toBe("never");
    const readAt = new Date("2026-08-31T12:00:00.000Z");
    expect(unreadAnchorKey(readAt)).toBe(readAt.toISOString());
    expect(unreadAnchorKey(readAt)).not.toBe(unreadAnchorKey(null));
  });
});

describe("Hub DM mail must outlive the serverless response", () => {
  const root = dirname(fileURLToPath(import.meta.url));

  it("hands after() the notify promise so waitUntil tracks claim + send", async () => {
    const { after } = await import("next/server");
    const scheduled: unknown[] = [];
    vi.mocked(after).mockImplementationOnce((task) => {
      scheduled.push(typeof task === "function" ? task() : task);
    });

    scheduleUnreadHubDmNotify({} as never, {
      recipientUserId: "member-1",
      conversationId: "conv-42",
    });

    expect(scheduled).toHaveLength(1);
    expect(scheduled[0]).toBeInstanceOf(Promise);
    await Promise.resolve(scheduled[0]).catch(() => undefined);
  });

  it("schedules inbox + sendDirectMessage pings through after(), not a bare void", () => {
    const impl = readFileSync(join(root, "hub-dm-mail.ts"), "utf8");
    const inbox = readFileSync(join(root, "../api/routers/inbox.ts"), "utf8");
    const dm = readFileSync(join(root, "../inbox/dm.ts"), "utf8");
    expect(impl).toContain("export function scheduleUnreadHubDmNotify");
    expect(impl).toMatch(/after\(\(\) => run\(\)\)/);
    expect(inbox).toContain("scheduleUnreadHubDmNotify");
    expect(dm).toContain("scheduleUnreadHubDmNotify");
    expect(inbox).not.toMatch(/void notifyUnreadHubDmForRecipient\s*\(/);
    expect(dm).not.toMatch(/void notifyUnreadHubDmForRecipient\s*\(/);
  });
});

describe("verify / signup / invite-token mail stay unchanged", () => {
  const root = dirname(fileURLToPath(import.meta.url));

  it("does not import hub DM mail into verification or Better Auth config", () => {
    const verify = readFileSync(
      join(root, "../better-auth/send-verification-email.ts"),
      "utf8",
    );
    const config = readFileSync(join(root, "../better-auth/config.ts"), "utf8");
    expect(verify).not.toContain("hub-dm-mail");
    expect(verify).toContain("Verify your email — AIT Community");
    expect(config).not.toContain("hub-dm-mail");
    expect(config).toContain("sendMemberWelcome");
    expect(config).toContain("sendVerificationEmail");
  });

  it("does not rewrite invite-token or signup welcome senders", () => {
    const email = readFileSync(join(root, "../email.ts"), "utf8");
    expect(email).toContain("export async function sendMemberWelcome");
    expect(email).toContain("export async function sendHackathonStaffInvite");
    expect(email).toContain("Welcome to AIT Community");
    expect(email).toContain(
      'action: { label: "Accept invitation", url: signupUrl }',
    );
    const welcome = email.slice(
      email.indexOf("export async function sendMemberWelcome"),
      email.indexOf("export async function sendHackathonStaffInvite"),
    );
    expect(welcome).not.toContain("sendHubDmPingEmail");
    expect(welcome).not.toContain("hubDmMailCopy");
  });
});
