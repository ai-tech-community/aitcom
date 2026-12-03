import { apiCatalog } from "@/lib/public-api/openapi";

/** RFC 9727: where the API's description and documentation are. */
export function GET() {
  return new Response(JSON.stringify(apiCatalog()), {
    headers: {
      "Content-Type":
        'application/linkset+json;profile="https://www.rfc-editor.org/info/rfc9727"',
      "Cache-Control": "public, max-age=3600",
    },
  });
}
