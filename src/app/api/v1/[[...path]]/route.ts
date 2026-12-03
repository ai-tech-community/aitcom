import {
  handlePublicApiGet,
  methodNotAllowed,
  preflight,
} from "@/server/public-api/http";

export const dynamic = "force-dynamic";

/** The public read API. `src/lib/public-api/contract.ts` lists its paths. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ path?: string[] }> },
) {
  return handlePublicApiGet(request, (await params).path ?? []);
}

export {
  methodNotAllowed as DELETE,
  methodNotAllowed as PATCH,
  methodNotAllowed as POST,
  methodNotAllowed as PUT,
  preflight as OPTIONS,
};
