import { markdownResponse } from "@/lib/agent-docs/respond";
import { SKILL_MD } from "@/lib/agent-skill";

export function GET() {
  return markdownResponse(SKILL_MD);
}
