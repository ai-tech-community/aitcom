import {
  DEFAULT_EVENT_TIMEZONE,
  eventWallTimeToUtc,
  eventSchemaDates,
  isValidTimeZone,
  formatInstantInZone,
} from "@/lib/event-time";

export type AgendaMember = { userId: string; name: string };
export type AgendaActivity = { title: string; start: string; end: string };
export type AgendaDraft = {
  enabled: boolean;
  minutes: string;
  attendees: AgendaMember[];
  program: AgendaActivity[];
};

export interface AgendaWindow {
  date: string;
  endDate?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  timezone?: string | null;
}

export function agendaTimezone(timezone: string | null | undefined) {
  return isValidTimeZone(timezone) ? timezone : DEFAULT_EVENT_TIMEZONE;
}

export const emptyAgenda: AgendaDraft = {
  enabled: false,
  minutes: "10",
  attendees: [],
  program: [],
};

function localTimestamp(instant: number, timezone: string) {
  const { date, time } = formatInstantInZone(new Date(instant), timezone);
  return date + "T" + time;
}

export function agendaFromServer(
  stored: {
    configured: boolean;
    meetingMinutes: number;
    attendees: AgendaMember[];
    program: { title: string; start: number; end: number }[];
  },
  timezone: string,
): AgendaDraft {
  return {
    enabled: stored.configured,
    minutes: String(stored.meetingMinutes),
    attendees: stored.attendees,
    program: stored.program.map(({ title, start, end }) => ({
      title,
      start: localTimestamp(start, timezone),
      end: localTimestamp(end, timezone),
    })),
  };
}

function toInstant(value: string, timezone: string) {
  const [day, time] = value.split("T");
  if (
    !day ||
    !time ||
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !/^\d{2}:\d{2}$/.test(time)
  )
    return NaN;
  const instant = eventWallTimeToUtc(day, time, timezone).getTime();
  // A local time inside a daylight-saving gap has no real instant.
  return Number.isFinite(instant) && localTimestamp(instant, timezone) === value
    ? instant
    : NaN;
}

type PreparedAgenda =
  | {
      data: {
        enabled: boolean;
        meetingMinutes: number;
        attendeeIds: string[];
        program: { title: string; start: number; end: number }[];
      };
      error?: undefined;
    }
  | {
      error: "invalidWindow" | "invalidMinutes" | "invalidActivity";
      data?: undefined;
    };

export function prepareAgenda(
  draft: AgendaDraft,
  window: AgendaWindow,
): PreparedAgenda {
  const zone = agendaTimezone(window.timezone);
  const meetingMinutes = Number(draft.minutes);
  if (!draft.enabled) {
    return {
      data: {
        enabled: false,
        meetingMinutes: 10,
        attendeeIds: [],
        program: [],
      },
    };
  }
  const dates = eventSchemaDates({
    ...window,
    startTime: window.startTime,
    endTime: window.endTime,
    timezone: zone,
  });
  const from = dates && Date.parse(dates.startDate);
  const until = dates?.endDate && Date.parse(dates.endDate);
  if (
    !window.startTime ||
    !window.endTime ||
    typeof from !== "number" ||
    typeof until !== "number" ||
    !(from < until)
  ) {
    return { error: "invalidWindow" };
  }
  if (
    !Number.isSafeInteger(meetingMinutes) ||
    meetingMinutes < 1 ||
    meetingMinutes > 2147483647
  ) {
    return { error: "invalidMinutes" };
  }
  const program = draft.program.map((block) => ({
    title: block.title.trim(),
    start: toInstant(block.start, zone),
    end: toInstant(block.end, zone),
  }));
  if (
    program.some(
      ({ title, start, end }) =>
        !title ||
        title.length > 255 ||
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        end <= start ||
        start < from ||
        end > until,
    )
  )
    return { error: "invalidActivity" };
  return {
    data: {
      enabled: true,
      meetingMinutes,
      attendeeIds: draft.attendees.map(({ userId }) => userId),
      program,
    },
  };
}
