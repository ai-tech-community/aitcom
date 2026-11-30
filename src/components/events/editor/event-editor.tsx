"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import { DEFAULT_EVENT_TIMEZONE } from "@/lib/event-time";
import { cn } from "@/lib/utils";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { api } from "@/trpc/react";
import { useRouter } from "@/i18n/navigation";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { editorChecklist, finishedSections } from "./editor-checklist";
import {
  EditorSection,
  EDITOR_SECTIONS,
  type EditorSectionId,
} from "./editor-layout";
import { EditorSectionNav } from "./editor-section-nav";
import { EditorSummaryPane } from "./editor-summary-pane";
import { EditorTopBar } from "./editor-top-bar";
import {
  formFromEditData,
  newEventForm,
  type EventEditorMode,
  type EventFormData,
} from "./event-form-model";
import { MatchingAgendaFields } from "./sections/matching-agenda-fields";
import {
  agendaFromServer,
  agendaTimezone,
  emptyAgenda,
  prepareAgenda,
  type AgendaDraft,
} from "./matching-agenda-model";
import { questionProblems } from "./questions-editor-model";
import { AudienceSection } from "./sections/audience-section";
import { BasicsSection } from "./sections/basics-section";
import { CurationSection } from "./sections/curation-section";
import { ImportSection } from "./sections/import-section";
import { RegistrationSection } from "./sections/registration-section";
import { WhenSection } from "./sections/when-section";
import { WhereSection } from "./sections/where-section";
import { useEventConflicts } from "./use-event-conflicts";
import { useEventSave } from "./use-event-save";

function browserTimeZone(): string {
  try {
    return (
      Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_EVENT_TIMEZONE
    );
  } catch {
    return DEFAULT_EVENT_TIMEZONE;
  }
}

const FORM_ID = "event-editor-form";

/**
 * The event editor: create, edit or resubmit a community event. A
 * full-screen workspace like the course builder — a top bar with the one
 * orange action, the section menu on the left, the form in the middle
 * (scrolling on its own), and on wide screens a right pane with what is
 * still missing and a live preview. The page route has already checked who
 * may open it; the server checks again on save.
 */
export function EventEditor({
  communitySlug,
  communityName,
  mode,
  eventId,
  canPublish,
  title,
  subtitle,
}: {
  communitySlug: string;
  communityName: string;
  mode: EventEditorMode;
  eventId?: number;
  /** Community admin/owner: publishes directly and sees curation fields. */
  canPublish: boolean;
  title: string;
  subtitle?: string;
}) {
  const t = useTranslations("events");
  const redesign = isOpenCommunitiesEnabled();
  const te = useTranslations("events.editor");
  const ta = useTranslations("eventMatchingEditor");
  const router = useRouter();
  const backHref = `/communities/${communitySlug}/events`;
  const isEditing = mode !== "create";
  const scrollRef = useRef<HTMLDivElement>(null);

  const editData = api.events.getEventForEdit.useQuery(
    { eventId: eventId ?? 0, communitySlug },
    { enabled: isEditing && !!eventId },
  );

  const storedAgenda = api.events.matchingAgendaForEdit.useQuery(
    { eventId: eventId ?? 0 },
    { enabled: isEditing && !!eventId },
  );
  const [agendaEdits, setAgendaEdits] = useState<AgendaDraft>();
  const canEditAgenda = !isEditing || !!storedAgenda.data;
  const [form, setForm] = useState<EventFormData | null>(
    isEditing ? null : () => newEventForm(browserTimeZone()),
  );
  useEffect(() => {
    if (isEditing && editData.data && form === null) {
      setForm(formFromEditData(editData.data));
    }
  }, [isEditing, editData.data, form]);

  const update = (patch: Partial<EventFormData>) =>
    setForm((current) => (current ? { ...current, ...patch } : current));

  const conflicts = useEventConflicts({
    form: form ?? newEventForm(DEFAULT_EVENT_TIMEZONE),
    enabled: form !== null,
    excludeEventId: isEditing ? eventId : undefined,
    onApplySlot: (slot) => update(slot),
  });

  const initialTimezone = agendaTimezone(editData.data?.timezone);
  const agenda =
    agendaEdits ??
    (storedAgenda.data
      ? agendaFromServer(storedAgenda.data, initialTimezone)
      : emptyAgenda);
  const original = editData.data;
  const changedWindow =
    !!original &&
    !!form &&
    (original.date !== form.date ||
      original.startTime !== form.startTime ||
      original.endTime !== form.endTime ||
      initialTimezone !== form.timezone);
  const external = !!form?.sourceUrl.trim();
  const needsAgendaSave =
    !external &&
    canEditAgenda &&
    (agendaEdits !== undefined ||
      ((changedWindow || storedAgenda.data?.stale) && agenda.enabled));
  const preparedAgenda =
    form && needsAgendaSave
      ? prepareAgenda(agenda, { ...form, endDate: original?.endDate })
      : undefined;

  const { save, pending, savedEventId, agendaError } = useEventSave({
    mode,
    communitySlug,
    eventId,
    canPublish,
    onSaved: () => router.push(backHref),
  });

  const [triedSave, setTriedSave] = useState(false);
  const problems = form ? questionProblems(form.registrationQuestions) : {};
  const hasQuestionProblems =
    !form?.sourceUrl.trim() && Object.keys(problems).length > 0;

  // Stable per mode/role: the section menu watches these elements.
  const sections = useMemo(
    () =>
      EDITOR_SECTIONS.filter(
        (id: EditorSectionId) =>
          (id !== "import" || mode === "create") &&
          (id !== "curation" || canPublish) &&
          (id !== "matchingAgenda" || canEditAgenda),
      ),
    [mode, canPublish, canEditAgenda],
  );
  const checklist = form ? editorChecklist(form, mode) : [];
  const finished = finishedSections(checklist);

  const submitLabel =
    mode === "resubmit"
      ? t("resubmitForApproval")
      : mode === "edit"
        ? te("saveChanges")
        : canPublish
          ? t("createEvent")
          : t("submitForApproval");

  const descriptionMissing =
    mode === "create" && !!form && form.description.trim().length === 0;
  const descriptionError =
    triedSave && descriptionMissing ? te("descriptionRequired") : null;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setTriedSave(true);
    const behavior =
      redesign && window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth";
    if (mode === "create" && !form?.description.trim()) {
      document
        .getElementById("basics")
        ?.scrollIntoView({ behavior, block: "start" });
      return;
    }
    if (hasQuestionProblems) {
      document
        .getElementById("registration")
        ?.scrollIntoView({ behavior, block: "start" });
      return;
    }
    if (preparedAgenda?.error) {
      document
        .getElementById("matchingAgenda")
        ?.scrollIntoView({ behavior, block: "start" });
      return;
    }
    if (form) save(form, preparedAgenda?.data);
  }

  let body: React.ReactNode;
  if (isEditing && editData.isError) {
    body = (
      <div className="p-6">
        <ErrorState
          description={te("loadError")}
          onRetry={() => void editData.refetch()}
        />
      </div>
    );
  } else if (!form) {
    body = (
      <div className="mx-auto max-w-3xl space-y-4 p-6" aria-busy="true">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  } else {
    const summary = (
      <EditorSummaryPane
        form={form}
        checklist={checklist}
        communityName={communityName}
      />
    );
    body = (
      <div className="grid min-h-0 flex-1 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_20rem]">
        <aside className="border-border relative hidden overflow-y-auto border-r lg:block">
          <EditorSectionNav
            sections={sections}
            finished={finished}
            scrollRoot={scrollRef}
          />
        </aside>

        {/* `relative` on every scrolling column: Radix Select and Checkbox
            render hidden, absolutely positioned native inputs; without a
            positioned scroll box they escape it and stretch the page. */}
        <div
          ref={scrollRef}
          className={cn(
            "relative min-w-0 overflow-y-auto scroll-smooth",
            redesign && "motion-reduce:scroll-auto",
          )}
        >
          <form
            id={FORM_ID}
            onSubmit={onSubmit}
            className={cn(
              "mx-auto max-w-3xl px-4 py-8 sm:px-8",
              redesign &&
                "max-sm:[&_button]:min-h-11 max-sm:[&_input]:min-h-11",
            )}
          >
            {triedSave && hasQuestionProblems ? (
              <p
                role="alert"
                className="border-destructive/40 bg-destructive/10 text-destructive mb-6 rounded-md border px-3 py-2 text-sm"
              >
                {te("questions.fixBeforeSaving")}
              </p>
            ) : null}
            {agendaError && (
              <p role="alert" className="text-destructive mb-5 text-sm">
                {ta("partialSave")} {agendaError}
              </p>
            )}
            <fieldset disabled={!!savedEventId || pending} className="min-w-0">
              {sections.includes("import") ? (
                <ImportSection
                  form={form}
                  update={update}
                  communitySlug={communitySlug}
                />
              ) : null}
              <BasicsSection
                form={form}
                update={update}
                descriptionError={descriptionError}
              />
              <AudienceSection form={form} update={update} />
              <WhenSection form={form} update={update} conflicts={conflicts} />
              <WhereSection form={form} update={update} />
              <RegistrationSection
                form={form}
                update={update}
                problems={problems}
                showProblems={triedSave}
              />
            </fieldset>
            {canEditAgenda && (
              <EditorSection id="matchingAgenda" title={ta("title")}>
                {external ? (
                  <p className="text-muted-foreground text-sm sm:col-span-2">
                    {ta("externalEvent")}
                  </p>
                ) : (
                  <fieldset
                    className="min-w-0 sm:col-span-2"
                    disabled={pending}
                  >
                    {storedAgenda.data?.stale && (
                      <p className="mb-3 text-sm" role="status">
                        {ta("stale")}
                      </p>
                    )}
                    <MatchingAgendaFields
                      draft={agenda}
                      onChange={setAgendaEdits}
                      communitySlug={communitySlug}
                      timezone={agendaTimezone(form.timezone)}
                    />
                    {triedSave && preparedAgenda?.error && (
                      <p role="alert" className="text-destructive mt-3 text-sm">
                        {ta(preparedAgenda.error)}
                      </p>
                    )}
                  </fieldset>
                )}
              </EditorSection>
            )}
            {storedAgenda.isError && isEditing && (
              <button type="button" onClick={() => void storedAgenda.refetch()}>
                {ta("retryAgenda")}
              </button>
            )}
            {canPublish ? (
              <fieldset disabled={!!savedEventId || pending}>
                <CurationSection form={form} update={update} />
              </fieldset>
            ) : null}
          </form>
          {/* Narrower screens: the checklist and preview follow the form. */}
          <div className="border-border mx-auto max-w-3xl border-t xl:hidden">
            {summary}
          </div>
        </div>

        <aside className="border-border relative hidden overflow-y-auto border-l xl:block">
          {summary}
        </aside>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:h-[calc(100dvh-var(--shell-top-offset)-var(--shell-header-border))]">
      <EditorTopBar
        backHref={backHref}
        backLabel={communityName}
        title={title}
        subtitle={subtitle}
        formId={FORM_ID}
        submitLabel={savedEventId ? ta("save") : submitLabel}
        pending={
          pending ||
          !form ||
          (isEditing &&
            (storedAgenda.isLoading ||
              (storedAgenda.isError && !!changedWindow)))
        }
      />
      {body}
    </div>
  );
}
