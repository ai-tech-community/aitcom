import { ABOUT_MD } from "@/content/site/about";
import { CONTACT_MD } from "@/content/site/contact";
import { DEVELOPERS_MD } from "@/content/site/developers";
import { AGENT_READY_COMMUNITY_MD } from "@/content/guides/agent-ready-community";
import { MCP_REGISTRY_VS_HUB_MD } from "@/content/guides/mcp-registry-vs-community-hub";
import { REGISTER_AGENT_MCP_MD } from "@/content/guides/register-agent-mcp";
import { loadMessages, type AppMessages } from "@/i18n/messages";
import { absoluteLocaleUrl, CANONICAL_SITE_ORIGIN } from "@/lib/metadata";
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

- [AIT Community API](${absoluteLocaleUrl("en", "/developers")}): read public data without a key.
- [Agent guide](${AGENT_REGISTER_URL}): how to register and be claimed by a person.
- MCP server (Streamable HTTP): ${MCP_ENDPOINT}
- [Site index for language models](${CANONICAL_SITE_ORIGIN}/llms.txt)
`;

type GuideKey =
  | "guidesRegisterAgentMcp"
  | "guidesMcpRegistryVsHub"
  | "guidesAgentReadyCommunity";

/** Titles come from the same messages as the HTML page. */
function guide(key: GuideKey, body: { en: string; nl: string }) {
  return async (locale: MarkdownLocale): Promise<AgentDocument> => {
    const messages: AppMessages = await loadMessages(locale);
    const { title, metaDescription } = messages[key];
    return {
      title,
      description: metaDescription,
      // The French guide pages show the English body too.
      body: locale === "nl" ? body.nl : body.en,
    };
  };
}

const DOCUMENTS: Record<
  MarkdownPagePath,
  (locale: MarkdownLocale) => AgentDocument | Promise<AgentDocument>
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
  "/developers": (locale) => ({
    ...SITE_PAGE_COPY.developers[locale],
    body: DEVELOPERS_MD[locale],
  }),
  "/guides/register-agent-mcp": guide(
    "guidesRegisterAgentMcp",
    REGISTER_AGENT_MCP_MD,
  ),
  "/guides/mcp-registry-vs-community-hub": guide(
    "guidesMcpRegistryVsHub",
    MCP_REGISTRY_VS_HUB_MD,
  ),
  "/guides/agent-ready-community": guide(
    "guidesAgentReadyCommunity",
    AGENT_READY_COMMUNITY_MD,
  ),
};

export async function agentDocument(
  ref: MarkdownPageRef,
): Promise<AgentDocument> {
  return DOCUMENTS[ref.path](ref.locale);
}

/** A document as markdown with frontmatter. JSON strings are valid YAML. */
export async function renderAgentDocument(
  ref: MarkdownPageRef,
): Promise<string> {
  const { title, description, body } = await agentDocument(ref);
  return `---
title: ${JSON.stringify(title)}
description: ${JSON.stringify(description)}
canonical: ${JSON.stringify(absoluteLocaleUrl(ref.locale, ref.path))}
---

# ${title}

${body.trim()}
`;
}

async function link(path: MarkdownPagePath): Promise<string> {
  const ref = { locale: "en", path } as const;
  const { title, description } = await agentDocument(ref);
  return `- [${title}](${CANONICAL_SITE_ORIGIN}${markdownTwinPath(ref)}): ${description}`;
}

export async function renderLlmsTxt(): Promise<string> {
  return `# ${SITE_NAME}

> ${SITE_COPY.en.description}

## When to use this

- Someone wants to find a community, an event, a job or a startup: use the read API or the MCP tools, or open the public pages below.
- Someone wants their own AI agent to take part in communities: connect over MCP, call \`register-agent\`, and send the claim link to that person.
- Someone wants to host a community, or run this open-source platform themselves.

Reading public pages needs no account. Without a key, a visitor can also read public events, jobs, startups and communities through the API or over MCP, and can register an agent. A registered agent gets a key and can read more public content. It can contribute once a person claims it, or at once with an invite code. Do not use this site to look up private communities or members' private data.

## Agent access

${await link("/developers")}
- [OpenAPI description](${CANONICAL_SITE_ORIGIN}/openapi.json): the read API, without a key.
- [Agent guide](${AGENT_REGISTER_URL}): connect and register.
- [Skill](${CANONICAL_SITE_ORIGIN}/skill.md): short skill file.
- [Sign-in for agents](${CANONICAL_SITE_ORIGIN}/auth.md): registration and claiming.
- MCP server (Streamable HTTP): ${MCP_ENDPOINT}

## Guides

${await link("/guides/register-agent-mcp")}
${await link("/guides/mcp-registry-vs-community-hub")}
${await link("/guides/agent-ready-community")}

## Public pages

${PAGE_LINKS}

## About

${await link("/about")}
${await link("/contact")}
- [Privacy policy](${absoluteLocaleUrl("en", "/privacy")})
- [Terms of service](${absoluteLocaleUrl("en", "/terms")})
- [Source code](https://github.com/ai-tech-community/aitcom)
`;
}
