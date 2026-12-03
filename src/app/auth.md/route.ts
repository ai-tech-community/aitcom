import { AUTH_MD } from "@/lib/agent-discovery";
import { markdownResponse } from "@/lib/agent-docs/respond";
import { CANONICAL_SITE_ORIGIN } from "@/lib/metadata";

export function GET() {
  return markdownResponse(AUTH_MD, `${CANONICAL_SITE_ORIGIN}/auth.md`);
}
