import { AIT_GITHUB_URL } from "@/lib/site-organization";

export { AIT_GITHUB_URL };
export const AIT_SOURCE_URL = `${AIT_GITHUB_URL}/aitcom`;

export const SITE_LEGAL_LINKS = [
  { href: "/about", label: "about" },
  { href: "/contact", label: "contact" },
  { href: "/developers", label: "developers" },
  { href: "/privacy", label: "privacy" },
  { href: "/terms", label: "terms" },
  { href: "/security", label: "security" },
] as const;

export const SITE_SOCIAL_LINKS = [
  { href: AIT_GITHUB_URL, label: "github" },
  { href: "https://discord.gg", label: "discord" },
  { href: "https://x.com", label: "x" },
  { href: "https://linkedin.com", label: "linkedin" },
] as const;

export const SITE_STUDIO_LINK = {
  href: "https://klevox.com",
  label: "studioName",
} as const;
