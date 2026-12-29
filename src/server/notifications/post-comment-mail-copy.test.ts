import { describe, expect, it } from "vitest";

import { renderMemberPingHtml } from "./member-ping-mail";
import { postCommentMailCopy } from "./post-comment-mail-copy";

const mail = {
  commenterName: "Jane <b>Doe</b>",
  communityName: "GIF\nLab",
  isVideo: false,
};

describe("post comment mail", () => {
  it("names who and where on one line, in each language", () => {
    expect(postCommentMailCopy("en", mail).subject).toBe(
      "Jane <b>Doe</b> commented on your post in GIF Lab",
    );
    expect(postCommentMailCopy("nl", mail).subject).toBe(
      "Jane <b>Doe</b> reageerde op je bericht in GIF Lab",
    );
    expect(postCommentMailCopy("fr", { ...mail, isVideo: true }).subject).toBe(
      "Jane <b>Doe</b> a commenté votre vidéo dans GIF Lab",
    );
  });

  it("escapes the commenter's name and links to the post and the switch", () => {
    const html = renderMemberPingHtml(
      "en",
      postCommentMailCopy("en", mail),
      mail,
      { post: "/en/communities/gif-lab", manage: "/en/dashboard/settings" },
    );
    expect(html).not.toContain("<b>");
    expect(html).toContain("Jane &lt;b&gt;Doe&lt;/b&gt;");
    expect(html).toContain('href="/en/communities/gif-lab"');
    expect(html).toContain('href="/en/dashboard/settings"');
  });
});
