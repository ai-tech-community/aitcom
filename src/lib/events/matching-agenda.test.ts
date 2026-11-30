import { describe, expect, it } from "vitest";
import { buildMatchingAgenda, type AgendaBooking } from "./matching-agenda";

const minute = 60_000;
const interval = (a: number, b: number) => ({
  start: a * minute,
  end: b * minute,
});
const pair = (userIdA: string, userIdB: string, score = 1) => ({
  userIdA,
  userIdB,
  score,
});
const meet = (
  userIdA: string,
  userIdB: string,
  a: number,
  b = a + 10,
): AgendaBooking => ({ userIdA, userIdB, ...interval(a, b) });
const defaults = { ...interval(0, 35), meetingMinutes: 10, program: [] };

describe("event matching agenda", () => {
  it("generates complete rounds around overlapping program blocks and honors the organizer duration", () => {
    const matches = ["b", "c", "d", "e"].map((p) => pair("a", p));
    expect(
      buildMatchingAgenda({ ...defaults, matches }).bookings.map(
        (b) => b.start / minute,
      ),
    ).toEqual([0, 10, 20]);
    expect(
      buildMatchingAgenda({
        ...defaults,
        matches,
        program: [interval(15, 25), interval(10, 20)],
      }).bookings.map((b) => b.start / minute),
    ).toEqual([0, 25]);
    expect(
      buildMatchingAgenda({
        ...defaults,
        matches,
        meetingMinutes: 12,
      }).bookings.map((b) => b.start / minute),
    ).toEqual([0, 12]);
  });

  it("favors two parallel first meetings over one highly ranked pair", () => {
    const matches = [pair("a", "b", 100), pair("a", "c"), pair("b", "d")];
    const input = { ...defaults, end: 10 * minute, matches };
    const expected = [meet("a", "c", 0), meet("b", "d", 0)];
    expect(buildMatchingAgenda(input).bookings).toEqual(expected);
    expect(
      buildMatchingAgenda({ ...input, matches: matches.reverse() }).bookings,
    ).toEqual(expected);
  });

  it("uses match scores between equally fair schedules, books each pair once, and accepts empty pools", () => {
    const matches = [pair("a", "b"), pair("b", "c", 10), pair("a", "c", 5)];
    expect(
      buildMatchingAgenda({ ...defaults, matches, end: 20 * minute }).bookings,
    ).toEqual([meet("a", "c", 0), meet("b", "c", 10)]);
    expect(buildMatchingAgenda({ ...defaults, matches }).bookings).toHaveLength(
      3,
    );
    expect(buildMatchingAgenda({ ...defaults, matches: [] })).toEqual({
      bookings: [],
      canceled: [],
    });
  });

  it("allocates a larger general graph without double-booking and includes isolated pairs", () => {
    const matches = Array.from({ length: 20 }, (_, i) =>
      pair("a", String(i), 100 - i),
    );
    matches.push(pair("b", "0", 1), pair("c", "d", 1));
    const { bookings } = buildMatchingAgenda({
      ...defaults,
      end: 10 * minute,
      matches,
    });
    expect(bookings).toEqual([
      meet("b", "0", 0),
      meet("a", "1", 0),
      meet("c", "d", 0),
    ]);
  });

  it("preserves underway, past and unaffected meetings, moves a conflict and cancels only the pair that cannot fit", () => {
    const previous = [
      meet("a", "b", 0),
      meet("a", "c", 10),
      meet("a", "d", 20),
      meet("x", "y", 20),
      meet("a", "e", 30),
      meet("a", "f", 40),
    ];
    const result = buildMatchingAgenda({
      ...defaults,
      end: 55 * minute,
      now: 15 * minute,
      program: [interval(19, 30)],
      previous,
      matches: previous.map((p) => pair(p.userIdA, p.userIdB)),
    });
    expect(result.bookings).toEqual([
      meet("a", "b", 0),
      meet("a", "c", 10),
      meet("a", "e", 30),
      meet("x", "y", 30),
      meet("a", "f", 40),
    ]);
    expect(result.canceled).toEqual([meet("a", "d", 20)]);
    expect(
      buildMatchingAgenda({
        ...defaults,
        end: 55 * minute,
        now: 16 * minute,
        program: [interval(19, 30)],
        previous: result.bookings,
        matches: previous.map((p) => pair(p.userIdA, p.userIdB)),
      }),
    ).toEqual({ bookings: result.bookings, canceled: [] });
  });

  it("applies a live duration edit to future meetings and preserves an underway meeting", () => {
    const previous = [meet("a", "b", 0), meet("a", "c", 10)];
    const result = buildMatchingAgenda({
      ...defaults,
      now: 5 * minute,
      previous,
      meetingMinutes: 15,
      matches: previous.map((p) => pair(p.userIdA, p.userIdB)),
    });
    expect(result.bookings).toEqual([
      meet("a", "b", 0),
      meet("a", "c", 10, 25),
    ]);
    expect(result.canceled).toEqual([]);
  });

  it("can place a displaced pair immediately after a preserved off-grid booking", () => {
    const previous = [meet("a", "b", 10), meet("a", "c", 20)];
    const result = buildMatchingAgenda({
      ...defaults,
      end: 40 * minute,
      now: 5 * minute,
      program: [interval(10, 16)],
      previous,
      matches: previous.map((p) => pair(p.userIdA, p.userIdB)),
    });
    expect(result.bookings).toEqual([meet("a", "c", 20), meet("a", "b", 30)]);
  });

  it("gives displaced pairs first access to the remaining future time", () => {
    const previous = [meet("a", "b", 10)];
    const result = buildMatchingAgenda({
      ...defaults,
      end: 30 * minute,
      now: 5 * minute,
      previous,
      program: [interval(10, 20)],
      matches: [pair("a", "b"), pair("a", "c", 100)],
    });
    expect(result).toEqual({ bookings: [meet("a", "b", 20)], canceled: [] });
  });

  it("matches an exhaustive two-round fairness and score oracle for every four-person graph", () => {
    const ids = ["a", "b", "c", "d"];
    const edges = ids.flatMap((a, i) =>
      ids.slice(i + 1).map((b, j) => pair(a, b, 1 + i + j)),
    );
    for (let graph = 0; graph < 2 ** edges.length; graph++) {
      const matches = edges.filter((_, i) => graph & (1 << i));
      const rounds = Array.from({ length: 2 ** matches.length }, (_, mask) =>
        matches.filter((_, i) => mask & (1 << i)),
      ).filter((edges) => {
        const endpoints = edges.flatMap((p) => [p.userIdA, p.userIdB]);
        return new Set(endpoints).size === endpoints.length;
      });
      function objective(chosen: typeof matches) {
        const counts = ids.map(
          (id) =>
            chosen.filter((p) => p.userIdA === id || p.userIdB === id).length,
        );
        return (
          counts.filter((n) => n >= 1).length * 1000 +
          counts.filter((n) => n >= 2).length * 100 +
          chosen.reduce((sum, p) => sum + p.score, 0)
        );
      }
      let optimum = 0;
      for (const first of rounds) {
        for (const second of rounds) {
          if (!second.some((p) => first.includes(p)))
            optimum = Math.max(optimum, objective([...first, ...second]));
        }
      }
      const actual = buildMatchingAgenda({
        ...defaults,
        end: 20 * minute,
        matches,
      });
      const chosen = actual.bookings.map(
        (b) =>
          matches.find(
            (p) => p.userIdA === b.userIdA && p.userIdB === b.userIdB,
          )!,
      );
      expect(objective(chosen)).toBe(optimum);
    }
  });

  it("assigns the same table to both partners and never exceeds physical table capacity", () => {
    const matches = [pair("a", "b", 10), pair("c", "d", 8), pair("e", "f", 1)];
    const input = {
      ...defaults,
      end: 20 * minute,
      tableIds: ["red", "blue"],
      matches,
    };
    const { bookings } = buildMatchingAgenda(input);
    expect(bookings).toEqual([
      { ...meet("a", "b", 0), tableId: "red" },
      { ...meet("c", "d", 0), tableId: "blue" },
      { ...meet("e", "f", 10), tableId: "red" },
    ]);
    expect(
      buildMatchingAgenda({ ...input, tableIds: [] }).bookings.map(
        (b) => b.tableId,
      ),
    ).toEqual([undefined, undefined, undefined]);
  });

  it("uses the single available table for the highest-scoring eligible pair on a large graph", () => {
    const matches = [
      pair("a", "b", 100),
      pair("a", "c", 45),
      pair("b", "d", 45),
      ...Array.from({ length: 20 }, (_, i) => pair("x" + i, "y" + i)),
    ];
    expect(
      buildMatchingAgenda({
        ...defaults,
        end: 10 * minute,
        tableIds: ["blue"],
        matches,
      }).bookings,
    ).toEqual([{ ...meet("a", "b", 0), tableId: "blue" }]);
  });

  it("first reassigns removed tables at their original time and moves only overflow meetings", () => {
    const previous = [
      { ...meet("a", "b", 10), tableId: "retired-one" },
      { ...meet("c", "d", 10), tableId: "blue" },
      { ...meet("e", "f", 10), tableId: "retired-two" },
    ];
    const { bookings, canceled } = buildMatchingAgenda({
      ...defaults,
      now: 5 * minute,
      tableIds: ["blue", "green"],
      previous,
      matches: previous.map((b) => pair(b.userIdA, b.userIdB)),
    });
    expect(bookings).toEqual([
      { ...meet("a", "b", 10), tableId: "green" },
      previous[1],
      { ...meet("e", "f", 20), tableId: "blue" },
    ]);
    expect(canceled).toEqual([]);
  });

  it("keeps a relocated pair at its original table when that table is free", () => {
    const previous = [{ ...meet("a", "b", 10), tableId: "blue" }];
    const result = buildMatchingAgenda({
      ...defaults,
      now: 5 * minute,
      program: [interval(10, 20)],
      tableIds: ["red", "blue"],
      previous,
      matches: [pair("a", "b")],
    });
    expect(result.bookings).toEqual([
      { ...meet("a", "b", 20), tableId: "blue" },
    ]);
  });

  it("preserves available table assignments across equally ranked relocations", () => {
    const previous = [
      { ...meet("a", "b", 10), tableId: "retired" },
      { ...meet("c", "d", 10), tableId: "blue" },
    ];
    const result = buildMatchingAgenda({
      ...defaults,
      now: 5 * minute,
      program: [interval(10, 20)],
      tableIds: ["blue", "red"],
      previous,
      matches: [pair("a", "b"), pair("c", "d")],
    });
    expect(result.bookings).toEqual([
      { ...meet("a", "b", 20), tableId: "red" },
      { ...meet("c", "d", 20), tableId: "blue" },
    ]);
  });

  it("rejects invalid event bounds, durations and backwards program blocks", () => {
    expect(() =>
      buildMatchingAgenda({ ...defaults, matches: [], end: 0 }),
    ).toThrow();
    expect(() =>
      buildMatchingAgenda({ ...defaults, matches: [], meetingMinutes: 0 }),
    ).toThrow();
    expect(() =>
      buildMatchingAgenda({
        ...defaults,
        matches: [],
        program: [interval(2, 1)],
      }),
    ).toThrow();
  });
});
