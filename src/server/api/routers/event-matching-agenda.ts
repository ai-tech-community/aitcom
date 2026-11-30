import { z } from "zod";
import { protectedProcedure } from "@/server/api/trpc";
import {
  matchingAgendaForEdit,
  myMatchingAgenda,
  saveMatchingAgenda,
  saveMatchingAgendaInput,
} from "@/server/events/matching-agenda";

const eventInput = z.object({ eventId: z.number().int().positive() });

export const eventMatchingAgendaProcedures = {
  matchingAgendaForEdit: protectedProcedure
    .input(eventInput)
    .query(({ ctx, input }) =>
      matchingAgendaForEdit(ctx.db, ctx.session.user.id, input.eventId),
    ),
  myMatchingAgenda: protectedProcedure
    .input(eventInput)
    .query(({ ctx, input }) =>
      myMatchingAgenda(ctx.db, ctx.session.user.id, input.eventId),
    ),
  saveMatchingAgenda: protectedProcedure
    .input(saveMatchingAgendaInput)
    .mutation(({ ctx, input }) =>
      saveMatchingAgenda(ctx.db, ctx.session.user.id, input),
    ),
};
