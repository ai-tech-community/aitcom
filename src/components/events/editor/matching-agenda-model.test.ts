import { describe, expect, it } from "vitest";
import { emptyAgenda, prepareAgenda } from "./matching-agenda-model";

const window = {
  date: "2026-11-30",
  startTime: "09:00",
  endTime: "10:00",
  timezone: "Europe/Amsterdam",
};
const draft = { ...emptyAgenda, enabled: true };
const activity = {
  title: " Welcome ",
  start: "2026-11-30T09:00",
  end: "2026-11-30T09:30",
};

describe("prepareAgenda", () => {
  it("uses the event zone to save program times", () => {
    expect(
      prepareAgenda({ ...draft, program: [activity] }, window).data?.program,
    ).toEqual([
      {
        title: "Welcome",
        start: Date.UTC(2026, 10, 30, 8),
        end: Date.UTC(2026, 10, 30, 8, 30),
      },
    ]);
  });
  it("trims table labels and activity locations while preserving stable table IDs", () => {
    const data = prepareAgenda(
      {
        ...draft,
        tables: [{ id: "a", label: "  Hall A ", color: "blue" }],
        program: [{ ...activity, location: "  Studio 1 " }],
      },
      window,
    ).data;
    expect(data?.tables).toEqual([{ id: "a", label: "Hall A", color: "blue" }]);
    expect(data?.program[0]?.location).toBe("Studio 1");
    expect(
      prepareAgenda(
        { ...draft, program: [{ ...activity, location: "   " }] },
        window,
      ).data?.program[0],
    ).not.toHaveProperty("location");
  });
  it("rejects blank or duplicate visible names and oversized locations", () => {
    const table = { id: "a", label: "Atrium", color: "blue" as const };
    expect(
      prepareAgenda(
        { ...draft, tables: [table, { ...table, id: "b", label: " ATRIUM " }] },
        window,
      ).error,
    ).toBe("invalidTables");
    expect(
      prepareAgenda({ ...draft, tables: [{ ...table, label: "  " }] }, window)
        .error,
    ).toBe("invalidTables");
    expect(
      prepareAgenda(
        { ...draft, program: [{ ...activity, location: "x".repeat(256) }] },
        window,
      ).error,
    ).toBe("invalidLocation");
  });
  it("permits organizers to schedule activities across the dates of a multi-day event", () => {
    expect(
      prepareAgenda(
        { ...draft, program: [{ ...activity, end: "2026-12-01T10:00" }] },
        { ...window, endDate: "2026-12-01" },
      ).error,
    ).toBeUndefined();
  });
  it("rolls an overnight event into the following day and uses the platform fallback for an invalid zone", () => {
    const actual = prepareAgenda(
      {
        ...draft,
        program: [
          {
            title: "Coffee",
            start: "2026-12-01T00:10",
            end: "2026-12-01T00:25",
          },
        ],
      },
      {
        ...window,
        timezone: "Invalid/Zone",
        startTime: "22:00",
        endTime: "01:00",
      },
    );
    expect(actual.data?.program[0]?.end).toBe(Date.UTC(2026, 10, 30, 23, 25));
  });
  it("rejects invalid bounds and activities falling outside the event", () => {
    expect(prepareAgenda(draft, { ...window, date: "" }).error).toBe(
      "invalidWindow",
    );
    expect(prepareAgenda({ ...draft, minutes: "1.5" }, window).error).toBe(
      "invalidMinutes",
    );
    for (const block of [
      { ...activity, end: "2026-11-30T09:00" },
      { ...activity, start: "2026-11-30T08:59" },
      { ...activity, title: "  " },
      { ...activity, start: "" },
    ]) {
      expect(prepareAgenda({ ...draft, program: [block] }, window).error).toBe(
        "invalidActivity",
      );
    }
  });
  it("rejects an activity starting inside a spring-forward gap", () => {
    expect(
      prepareAgenda(
        {
          ...draft,
          program: [
            {
              title: "Activity",
              start: "2026-03-29T02:20",
              end: "2026-03-29T03:50",
            },
          ],
        },
        { ...window, date: "2026-03-29", startTime: "01:00", endTime: "04:00" },
      ).error,
    ).toBe("invalidActivity");
  });
});
