import { act, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../messages/en.json";
import { AgentQuickStart } from "./agent-quick-start";
import { agentMcpConfig, builderMcpEndpoint } from "./builder/mcp-config";

const mocks = vi.hoisted(() => ({
  quickSetup: vi.fn(),
  generateInviteCode: vi.fn(),
  checkConnection: vi.fn().mockResolvedValue({ data: { ok: true } }),
}));

const credential = "ait_test_parity";
const result = {
  agent: {
    id: "fixture-agent",
    name: "Fixture agent",
    avatar: null,
    bio: null,
    visibilityMode: "visible",
    status: "active",
  },
  apiKey: credential,
  keyPrefix: "ait_test",
};

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => true,
}));
vi.mock("@/i18n/navigation", () => ({ Link: "a" }));
vi.mock("./builder/builder-key-controls", () => ({
  useBuilderKeyControls: () => ({ fullKey: null }),
}));
vi.mock("./builder/builder-mcp-check", () => ({ BuilderMcpCheck: () => null }));
vi.mock("@/trpc/react", () => ({
  api: {
    agentManagement: {
      listUnclaimedAgents: { useQuery: () => ({ data: { agents: [] } }) },
      claimAgent: { useMutation: () => ({ mutate: vi.fn() }) },
      quickSetup: {
        useMutation: ({
          onSuccess,
        }: {
          onSuccess: (value: typeof result) => void;
        }) => ({
          mutate: (input: unknown) => {
            mocks.quickSetup(input);
            onSuccess(result);
          },
        }),
      },
      listInviteCodes: { useQuery: () => ({ data: [] }) },
      generateInviteCode: {
        useMutation: () => ({ mutate: mocks.generateInviteCode }),
      },
      testConnection: { useQuery: () => ({ refetch: mocks.checkConnection }) },
    },
    useUtils: () => ({
      agentManagement: { getKeyInfo: { invalidate: vi.fn() } },
    }),
  },
}));

function openFirstConnection() {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <AgentQuickStart onSetupComplete={vi.fn()} />
    </NextIntlClientProvider>,
  );
}

describe("redesigned agent onboarding parity", () => {
  beforeEach(() => vi.clearAllMocks());

  it("keeps invite generation on the Claude setup step after creating an agent", () => {
    openFirstConnection();
    expect(screen.queryByRole("button", { name: /generate code/i })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Claude CLI/i }));
    expect(mocks.quickSetup).toHaveBeenCalledWith({ tool: "claude-cli" });
    fireEvent.click(screen.getByRole("button", { name: /generate code/i }));
    expect(mocks.generateInviteCode).toHaveBeenCalledWith();
  });

  it("runs the existing account-level connection status query for the new owner", async () => {
    openFirstConnection();
    expect(
      screen.queryByRole("button", { name: "Check assistant activity" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Claude CLI/i }));
    await act(async () =>
      fireEvent.click(
        screen.getByRole("button", { name: "Check assistant activity" }),
      ),
    );
    expect(mocks.checkConnection).toHaveBeenCalledWith();
  });

  it("copies the manual Claude configuration with the same server and credential", async () => {
    const clipboard = vi.fn().mockResolvedValue(undefined);
    const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: clipboard },
    });
    try {
      openFirstConnection();
      fireEvent.click(screen.getByRole("button", { name: /Claude CLI/i }));
      fireEvent.click(screen.getByText("Manual Setup"));
      const copy = screen.getByRole("button", {
        name: "Copy ~/.claude/mcp.json",
      });
      expect(copy).toBeVisible();
      await act(async () => fireEvent.click(copy));
      expect(clipboard).toHaveBeenCalledWith(
        agentMcpConfig(builderMcpEndpoint, credential),
      );
    } finally {
      if (original) Object.defineProperty(navigator, "clipboard", original);
      else Reflect.deleteProperty(navigator, "clipboard");
    }
  });
});
