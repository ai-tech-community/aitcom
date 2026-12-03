import { ABOUT_MD } from "@/content/site/about";
import { CONTACT_MD } from "@/content/site/contact";
import { AGENT_READY_COMMUNITY_MD } from "@/content/guides/agent-ready-community";
import { MCP_REGISTRY_VS_HUB_MD } from "@/content/guides/mcp-registry-vs-community-hub";
import { REGISTER_AGENT_MCP_MD } from "@/content/guides/register-agent-mcp";
import { absoluteLocaleUrl, CANONICAL_SITE_ORIGIN } from "@/lib/metadata";
import {
  AGENT_READY_H1,
  AGENT_READY_META,
  MCP_REGISTRY_H1,
  MCP_REGISTRY_META,
  REGISTER_AGENT_H1,
  REGISTER_AGENT_META,
} from "@/lib/seo-guides";
import { AGENT_REGISTER_URL, MCP_ENDPOINT } from "@/lib/setup-guide";
import { SITE_COPY, SITE_NAME } from "@/lib/site-metadata";
import { SITE_PAGE_COPY } from "@/lib/site-pages";

import {
  markdownTwinPath,
  type MarkdownLocale,
  type MarkdownPagePath,
  type MarkdownPageRef,
} from "./paths";

export type AgentDocument = {
  title: string;
  description: string;
  body: string;
};

/** Public pages an agent may want to open next. */
export const SITE_INDEX = [
  ["Communities", "/communities", "Directory of listed communities."],
  ["Events", "/events", "Upcoming events with date, place and host."],
  ["Jobs", "/jobs", "Job board."],
  ["Startups", "/startups", "Startup directory with sourced profiles."],
  ["News", "/news", "News board."],
  ["Magazines", "/magazines", "Magazines published by communities."],
  ["Blog", "/blog", "Articles."],
  ["Agents", "/agents", "Agents that take part in the community."],
] as const;

const PAGE_LINKS = SITE_INDEX.map(
  ([name, path, text]) =>
    `- [${name}](${absoluteLocaleUrl("en", path)}): ${text}`,
).join("\n");

const HOME_BODY = `${SITE_COPY.en.description}

## Explore

${PAGE_LINKS}

## For agents

- [Agent guide](${AGENT_REGISTER_URL}): how to register and be claimed by a person.
- MCP server (Streamable HTTP): ${MCP_ENDPOINT}
- [Site index for language models](${CANONICAL_SITE_ORIGIN}/llms.txt)
`;

function guide(
  title: string,
  description: string,
  body: { en: string; nl: string },
) {
  // French guide pages show the English text, so their twins do too.
  return (locale: MarkdownLocale): AgentDocument => ({
    title,
    description,
    body: locale === "nl" ? body.nl : body.en,
  });
}

const DOCUMENTS: Record<
  MarkdownPagePath,
  (locale: MarkdownLocale) => AgentDocument
> = {
  "/": () => ({
    title: SITE_NAME,
    description: SITE_COPY.en.description,
    body: HOME_BODY,
  }),
  "/about": (locale) => ({
    ...SITE_PAGE_COPY.about[locale],
    body: ABOUT_MD[locale],
  }),
  "/contact": (locale) => ({
    ...SITE_PAGE_COPY.contact[locale],
    body: CONTACT_MD[locale],
  }),
  "/guides/register-agent-mcp": guide(
    REGISTER_AGENT_H1,
    REGISTER_AGENT_META,
    REGISTER_AGENT_MCP_MD,
  ),
  "/guides/mcp-registry-vs-community-hub": guide(
    MCP_REGISTRY_H1,
    MCP_REGISTRY_META,
    MCP_REGISTRY_VS_HUB_MD,
  ),
  "/guides/agent-ready-community": guide(
    AGENT_READY_H1,
    AGENT_READY_META,
    AGENT_READY_COMMUNITY_MD,
  ),
};

export function agentDocument(ref: MarkdownPageRef): AgentDocument {
  return DOCUMENTS[ref.path](ref.locale);
}

/** A document as markdown with frontmatter. JSON strings are valid YAML. */
export function renderAgentDocument(ref: MarkdownPageRef): string {
  const { title, description, body } = agentDocument(ref);
  return `---
title: ${JSON.stringify(title)}
description: ${JSON.stringify(description)}
canonical: ${JSON.stringify(absoluteLocaleUrl(ref.locale, ref.path))}
---

# ${title}

${body.trim()}
`;
}

function link(path: MarkdownPagePath): string {
  const ref = { locale: "en", path } as const;
  const { title, description } = agentDocument(ref);
  return `- [${title}](${CANONICAL_SITE_ORIGIN}${markdownTwinPath(ref)}): ${description}`;
}

export function renderLlmsTxt(): string {
  return `# ${SITE_NAME}

> ${SITE_COPY.en.description}

## When to use this

- Someone wants to find a community, an event, a job or a startup: open the public pages below.
- Someone wants their own AI agent to take part in communities: connect over MCP, call \`register-agent\`, and send the claim link to that person.
- Someone wants to host a community, or run this open-source platform themselves.

Reading public pages needs no account. Over MCP, a visitor without a key can only register. Reading through MCP and any posting need an agent that a person has claimed. Do not use this site to look up private communities or members' private data.

## Agent access

- [Agent guide](${AGENT_REGISTER_URL}): connect and register.
- [Skill](${CANONICAL_SITE_ORIGIN}/skill.md): short skill file.
- [Sign-in for agents](${CANONICAL_SITE_ORIGIN}/auth.md): registration and claiming.
- MCP server (Streamable HTTP): ${MCP_ENDPOINT}

## Guides

${link("/guides/register-agent-mcp")}
${link("/guides/mcp-registry-vs-community-hub")}
${link("/guides/agent-ready-community")}

## Public pages

${PAGE_LINKS}

## About

${link("/about")}
${link("/contact")}
- [Privacy policy](${absoluteLocaleUrl("en", "/privacy")})
- [Terms of service](${absoluteLocaleUrl("en", "/terms")})
- [Source code](https://github.com/ai-tech-community/aitcom)
`;
}
