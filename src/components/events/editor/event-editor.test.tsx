// The event editor page: which sections each viewer gets, what saving
// sends (asserted on the mutation call, not the result), and that an
// unfinished question stops the save.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../../messages/en.json";

interface MutationOptions {
  onSuccess?: (event?: { id: number }) => void | Promise<void>;
}

const m = vi.hoisted(() => ({
  create: vi.fn(),
  submit: vi.fn(),
  update: vi.fn(),
  resubmit: vi.fn(),
  push: vi.fn(),
  saveAgenda: vi.fn(),
  agenda: null as unknown,
  invalidateEdit: vi.fn(async () => undefined),
  editData: null as unknown,
  options: {} as Record<string, MutationOptions>,
}));

function mutation(key: string, mutate: ReturnType<typeof vi.fn>) {
  return {
    useMutation: (options: MutationOptions) => {
      m.options[key] = options;
      return { mutate, isPending: false };
    },
  };
}

vi.mock("@/trpc/react", () => ({
  api: {
    communities: {
      getMembers: {
        useInfiniteQuery: () => ({
          data: {
            pages: [{ items: [{ userId: "one", displayName: "Alice" }] }],
          },
        }),
      },
    },
    events: {
      matchingAgendaForEdit: { useQuery: () => ({ data: m.agenda }) },
      saveMatchingAgenda: {
        useMutation: () => ({ mutateAsync: m.saveAgenda, isPending: false }),
      },
      getEventForEdit: {
        useQuery: (_input: unknown, opts: { enabled: boolean }) => ({
          data: opts.enabled ? m.editData : undefined,
          isError: false,
          refetch: vi.fn(),
        }),
      },
      checkConflicts: {
        useQuery: () => ({
          data: undefined,
          isFetching: false,
          isError: false,
          refetch: vi.fn(),
        }),
      },
      importEventFromUrl: mutation("import", vi.fn()),
      createEvent: mutation("create", m.create),
      submitEvent: mutation("submit", m.submit),
      updateEvent: mutation("update", m.update),
      resubmitEvent: mutation("resubmit", m.resubmit),
    },
    audiences: {
      list: {
        useQuery: () => ({
          data: [{ slug: "builders", name: "Builders" }],
          isLoading: false,
        }),
      },
    },
    useUtils: () => ({
      events: {
        matchingAgendaForEdit: { invalidate: vi.fn() },
        getCommunityEvents: { invalidate: vi.fn() },
        getMyEventSubmissions: { invalidate: vi.fn() },
        getPendingCommunityEvents: { invalidate: vi.fn() },
        getEventForEdit: { invalidate: m.invalidateEdit },
      },
    }),
  },
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
  useRouter: () => ({ push: m.push }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
// jsdom has no layout; the editor scrolls to an unfinished question.
Element.prototype.scrollIntoView = vi.fn();

import { EventEditor } from "./event-editor";

function renderEditor(
  props: Partial<React.ComponentProps<typeof EventEditor>> = {},
) {
  return render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <EventEditor
        communitySlug="builders"
        communityName="Builders"
        mode="create"
        canPublish
        title="Create event"
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

function fillRequired() {
  fireEvent.change(screen.getByLabelText(en.events.eventTitle), {
    target: { value: "Builders night" },
  });
  fireEvent.change(screen.getByLabelText(en.events.eventDescription), {
    target: { value: "A night for builders." },
  });
  fireEvent.change(screen.getByLabelText(en.events.eventDate), {
    target: { value: "2026-11-02" },
  });
  fireEvent.change(screen.getByLabelText(en.events.eventLocation), {
    target: { value: "Amsterdam" },
  });
}

function save(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  m.editData = null;
  m.agenda = null;
  m.saveAgenda.mockReset();
  m.options = {};
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("EventEditor — sections", () => {
  it("gives an admin creating an event every section, in order", () => {
    renderEditor();
    const nav = screen.getByRole("navigation", {
      name: en.events.editor.sectionsNav,
    });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => a.textContent),
    ).toEqual([
      "Start from a link",
      "Basics",
      "Who it's for",
      "When",
      "Where",
      "Registration",
      "Networking agenda",
      "Curation",
    ]);
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => a.getAttribute("href")),
    ).toEqual([
      "#import",
      "#basics",
      "#audience",
      "#when",
      "#where",
      "#registration",
      "#matchingAgenda",
      "#curation",
    ]);
  });

  it("keeps every scrolling column a positioned box", () => {
    // Radix Select/Checkbox add hidden, absolutely positioned native inputs.
    // An unpositioned scroll column lets them escape, the page itself then
    // scrolls, and the editor frame slides out of view (seen 2026-09-30).
    renderEditor();
    const scrollers = [...document.querySelectorAll("div, aside")].filter(
      (el) => el.classList.contains("overflow-y-auto"),
    );
    expect(scrollers.length).toBeGreaterThanOrEqual(3);
    for (const el of scrollers) expect(el).toHaveClass("relative");
  });

  it("hides curation from members, and the link import when editing", () => {
    renderEditor({ canPublish: false });
    expect(document.getElementById("curation")).toBeNull();
    expect(document.getElementById("import")).not.toBeNull();
  });
});

describe("EventEditor — saving", () => {
  it("publishes an admin's event with its questions", () => {
    renderEditor();
    fillRequired();
    fireEvent.click(
      screen.getByRole("button", { name: en.events.editor.questions.add }),
    );
    fireEvent.change(
      screen.getByPlaceholderText(
        en.events.editor.questions.questionPlaceholder,
      ),
      { target: { value: "What do you hope to learn?" } },
    );
    fireEvent.click(screen.getByLabelText(en.events.editor.questions.required));
    save(en.events.createEvent);

    expect(m.submit).not.toHaveBeenCalled();
    expect(m.create).toHaveBeenCalledTimes(1);
    expect(m.create.mock.calls[0]![0]).toMatchObject({
      communitySlug: "builders",
      title: "Builders night",
      date: "2026-11-02",
      location: "Amsterdam",
      registrationQuestions: [
        {
          type: "short_text",
          label: "What do you hope to learn?",
          required: true,
        },
      ],
    });
  });

  // This exercises creation, a failed agenda save and a retry in the full editor.
  it("saves a networking-only agenda and retries against the original event", async () => {
    renderEditor();
    fillRequired();
    fireEvent.change(screen.getByLabelText(en.events.eventStartTime), {
      target: { value: "09:00" },
    });
    fireEvent.change(screen.getByLabelText(en.events.eventEndTime), {
      target: { value: "10:00" },
    });
    fireEvent.click(screen.getByLabelText(en.eventMatchingEditor.enable));
    const minutes = screen.getByLabelText(en.eventMatchingEditor.duration);
    expect(minutes).toHaveValue(10);
    fireEvent.change(minutes, { target: { value: "15" } });
    fireEvent.click(screen.getByLabelText("Alice"));
    fireEvent.click(
      screen.getByRole("button", { name: en.eventMatchingEditor.addTable }),
    );
    expect(
      screen.getByLabelText(en.eventMatchingEditor.tableLabel),
    ).toHaveValue("Table 1");
    fireEvent.change(screen.getByLabelText(en.eventMatchingEditor.tableLabel), {
      target: { value: "Atrium" },
    });
    fireEvent.change(screen.getByLabelText(en.eventMatchingEditor.tableColor), {
      target: { value: "purple" },
    });

    m.saveAgenda
      .mockRejectedValueOnce(new Error("Try again"))
      .mockResolvedValueOnce({});
    save(en.events.createEvent);
    await act(async () => m.options.create?.onSuccess?.({ id: 17 }));
    expect(m.saveAgenda).toHaveBeenCalledWith({
      eventId: 17,
      enabled: true,
      meetingMinutes: 15,
      attendeeIds: ["one"],
      tables: [{ id: expect.any(String), label: "Atrium", color: "purple" }],
      program: [],
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      en.eventMatchingEditor.partialSave,
    );
    expect(m.push).not.toHaveBeenCalled();
    save(en.eventMatchingEditor.save);
    await waitFor(() => expect(m.push).toHaveBeenCalled());
    expect(m.saveAgenda).toHaveBeenCalledTimes(2);
    expect(m.saveAgenda.mock.calls[1]).toEqual(m.saveAgenda.mock.calls[0]);
    expect(m.create).toHaveBeenCalledTimes(1);
  }, 15_000);

  it("prevents an event save when networking lacks a time window", () => {
    renderEditor();
    fillRequired();
    fireEvent.click(screen.getByLabelText(en.eventMatchingEditor.enable));
    save(en.events.createEvent);
    expect(screen.getByRole("alert")).toHaveTextContent(
      en.eventMatchingEditor.invalidWindow,
    );
    expect(m.create).not.toHaveBeenCalled();
  });

  it("submits a member's event for approval", () => {
    renderEditor({ canPublish: false });
    fillRequired();
    save(en.events.submitForApproval);
    expect(m.create).not.toHaveBeenCalled();
    expect(m.submit).toHaveBeenCalledTimes(1);
  });

  it("shows a validation error and does not save when Description is empty", () => {
    renderEditor();
    fillRequired();
    fireEvent.change(screen.getByLabelText(en.events.eventDescription), {
      target: { value: "   " },
    });
    save(en.events.createEvent);

    expect(m.create).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      en.events.editor.descriptionRequired,
    );
  });

  it("stops at an unfinished question and says what to fix", () => {
    renderEditor();
    fillRequired();
    fireEvent.click(
      screen.getByRole("button", { name: en.events.editor.questions.add }),
    );
    save(en.events.createEvent);

    expect(m.create).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      en.events.editor.questions.fixBeforeSaving,
    );
    expect(
      screen.getByText(en.events.editor.questions.problem.label),
    ).toBeInTheDocument();
  });

  it("drops the questions for an event people register for elsewhere", () => {
    renderEditor();
    fillRequired();
    fireEvent.click(screen.getByLabelText(en.eventMatchingEditor.enable));
    fireEvent.change(screen.getByLabelText(en.events.editor.externalLink), {
      target: { value: "https://lu.ma/x" },
    });
    expect(
      screen.getByText(en.events.editor.externalNoQuestions),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText(en.eventMatchingEditor.enable)).toBeNull();
    save(en.events.createEvent);
    expect(m.create.mock.calls[0]![0]).toMatchObject({
      sourceUrl: "https://lu.ma/x",
      registrationQuestions: [],
    });
  });

  it("goes back to the community's events after saving", async () => {
    renderEditor();
    await m.options.create?.onSuccess?.();
    expect(m.push).toHaveBeenCalledWith("/communities/builders/events");
  });
});

describe("EventEditor — editing", () => {
  const EDIT_DATA = {
    title: "Builders night",
    summary: "",
    description: "",
    type: "meetup",
    date: "2026-11-02",
    startTime: "19:00",
    endTime: "22:00",
    timezone: "Europe/Amsterdam",
    location: "Amsterdam",
    format: "in-person",
    region: "",
    country: "",
    city: "",
    focus: "",
    level: "",
    audience: [{ slug: "builders", name: "Builders" }],
    sourceUrl: "",
    aitFitScore: "",
    tags: "",
    curatedByAgent: false,
    discoverySource: "",
    confidenceScore: "",
    lastVerifiedAt: "",
    videoUrl: "",
    maxAttendees: "40",
    registrationQuestions: [
      {
        id: "q1",
        type: "single_choice",
        label: "Level",
        required: false,
        options: [
          { id: "a", label: "New" },
          { id: "b", label: "Daily" },
        ],
      },
    ],
    coverImageId: null,
    coverImageUrl: null,
  };

  it("regenerates a stale agenda when the organizer saves without edits", async () => {
    m.editData = EDIT_DATA;
    m.agenda = {
      configured: true,
      stale: true,
      meetingMinutes: 10,
      attendees: [],
      program: [],
    };
    renderEditor({ mode: "edit", eventId: 7 });
    await screen.findByText(en.eventMatchingEditor.stale);
    save(en.events.editor.saveChanges);
    await act(async () => m.options.update?.onSuccess?.({ id: 7 }));
    expect(m.saveAgenda).toHaveBeenCalledWith({
      eventId: 7,
      enabled: true,
      meetingMinutes: 10,
      attendeeIds: [],
      tables: [],
      program: [],
    });
  });

  it("restores organizer program times in the event timezone and preserves selected names", async () => {
    m.editData = EDIT_DATA;
    m.agenda = {
      configured: true,
      meetingMinutes: 20,
      attendees: [{ userId: "elsewhere", name: "Bob" }],
      tables: [{ id: "table-b", label: "Booth B", color: "green" }],
      program: [
        {
          title: "Kickoff",
          location: "Stage A",
          start: Date.parse("2026-11-02T18:00:00Z"),
          end: Date.parse("2026-11-02T18:30:00Z"),
        },
      ],
    };
    renderEditor({ mode: "edit", eventId: 7 });
    await screen.findByDisplayValue("Kickoff");
    expect(screen.getByLabelText(en.eventMatchingEditor.start)).toHaveValue(
      "2026-11-02T19:00",
    );
    expect(screen.getByLabelText("Remove Bob")).toBeInTheDocument();
    expect(
      screen.getByLabelText(en.eventMatchingEditor.tableColor),
    ).toHaveValue("green");
    expect(
      screen.getByLabelText(en.eventMatchingEditor.activityLocation),
    ).toHaveValue("Stage A");
    fireEvent.click(screen.getByRole("button", { name: "Remove Booth B" }));
    expect(screen.getByLabelText(en.eventMatchingEditor.duration)).toHaveValue(
      20,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: en.eventMatchingEditor.removeActivity,
      }),
    );
    save(en.events.editor.saveChanges);
    await act(async () => m.options.update?.onSuccess?.({ id: 7 }));
    expect(m.saveAgenda).toHaveBeenCalledWith({
      eventId: 7,
      enabled: true,
      meetingMinutes: 20,
      attendeeIds: ["elsewhere"],
      tables: [],
      program: [],
    });
  });

  it("loads the event and saves changes to the same questions", async () => {
    m.editData = EDIT_DATA;
    renderEditor({ mode: "edit", eventId: 7 });
    await waitFor(() =>
      expect(screen.getByLabelText(en.events.eventTitle)).toHaveValue(
        "Builders night",
      ),
    );
    expect(document.getElementById("import")).toBeNull();
    expect(screen.getByDisplayValue("Daily")).toBeInTheDocument();

    save(en.events.editor.saveChanges);
    expect(m.update).toHaveBeenCalledTimes(1);
    expect(m.update.mock.calls[0]![0]).toMatchObject({
      eventId: 7,
      maxAttendees: 40,
      audience: ["builders"],
      registrationQuestions: EDIT_DATA.registrationQuestions,
    });
  });

  it("saves the uploaded cover's media id when editing an event", async () => {
    m.editData = EDIT_DATA;
    const upload = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: 42, url: "/media/event-cover.png" }),
    });
    vi.stubGlobal("fetch", upload);
    const { container } = renderEditor({ mode: "edit", eventId: 7 });
    await screen.findByDisplayValue("Builders night");

    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: {
        files: [new File(["cover"], "cover.png", { type: "image/png" })],
      },
    });
    const preview = await screen.findByAltText(en.events.coverPreviewAlt);
    expect(preview).toHaveAttribute("src", "/media/event-cover.png");
    expect(upload).toHaveBeenCalledWith("/api/upload", {
      method: "POST",
      body: expect.any(FormData),
    });

    save(en.events.editor.saveChanges);
    expect(m.update).toHaveBeenCalledWith(
      expect.objectContaining({ eventId: 7, coverImage: 42 }),
    );
  });

  it("refreshes the editor's cached cover before leaving a successful save", async () => {
    m.editData = EDIT_DATA;
    renderEditor({ mode: "edit", eventId: 7 });
    await screen.findByDisplayValue("Builders night");
    await m.options.update?.onSuccess?.();
    expect(m.invalidateEdit).toHaveBeenCalledWith({
      eventId: 7,
      communitySlug: "builders",
    });
    expect(m.push).toHaveBeenCalledWith("/communities/builders/events");
  });

  it("resubmits a rejected submission", async () => {
    m.editData = EDIT_DATA;
    renderEditor({ mode: "resubmit", eventId: 7, canPublish: false });
    await waitFor(() =>
      expect(screen.getByLabelText(en.events.eventTitle)).toHaveValue(
        "Builders night",
      ),
    );
    save(en.events.resubmitForApproval);
    expect(m.resubmit).toHaveBeenCalledWith(
      expect.objectContaining({ eventId: 7 }),
    );
  });
});
