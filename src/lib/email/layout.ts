import { contrastRatio, normalizeHexColor } from "@/lib/color/contrast";
import { resolveCommunityTheme } from "@/lib/communities/themes";

export type EmailBrand = {
  name: string;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  bannerAlt?: string | null;
  description?: string | null;
  themeId?: string | null;
  accentColor?: string | null;
};

export const EMAIL_SENDER = {
  name: "AIT Community",
  email: "noreply@mailer.aitcommunity.org",
} as const;

const platform: EmailBrand = {
  name: EMAIL_SENDER.name,
  logoUrl: "/logo-icon.png",
  accentColor: "#FF6900",
};

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function emailFrom(brand?: EmailBrand | null): string {
  const name = brand?.name.trim();
  if (!name) return `${EMAIL_SENDER.name} <${EMAIL_SENDER.email}>`;
  // Quote the display phrase so commas, angle brackets and quotes cannot
  // introduce additional addresses. The delivery mailbox is always ours.
  const phrase = name.replace(/[\r\n\t]+/g, " ").replace(/["\\]/g, "\\$&");
  return `"${phrase}" <${EMAIL_SENDER.email}>`;
}

/** Relative media paths in Payload are relative to the site, never to an inbox. */
function emailUrl(
  raw: string | null | undefined,
  preserveRelative = false,
): string | null {
  if (!raw) return null;
  try {
    const relative =
      raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\");
    const url = relative
      ? new URL(raw, "https://www.aitcommunity.org")
      : new URL(raw);
    if (
      relative &&
      preserveRelative &&
      url.origin === "https://www.aitcommunity.org"
    ) {
      return escapeHtml(raw);
    }
    return url.protocol === "https:" || url.protocol === "http:"
      ? escapeHtml(url.href)
      : null;
  } catch {
    return null;
  }
}

export type EmailLayoutOptions = {
  brand?: EmailBrand | null;
  title?: string;
  /** A literal suffix of title to typeset in italics. */
  titleEmphasis?: string;
  byline?: string;
  signature?: { closing: string; name: string };
  showBanner?: boolean;
  /** HTML fragments from the caller. Escape untrusted values before composing them. */
  body: string;
  footer?: string;
  action?: { label: string; url: string };
  lang?: string;
  preheader?: string;
};

const PAPER = "#FFFBEF";
const SERIF = "Georgia,'Times New Roman',serif";
const SANS = "Arial,Helvetica,sans-serif";

// Print inks complement the community's saved canvas. An explicit brand
// accent takes precedence, including a magazine's publishing color.
const themeInks = {
  plain: "#243E98",
  canal: "#243E98",
  meadow: "#285634",
  sunset: "#843650",
  night: "#292E4A",
};

const narrowLetter = `
.mail-edge{padding:0!important}
.mail-page{padding:22px 18px 24px!important}
.mail-title{font-size:42px!important;line-height:1.05!important;letter-spacing:-1.8px!important}
.mail-mast,.mail-byline,.mail-signature,.mail-action{display:block!important;text-align:left!important}
.mail-mast{font-size:20px!important}
.mail-byline{padding:0 0 9px!important;font-size:14px!important}
.mail-action-signed{padding-top:14px!important}
.mail-invite-copy>p:first-child{font-size:21px!important}`;

export const EMAIL_LAYOUT_STYLES = `
.mail-copy p{margin:0 0 16px}
.mail-copy a,.mail-footer a{text-decoration:underline}
.mail-copy h2,.mail-copy h3{line-height:1.25}
@media only screen and (max-width:540px){${narrowLetter}}
@container community-mail-preview (max-width:540px){${narrowLetter}}
`;

function renderTitle(title: string, emphasis?: string) {
  if (!emphasis || !title.endsWith(emphasis)) return escapeHtml(title);
  return `${escapeHtml(title.slice(0, -emphasis.length))}<i>${escapeHtml(emphasis)}</i>`;
}

export function renderEmailLayoutContent({
  brand,
  title,
  titleEmphasis,
  byline,
  signature,
  showBanner,
  body,
  action,
  footer,
  preheader,
}: EmailLayoutOptions): string {
  const sender = brand?.name.trim() ? brand : platform;
  const logo = emailUrl(sender.logoUrl);
  const banner = showBanner ? emailUrl(sender.bannerUrl) : null;
  const theme = resolveCommunityTheme(sender.themeId);
  const canvas = theme.id === "plain" ? "#E7E7DF" : theme.tokens.background;
  const accent =
    normalizeHexColor(sender.accentColor ?? "") ?? themeInks[theme.id];
  const headingInk = contrastRatio(accent, PAPER) >= 4.5 ? accent : "#242725";
  const buttonInk =
    contrastRatio(accent, "#FFFFFF") >= 4.5 ? "#FFFFFF" : "#000000";
  const buttonBorder = contrastRatio(accent, PAPER) >= 3 ? accent : "#696e69";
  const actionUrl = emailUrl(action?.url, true);
  const button =
    action && actionUrl
      ? `<table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="${accent}" style="border:1px solid ${buttonBorder};mso-padding-alt:14px 21px;"><a href="${actionUrl}" style="display:inline-block;padding:14px 21px;color:${buttonInk};font:bold 16px/20px ${SANS};text-decoration:none;mso-padding-alt:0;">${escapeHtml(action.label)}</a></td></tr></table>`
      : "";
  return `${preheader ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapeHtml(preheader)}</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${canvas}"><tr><td class="mail-edge" align="center" style="padding:30px 12px;">
<!--[if mso]><table role="presentation" width="620" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${PAPER}" style="width:100%;max-width:620px;table-layout:fixed;background-color:${PAPER};text-align:left;border-spacing:0;">
<tr><td class="mail-page" style="padding:24px;overflow-wrap:anywhere;word-wrap:break-word;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:5px solid ${accent};border-bottom:1px solid ${headingInk};"><tr>
<td class="mail-mast" valign="middle" style="padding:10px 8px 10px 0;color:${headingInk};font:bold 23px/1.2 ${SERIF};letter-spacing:-.6px;">${logo ? `<img src="${logo}" width="44" alt="" style="width:44px;height:auto;max-height:48px;object-fit:contain;vertical-align:middle;margin:0 9px 2px 0;border:0;">` : ""}${escapeHtml(sender.name.trim())}</td>
${byline ? `<td class="mail-byline" align="right" valign="middle" style="padding:10px 0;color:${headingInk};font:italic 16px/1.3 ${SERIF};">${escapeHtml(byline)}</td>` : ""}
</tr></table>
${title ? `<h1 class="mail-title" style="margin:21px 0 20px;color:${headingInk};font:normal ${byline ? 60 : 46}px/1.05 ${SERIF};letter-spacing:-2px;">${renderTitle(title, titleEmphasis)}</h1>` : ""}
${banner ? `<img src="${banner}" alt="${escapeHtml(sender.bannerAlt?.trim() ?? "")}" width="572" style="display:block;width:auto;max-width:100%;height:auto;border:0;color:${headingInk};font:16px/1.4 ${SANS};">` : ""}
${body ? `<div class="mail-copy${byline ? " mail-invite-copy" : ""}" style="padding-top:${banner || !title ? 20 : 0}px;color:#242725;font:17px/1.5 ${SANS};">${body}</div>` : ""}
${
  signature || button
    ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:20px;"><tr>
${signature ? `<td class="mail-signature" valign="middle" style="color:#242725;font:16px/1.4 ${SANS};">${escapeHtml(signature.closing)}<br><i style="color:${headingInk};font:italic 32px/1.1 ${SERIF};">${escapeHtml(signature.name)}</i></td>` : ""}
${button ? `<td class="mail-action${signature ? " mail-action-signed" : ""}" align="${signature ? "right" : "left"}" valign="middle">${button}</td>` : ""}
</tr></table>`
    : ""
}
${footer ? `<div class="mail-footer" style="border-top:1px solid #a7aec3;margin:26px 0 0;padding:14px 0 0;color:#535958;font:13px/1.55 ${SANS};">${footer}</div>` : ""}
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>`;
}

export function renderEmailLayout(options: EmailLayoutOptions): string {
  return `<!doctype html>
<html lang="${escapeHtml(options.lang ?? "en")}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<style>${EMAIL_LAYOUT_STYLES}</style></head>
<body style="margin:0;padding:0;font-family:${SANS};color:#242725;">
${renderEmailLayoutContent(options)}</body></html>`;
}
