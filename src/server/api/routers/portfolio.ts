import { and, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { portfolioInput } from "@/lib/portfolio";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import { memberProfiles, portfolioPieces } from "@/server/db/schema";

export const portfolioRouter = createTRPCRouter({
  save: protectedProcedure
    .input(portfolioInput)
    .mutation(async ({ ctx, input }) => {
      const ownerId = ctx.session.user.id;
      const { id, ...piece } = input;
      await ctx.db.transaction(async (tx) => {
        const [profile] = await tx
          .select({ id: memberProfiles.userId })
          .from(memberProfiles)
          .where(eq(memberProfiles.userId, ownerId))
          .for("update");
        if (!profile) throw new TRPCError({ code: "PRECONDITION_FAILED" });
        if (piece.featured) {
          await tx
            .update(portfolioPieces)
            .set({ featured: false })
            .where(
              and(
                eq(portfolioPieces.ownerId, ownerId),
                eq(portfolioPieces.featured, true),
              ),
            );
        }
        if (id) {
          const [updated] = await tx
            .update(portfolioPieces)
            .set(piece)
            .where(
              and(
                eq(portfolioPieces.id, id),
                eq(portfolioPieces.ownerId, ownerId),
              ),
            )
            .returning({ id: portfolioPieces.id });
          if (!updated) throw new TRPCError({ code: "NOT_FOUND" });
        } else {
          await tx.insert(portfolioPieces).values({ ...piece, ownerId });
        }
      });
    }),
  remove: protectedProcedure
    .input(z.object({ id: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      await ctx.db
        .delete(portfolioPieces)
        .where(
          and(
            eq(portfolioPieces.id, input.id),
            eq(portfolioPieces.ownerId, ctx.session.user.id),
          ),
        );
    }),
});
