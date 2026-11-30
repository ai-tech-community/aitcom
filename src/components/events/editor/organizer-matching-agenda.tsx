"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { api } from "@/trpc/react";
import { Button } from "@/components/ui/button";
import { SectionLabel } from "@/components/ui/section-label";
import { getMutationErrorMessage } from "./event-form-model";
import {
  agendaFromServer,
  agendaTimezone,
  prepareAgenda,
  type AgendaDraft,
  type AgendaWindow,
} from "./matching-agenda-model";
import { MatchingAgendaFields } from "./sections/matching-agenda-fields";

export function OrganizerMatchingAgenda({
  eventId,
  communitySlug,
  ...window
}: AgendaWindow & { eventId: number; communitySlug: string }) {
  const t = useTranslations("eventMatchingEditor");
  const query = api.events.matchingAgendaForEdit.useQuery({ eventId });
  const utils = api.useUtils();
  const [override, setOverride] = useState<AgendaDraft>();
  const [error, setError] = useState("");
  const mutation = api.events.saveMatchingAgenda.useMutation();
  if (query.isError)
    return (
      <Button variant="outline" onClick={() => void query.refetch()}>
        {t("retryAgenda")}
      </Button>
    );
  if (!query.data) return null;
  const timezone = agendaTimezone(window.timezone);
  const draft = override ?? agendaFromServer(query.data, timezone);
  return (
    <form
      className="border-border space-y-5 border-t py-6"
      onSubmit={async (event) => {
        event.preventDefault();
        setError("");
        const result = prepareAgenda(draft, window);
        if (result.error) return setError(t(result.error));
        try {
          await mutation.mutateAsync({ eventId, ...result.data });
          await utils.events.matchingAgendaForEdit.invalidate({ eventId });
          setOverride(undefined);
          toast.success(t("saved"));
        } catch (e) {
          setError(getMutationErrorMessage(e, t("saveError")));
        }
      }}
    >
      <SectionLabel as="h2" bordered={false}>
        {t("title")}
      </SectionLabel>
      {query.data.stale && (
        <p className="text-sm" role="status">
          {t("stale")}
        </p>
      )}
      <fieldset disabled={mutation.isPending}>
        <MatchingAgendaFields
          {...{ draft, communitySlug, timezone }}
          onChange={setOverride}
        />
      </fieldset>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <Button
        type="submit"
        disabled={(!override && !query.data.stale) || mutation.isPending}
      >
        {t("save")}
      </Button>
    </form>
  );
}
