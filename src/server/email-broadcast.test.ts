import { beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn());

vi.mock("@/env", () => ({ env: { RESEND_API_KEY: "test-key" } }));
vi.mock("@/server/payload", () => ({ getPayloadClient: vi.fn() }));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));

import { sendBroadcastEmail } from "./email";

describe("sendBroadcastEmail", () => {
  beforeEach(() => {
    send.mockReset();
    send.mockResolvedValue({ error: null });
  });

  it("uses the sending community in the envelope, HTML and plain text", async () => {
    const brand = {
      name: "Harbor Club",
      logoUrl: "/harbor.png",
      bannerUrl: "/harbor-meetup.jpg",
    };
    await sendBroadcastEmail(
      "a@example.test",
      "Bring a friend",
      "Hello <everyone>!\nFriday at six.",
      { label: "Join us", url: "https://example.test/rsvp" },
      brand,
    );
    const [message] = send.mock.calls[0]! as [
      { from: string; html: string; text: string },
    ];
    expect(message.from).toContain("Harbor Club");
    expect(message.from).toContain("noreply@mailer.aitcommunity.org");
    expect(message.html).toContain("Harbor Club");
    expect(message.html).toContain("/harbor.png");
    expect(message.html).toContain("/harbor-meetup.jpg");
    expect(message.html).toContain("Hello &lt;everyone&gt;!<br>Friday at six.");
    expect(message.html).toContain('href="https://example.test/rsvp"');
    expect(message.text).toContain("Harbor Club · Manage notifications:");
  });

  it("links 'Manage notifications' to the email preferences on Settings", async () => {
    expect(await sendBroadcastEmail("a@example.test", "Hi", "Body")).toBe(true);

    const manage =
      "https://www.aitcommunity.org/en/dashboard/settings#notifications";
    const message = send.mock.calls[0]![0] as { html: string; text: string };
    expect(message.html).toContain(`href="${manage}"`);
    expect(message.text).toContain(`Manage notifications: ${manage}`);
    expect(message.html).not.toContain("/dashboard/notifications");
  });
});
