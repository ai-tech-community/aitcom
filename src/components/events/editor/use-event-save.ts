"use client";

import { useRef, useState } from "react";
import type { RouterInputs } from "@/trpc/react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { api } from "@/trpc/react";
import {
  buildEventSubmitPayload,
  getMutationErrorMessage,
  type EventEditorMode,
  type EventFormData,
} from "./event-form-model";

/**
 * Saving the editor: which mutation runs depends on the mode and the
 * viewer — an admin/owner creates or edits, a member submits for approval
 * or resubmits a rejected submission. `onSaved` runs after the lists that
 * show the event are refreshed.
 */
export function useEventSave({
  mode,
  communitySlug,
  eventId,
  canPublish,
  onSaved,
}: {
  mode: EventEditorMode;
  communitySlug: string;
  eventId?: number;
  /** Community admin/owner: creates publish directly instead of submitting. */
  canPublish: boolean;
  onSaved: () => void;
}) {
  const t = useTranslations("events");
  const utils = api.useUtils();
  const agendaLabels = useTranslations("eventMatchingEditor");
  type AgendaInput = Omit<
    RouterInputs["events"]["saveMatchingAgenda"],
    "eventId"
  >;
  const agendaInput = useRef<AgendaInput | undefined>(undefined);
  const [savedEventId, setSavedEventId] = useState<number>();
  const [agendaError, setAgendaError] = useState("");
  const persistAgenda = api.events.saveMatchingAgenda.useMutation();

  const done = async (message: string) => {
    toast.success(message);
    void utils.events.getCommunityEvents.invalidate();
    void utils.events.getMyEventSubmissions.invalidate();
    void utils.events.getPendingCommunityEvents.invalidate();
    // The form initializes once from this query. Refetch while it is still
    // mounted so reopening it cannot restore a cached, pre-save cover id.
    if (eventId) {
      await utils.events.getEventForEdit.invalidate({ eventId, communitySlug });
    }
    onSaved();
  };

  async function finish(id: number | undefined, message: string) {
    if (id && agendaInput.current) {
      setSavedEventId(id);
      setAgendaError("");
      try {
        await persistAgenda.mutateAsync({
          eventId: id,
          ...agendaInput.current,
        });
        await utils.events.matchingAgendaForEdit.invalidate({ eventId: id });
      } catch (error) {
        setAgendaError(
          getMutationErrorMessage(error, agendaLabels("saveError")),
        );
        return;
      }
    }
    await done(message);
  }

  const create = api.events.createEvent.useMutation({
    onSuccess: (event) => finish(event?.id ?? eventId, t("eventCreated")),
    onError: (e) =>
      toast.error(getMutationErrorMessage(e, t("eventCreateError"))),
  });
  const update = api.events.updateEvent.useMutation({
    onSuccess: (event) => finish(event?.id ?? eventId, t("eventUpdated")),
    onError: (e) =>
      toast.error(getMutationErrorMessage(e, t("eventUpdateError"))),
  });
  const submit = api.events.submitEvent.useMutation({
    onSuccess: (event) => finish(event?.id ?? eventId, t("eventSubmitted")),
    onError: (e) =>
      toast.error(getMutationErrorMessage(e, t("eventSubmitError"))),
  });
  const resubmit = api.events.resubmitEvent.useMutation({
    onSuccess: (event) => finish(event?.id ?? eventId, t("eventResubmitted")),
    onError: (e) =>
      toast.error(getMutationErrorMessage(e, t("eventResubmitError"))),
  });

  function save(form: EventFormData, agenda?: AgendaInput) {
    agendaInput.current = agenda;
    if (savedEventId) {
      void finish(savedEventId, agendaLabels("saved"));
      return;
    }
    const payload = buildEventSubmitPayload(form, mode, communitySlug);
    if (mode === "resubmit" && eventId)
      resubmit.mutate({ eventId, ...payload });
    else if (mode === "edit" && eventId) update.mutate({ eventId, ...payload });
    else if (canPublish)
      create.mutate({ ...payload, description: form.description.trim() });
    else submit.mutate({ ...payload, description: form.description.trim() });
  }

  return {
    save,
    agendaError,
    savedEventId,
    pending:
      persistAgenda.isPending ||
      create.isPending ||
      update.isPending ||
      submit.isPending ||
      resubmit.isPending,
  };
}
