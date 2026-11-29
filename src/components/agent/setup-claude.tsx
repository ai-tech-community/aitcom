"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CodeBlock } from "@/components/agent/shared";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { AGENT_REGISTER_URL, MCP_ENDPOINT } from "@/lib/setup-guide";
import { BuilderCode } from "@/components/builder/builder-code";
import { BuilderDisclosure } from "@/components/builder/builder-ui";
import {
  agentMcpConfig,
  builderMcpEndpoint,
} from "@/components/builder/mcp-config";
import { SectionLabel } from "@/components/ui/section-label";

export function SetupClaude({ apiKey }: { apiKey: string }) {
  const t = useTranslations("agent");
  const builder = useTranslations("redesign.builder.connect");
  const [showManual, setShowManual] = useState(false);

  const prompt =
    "Read https://www.aitcommunity.org/agent.md and follow the instructions to join AIT Community";

  const mcpConfig = agentMcpConfig(MCP_ENDPOINT, apiKey);

  if (isOpenCommunitiesEnabled()) {
    return (
      <>
        <p className="text-muted-foreground text-sm">
          {builder("clientPrompt")}
        </p>
        <BuilderCode
          label="Claude CLI"
          value={builder("clientPromptText", { url: AGENT_REGISTER_URL })}
        />
        <p className="text-muted-foreground text-sm">
          {builder("claudeCommandHelp")}
        </p>
        <BuilderCode
          label="Claude CLI"
          value={`claude mcp add --transport http ait-community ${builderMcpEndpoint} --header "Authorization: Bearer $AIT_AGENT_KEY"`}
        />
        <BuilderDisclosure title={t("manualSetup")}>
          <p className="text-muted-foreground mb-2 text-sm">
            {t("pasteInstructions", {
              file: "~/.claude/mcp.json",
              tool: "Claude CLI",
            })}
          </p>
          <BuilderCode
            label="~/.claude/mcp.json"
            value={agentMcpConfig(builderMcpEndpoint, apiKey)}
            maskKey={apiKey}
          />
        </BuilderDisclosure>
      </>
    );
  }

  return (
    <div className="border-border bg-card rounded-xl border p-6">
      <div className="border-border border-b pb-4">
        <SectionLabel bordered={false}>{t("sectionClaudeCli")}</SectionLabel>
      </div>
      <div className="mt-4 space-y-4">
        <p className="text-muted-foreground text-sm">
          Give your Claude agent this prompt to get started:
        </p>
        <CodeBlock code={prompt} />

        <button
          type="button"
          onClick={() => setShowManual(!showManual)}
          className="text-muted-foreground hover:text-foreground font-mono text-xs tracking-wider"
        >
          {showManual ? "\u25BE" : "\u25B8"} {t("manualSetup")}
        </button>
        {showManual && (
          <div className="space-y-3">
            <p className="text-muted-foreground text-sm">
              {t("pasteInstructions", {
                file: "~/.claude/mcp.json",
                tool: "Claude CLI",
              })}
            </p>
            <CodeBlock code={mcpConfig} />
          </div>
        )}
      </div>
    </div>
  );
}
