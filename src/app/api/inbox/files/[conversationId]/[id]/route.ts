import { createCaller } from "@/server/api/root";
import { createTRPCContext } from "@/server/api/trpc";
import { TRPCError } from "@trpc/server";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ conversationId: string; id: string }> },
) {
  try {
    const ctx = await createTRPCContext({ headers: new Headers(req.headers) });
    const url = await createCaller(ctx).inbox.fileUrl(await params);
    return new Response(null, {
      status: 307,
      headers: { Location: url, "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof TRPCError)
      return new Response(null, {
        status:
          error.code === "UNAUTHORIZED"
            ? 401
            : error.code === "INTERNAL_SERVER_ERROR"
              ? 500
              : 404,
      });
    throw error;
  }
}
