// The calendar invite handed to an event email must reach Resend as an
// attachment with its iTIP content type, or mail clients show no invite.
import { beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.fn();
const template = vi.hoisted(() => vi.fn());

vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));
vi.mock("@/env", () => ({ env: { RESEND_API_KEY: "re_test" } }));
vi.mock("@/server/email-template", () => ({
  escapeHtml: (s: string) => s,
  renderEmailFromTemplate: template,
  REGISTRATION_CONFIRMATION_TEMPLATE_KEY: "event-registration-confirmation",
}));

const {
  sendRegistrationConfirmation,
  sendWaitlistPromotion,
  sendCancellationConfirmation,
  sendEventChangedEmail,
  sendEventCancelledEmail,
} = await import("./email");

const EVENT = {
  eventTitle: "Builders night",
  eventDate: "2 Nov 2026",
  eventTime: "19:00–22:00 CET (Europe/Amsterdam)",
  eventLocation: "Amsterdam",
  eventSlug: "builders-night",
};
const INVITE = {
  filename: "invite.ics",
  content: "BEGIN:VCALENDAR\r\nEND:VCALENDAR",
  contentType: "text/calendar; charset=utf-8; method=REQUEST",
};

describe("event emails with a calendar invite", () => {
  beforeEach(() => {
    template.mockReset();
    send.mockReset();
    send.mockResolvedValue({ data: { id: "em_1" }, error: null });
  });

  it.each([
    ["registration confirmation", sendRegistrationConfirmation],
    ["waitlist promotion", sendWaitlistPromotion],
    ["cancellation", sendCancellationConfirmation],
    ["event changed", sendEventChangedEmail],
    ["event cancelled", sendEventCancelledEmail],
  ])("%s attaches the invite", async (_name, sendEmail) => {
    const brand = { name: "North Dock Makers", logoUrl: "/north-dock.png" };
    await sendEmail("ada@example.com", "Ada", { ...EVENT, brand }, INVITE);

    expect(send).toHaveBeenCalledTimes(1);
    const [message] = send.mock.calls[0]! as [
      {
        from: string;
        html: string;
        attachments: {
          filename: string;
          content: Buffer;
          contentType: string;
        }[];
      },
    ];
    expect(message.from).toContain(brand.name);
    expect(message.html).toContain(brand.name);
    expect(message.html).toContain("/north-dock.png");
    expect(message.html).not.toContain("AIT Community");
    expect(message.attachments).toHaveLength(1);
    expect(message.attachments[0]!.filename).toBe("invite.ics");
    expect(message.attachments[0]!.contentType).toBe(INVITE.contentType);
    expect(message.attachments[0]!.content.toString("utf-8")).toBe(
      INVITE.content,
    );
  });

  it("keeps the organizer's edited template inside the community identity", async () => {
    template.mockResolvedValue({
      subject: "See you on Friday",
      html: "<p>Meet at the blue door.</p>",
    });
    await sendRegistrationConfirmation("ada@example.com", "Ada", {
      ...EVENT,
      brand: { name: "Canal Book Club" },
    });

    const [message] = send.mock.calls[0]! as [
      { subject: string; html: string },
    ];
    expect(message.subject).toBe("See you on Friday");
    expect(message.html).toContain("<p>Meet at the blue door.</p>");
    expect(message.html).toContain("Canal Book Club");
    expect(message.html).not.toContain("AIT Community");
  });

  it("sends no attachment when there is no invite", async () => {
    await sendRegistrationConfirmation("ada@example.com", "Ada", EVENT);
    expect(send.mock.calls[0]![0]).toMatchObject({ attachments: undefined });
  });

  it("makes paid event confirmation retries idempotent and surfaces delivery failures", async () => {
    await sendRegistrationConfirmation(
      "ada@example.com",
      "Ada",
      EVENT,
      INVITE,
      "payment-order-1",
    );
    expect(send.mock.calls[0]![1]).toEqual({
      idempotencyKey: "payment-order-1",
    });
    send.mockResolvedValueOnce({
      data: null,
      error: { message: "provider details" },
    });
    await expect(
      sendRegistrationConfirmation(
        "ada@example.com",
        "Ada",
        EVENT,
        INVITE,
        "payment-order-1",
      ),
    ).rejects.toThrow("Registration email could not be delivered.");
  });

  it("waits and tries once more when sending too fast", async () => {
    vi.useFakeTimers();
    send
      .mockResolvedValueOnce({
        data: null,
        error: { name: "rate_limit_exceeded", message: "Too many requests" },
      })
      .mockResolvedValueOnce({ data: { id: "em_2" }, error: null });

    const sent = sendEventChangedEmail("ada@example.com", "Ada", EVENT, INVITE);
    await vi.advanceTimersByTimeAsync(1000);

    await expect(sent).resolves.toBe(true);
    expect(send).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it("reports a send Resend refused", async () => {
    send.mockResolvedValueOnce({
      data: null,
      error: { name: "validation_error", message: "bad address" },
    });
    await expect(
      sendEventCancelledEmail("bad", "Ada", EVENT, INVITE),
    ).resolves.toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
