import { agentSkillsIndex } from "@/lib/agent-skill";

export function GET() {
  return Response.json(agentSkillsIndex(), {
    headers: { "Access-Control-Allow-Origin": "*" },
  });
}
