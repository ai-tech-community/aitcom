import { describe, expect, it } from "vitest";
import {
  emailFrom,
  renderEmailLayout,
  renderEmailLayoutContent,
} from "./layout";

const options = {
  brand: {
    name: "Canal & Code",
    logoUrl: "/media/canal.png",
    themeId: "canal",
  },
  title: "You're on the list",
  body: "<p>See you on Thursday.</p>",
  action: { label: "View meetup", url: "/en/events/meet?day=1&view=member" },
};

describe("email layout", () => {
  it("keeps the sender and action readable as text with images blocked", () => {
    const html = renderEmailLayout(options);
    expect(html).toContain(">Canal &amp; Code</td>");
    expect(html).toContain(">View meetup</a>");
    expect(html).toContain(
      'src="https://www.aitcommunity.org/media/canal.png"',
    );
    expect(html).toContain('href="/en/events/meet?day=1&amp;view=member"');
    expect(html).toContain("#E0F4FE");
    expect(html).not.toContain("AIT Community");
    expect(html).toContain(renderEmailLayoutContent(options));
  });

  it("keeps a name-only community distinct from the platform sender", () => {
    const html = renderEmailLayout({
      ...options,
      brand: { name: "Night School" },
    });
    expect(html).toContain(">Night School</td>");
    expect(html).not.toContain("<img");
    expect(renderEmailLayout({ ...options, brand: undefined })).toContain(
      ">AIT Community</td>",
    );
  });

  it("uses readable button text on light and dark accents", () => {
    const button = (accentColor: string) =>
      /<a href="[^"]+" style="([^"]+)"/.exec(
        renderEmailLayout({
          ...options,
          brand: { name: "Museum", accentColor },
        }),
      )?.[1];
    expect(
      renderEmailLayout({
        ...options,
        brand: { name: "Observatory", accentColor: "#fff" },
      }),
    ).toContain("border:1px solid #696e69");
    expect(button("#abc")).toContain("color:#000000");
    expect(button("#123")).toContain("color:#FFFFFF");
  });

  it("escapes plain text, rejects unsafe URLs and ignores invalid colors", () => {
    const html = renderEmailLayout({
      ...options,
      title: "<script>",
      brand: {
        name: "<img>",
        logoUrl: "javascript:alert(1)",
        accentColor: "red;background:url(bad)",
      },
      action: { label: "Go", url: "data:text/html,hi" },
      preheader: "<preview>",
      lang: 'en" onclick="bad',
    });
    expect(html).toContain("&lt;img&gt;");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;preview&gt;");
    expect(html).not.toMatch(
      /<img|javascript:|data:text|url\(bad\)| onclick="bad/,
    );
  });

  it("renders a real invitation banner, personal byline and signed closing as live text", () => {
    const brand = {
      name: "Canal Code Club",
      bannerUrl: "/media/people.jpg",
      bannerAlt: 'A workshop in "West"',
    };
    const layout = {
      ...options,
      brand,
      byline: "An invitation from Jo & Sam",
      title: "Come build with us.",
      titleEmphasis: "with us.",
      signature: { closing: "See you there,", name: "Jo <Sam>" },
    };
    const html = renderEmailLayout({ ...layout, showBanner: true });
    expect(html).toContain(
      'src="https://www.aitcommunity.org/media/people.jpg"',
    );
    expect(html).toContain('alt="A workshop in &quot;West&quot;"');
    expect(html).toContain("An invitation from Jo &amp; Sam");
    expect(html).toContain("Come build <i>with us.</i>");
    expect(html).toContain("See you there,<br>");
    expect(html).toContain("Jo &lt;Sam&gt;");
    expect(renderEmailLayout(layout)).not.toContain("/media/people.jpg");
    expect(
      renderEmailLayout({
        ...layout,
        brand: { name: brand.name },
        showBanner: true,
      }),
    ).not.toContain("<img");
  });

  it("quotes community names in From while retaining the verified mailbox", () => {
    expect(emailFrom()).toBe("AIT Community <noreply@mailer.aitcommunity.org>");
    expect(emailFrom({ name: 'West, "Room"\r\nBcc: Other' })).toBe(
      '"West, \\"Room\\" Bcc: Other" <noreply@mailer.aitcommunity.org>',
    );
  });
});
