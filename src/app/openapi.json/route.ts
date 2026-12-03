import { openApiDocument } from "@/lib/public-api/openapi";

export function GET() {
  return Response.json(openApiDocument(), {
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}
