import blossom from "edmonds-blossom-fixed";
import { matchingPairKey } from "@/lib/communities/matching";

type Interval = { start: number; end: number };
type Pair = { userIdA: string; userIdB: string };
type Candidate = Pair & { score: number; preferredTable?: string | null };
type Slot = Interval & { tableId?: string | null };
export type AgendaBooking = Pair & Slot;

const key = (p: Pair) => matchingPairKey(p.userIdA, p.userIdB);
const overlaps = (a: Interval, b: Interval) =>
  a.start < b.end && b.start < a.end;
const intersectsPair = (a: Pair, b: Pair) =>
  a.userIdA === b.userIdA ||
  a.userIdA === b.userIdB ||
  a.userIdB === b.userIdA ||
  a.userIdB === b.userIdB;
const byTime = (a: AgendaBooking, b: AgendaBooking) =>
  a.start - b.start || key(a).localeCompare(key(b));
const booking = (
  { userIdA, userIdB }: Pair,
  { start, end, tableId }: Slot,
): AgendaBooking => ({
  userIdA,
  userIdB,
  start,
  end,
  ...(tableId ? { tableId } : {}),
});

function availableTables(
  slot: Interval,
  tables: string[],
  bookings: AgendaBooking[],
) {
  const occupied = new Set(
    bookings
      .filter((b) => b.tableId && overlaps(b, slot))
      .map((b) => b.tableId),
  );
  return tables.filter((id) => !occupied.has(id));
}

function freeWindows(
  start: number,
  end: number,
  program: Interval[],
): Interval[] {
  const windows: Interval[] = [];
  let cursor = start;
  for (const block of [...program].sort((a, b) => a.start - b.start)) {
    if (block.end <= cursor || block.start >= end) continue;
    if (cursor < block.start) windows.push({ start: cursor, end: block.start });
    cursor = Math.max(cursor, block.end);
  }
  if (cursor < end) windows.push({ start: cursor, end });
  return windows;
}

function roundSlots(
  windows: Interval[],
  duration: number,
  locks: AgendaBooking[],
  pairCount: number,
) {
  const starts = new Set<number>();
  for (const window of windows) {
    // A preserved booking can end off the new grid after a program edit.
    const anchors = new Set([
      window.start,
      ...locks
        .map((l) => l.end)
        .filter((end) => end > window.start && end < window.end),
    ]);
    for (const anchor of anchors) {
      // At most one pair per round would already accommodate every candidate.
      // Lock ends provide fresh anchors for bookings delayed by a locked slot.
      const stop = Math.min(
        window.end,
        anchor + (pairCount + locks.length) * duration,
      );
      for (let t = anchor; t + duration <= stop; t += duration) starts.add(t);
    }
  }
  return [...starts]
    .sort((a, b) => a - b)
    .map((start) => ({ start, end: start + duration }));
}

function attendeeCounts(ids: string[], locks: AgendaBooking[]) {
  const counts = new Map(ids.map((id) => [id, 0]));
  for (const lock of locks) {
    for (const id of [lock.userIdA, lock.userIdB]) {
      if (counts.has(id)) counts.set(id, counts.get(id)! + 1);
    }
  }
  return counts;
}

// Search the whole schedule when the assignment space is small enough.
// Comparing sorted counts puts first meetings ahead of seconds, and so on.
function exactSchedule(
  pairs: Candidate[],
  slots: Interval[],
  locks: AgendaBooking[],
  ids: string[],
  tables: string[],
) {
  const counts = attendeeCounts(ids, locks);
  const scheduled: AgendaBooking[] = [];
  let best: AgendaBooking[] = [];
  let bestCounts: number[] = [];
  let bestScore = -Infinity;
  let bestRetainedTables = -1;
  const choices = pairs.map((pair) => {
    const placements: Slot[] = [];
    for (const slot of slots) {
      if (
        locks.some((lock) => overlaps(slot, lock) && intersectsPair(pair, lock))
      )
        continue;
      if (!tables.length) placements.push(slot);
      else {
        const available = availableTables(slot, tables, locks);
        if (pair.preferredTable && available.includes(pair.preferredTable)) {
          placements.push({ ...slot, tableId: pair.preferredTable });
        }
        for (const tableId of available) {
          if (tableId !== pair.preferredTable)
            placements.push({ ...slot, tableId });
        }
      }
    }
    return placements;
  });
  function search(index: number, score: number, retainedTables: number) {
    if (index === pairs.length) {
      const sorted = [...counts.values()].sort((a, b) => a - b);
      const diff = sorted.findIndex((n, i) => n !== bestCounts[i]);
      if (
        diff === -1
          ? score > bestScore ||
            (score === bestScore && retainedTables > bestRetainedTables)
          : sorted[diff]! > (bestCounts[diff] ?? -1)
      ) {
        best = scheduled.slice();
        bestCounts = sorted;
        bestScore = score;
        bestRetainedTables = retainedTables;
      }
      return;
    }
    const pair = pairs[index]!;
    for (const slot of choices[index]!) {
      if (
        scheduled.some(
          (b) =>
            overlaps(slot, b) &&
            (intersectsPair(pair, b) ||
              (slot.tableId && slot.tableId === b.tableId)),
        )
      )
        continue;
      for (const id of [pair.userIdA, pair.userIdB])
        counts.set(id, counts.get(id)! + 1);
      scheduled.push(booking(pair, slot));
      search(
        index + 1,
        score + pair.score,
        retainedTables +
          Number(Boolean(slot.tableId && slot.tableId === pair.preferredTable)),
      );
      scheduled.pop();
      for (const id of [pair.userIdA, pair.userIdB])
        counts.set(id, counts.get(id)! - 1);
    }
    search(index + 1, score, retainedTables);
  }
  search(0, 0, 0);
  return best;
}

// Large graphs use a maximum-weight matching in each round. A coverage bonus
// dominates the combined match scores for that round. Recalculate the bonuses
// after each round so attendees waiting for their first meeting go first.
function roundSchedule(
  pairs: Candidate[],
  slots: Interval[],
  locks: AgendaBooking[],
  ids: string[],
  tables: string[],
) {
  const indices = new Map(ids.map((id, i) => [id, i]));
  const counts = attendeeCounts(ids, locks);
  const scheduled: AgendaBooking[] = [];
  const remaining = new Set(pairs);
  const base = ids.length + 1;
  const scoreUnit =
    (1 + pairs.reduce((max, p) => Math.max(max, p.score), 0)) * base;
  const maxExponent = Math.max(
    0,
    Math.floor(
      Math.log(Number.MAX_SAFE_INTEGER / (scoreUnit * base * 4)) /
        Math.log(base),
    ),
  );
  let busy = locks.slice().sort(byTime);
  for (const slot of slots) {
    if (!remaining.size) break;
    busy = busy.filter((b) => b.end > slot.start);
    const available = availableTables(slot, tables, busy);
    if (tables.length && !available.length) continue;
    const unavailable = new Set(
      busy
        .filter((b) => overlaps(b, slot))
        .flatMap((b) => [b.userIdA, b.userIdB]),
    );
    const eligible = [...remaining].filter(
      (p) => !unavailable.has(p.userIdA) && !unavailable.has(p.userIdB),
    );
    if (!eligible.length) continue;
    const levels = [
      ...new Set(
        eligible.flatMap((p) => [
          counts.get(p.userIdA)!,
          counts.get(p.userIdB)!,
        ]),
      ),
    ].sort((a, b) => a - b);
    const weights = new Map(
      levels.map((n, i) => [
        n,
        scoreUnit *
          base ** Math.max(0, Math.min(maxExponent, levels.length - 1) - i),
      ]),
    );
    const edges: Array<[number, number, number]> = eligible.map((p) => [
      indices.get(p.userIdA)!,
      indices.get(p.userIdB)!,
      weights.get(counts.get(p.userIdA)!)! +
        weights.get(counts.get(p.userIdB)!)! +
        p.score,
    ]);
    const partners = blossom(
      edges,
      false,
      tables.length ? available.length : undefined,
    );
    const selected = eligible.filter(
      (pair) =>
        partners[indices.get(pair.userIdA)!] === indices.get(pair.userIdB),
    );
    // Give relocated pairs their prior tables before assigning the remaining tables.
    const assignments = new Map<Candidate, string>();
    const freeTables = new Set(available);
    for (const pair of selected) {
      if (pair.preferredTable && freeTables.delete(pair.preferredTable)) {
        assignments.set(pair, pair.preferredTable);
      }
    }
    const remainingTables = freeTables.values();
    for (const pair of selected) {
      const tableId = assignments.get(pair) ?? remainingTables.next().value;
      const placed = booking(pair, { ...slot, tableId });
      busy.push(placed);
      scheduled.push(placed);
      remaining.delete(pair);
      for (const id of [pair.userIdA, pair.userIdB])
        counts.set(id, counts.get(id)! + 1);
    }
  }
  return scheduled;
}

function allocate(
  matches: Candidate[],
  windows: Interval[],
  duration: number,
  locks: AgendaBooking[],
  tables: string[],
) {
  if (!matches.length || !windows.length) return [];
  const pairs = [...matches].sort((a, b) => key(a).localeCompare(key(b)));
  const ids = [...new Set(pairs.flatMap((p) => [p.userIdA, p.userIdB]))].sort();
  const slots = roundSlots(windows, duration, locks, pairs.length);
  if (!slots.length) return [];
  if (
    (slots.length * Math.max(1, tables.length) + 1) ** pairs.length <=
    300_000
  ) {
    return exactSchedule(pairs, slots, locks, ids, tables);
  }
  return roundSchedule(pairs, slots, locks, ids, tables);
}

export function buildMatchingAgenda(input: {
  start: number;
  end: number;
  meetingMinutes: number;
  program: Interval[];
  tableIds?: string[];
  matches: Candidate[];
  previous?: AgendaBooking[];
  now?: number;
}): { bookings: AgendaBooking[]; canceled: AgendaBooking[] } {
  const {
    start,
    end,
    meetingMinutes,
    matches,
    program,
    previous = [],
    now = -Infinity,
  } = input;
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start ||
    !Number.isSafeInteger(meetingMinutes) ||
    meetingMinutes <= 0
  ) {
    throw new RangeError(
      "An event agenda requires an end after its start and a positive whole meeting duration.",
    );
  }
  if (
    program.some(
      (b) =>
        !Number.isFinite(b.start) ||
        !Number.isFinite(b.end) ||
        b.start >= b.end,
    )
  ) {
    throw new RangeError("Program activities require a start and a later end.");
  }
  const duration = meetingMinutes * 60_000;
  const windows = freeWindows(Math.max(now, start), end, program);
  const eligible = new Map(matches.map((m) => [key(m), m]));
  const retained: AgendaBooking[] = [];
  const displaced: Candidate[] = [];
  const tables = [...new Set(input.tableIds ?? [])];
  if (now >= start) {
    const needsTable: Array<{ prior: AgendaBooking; pair: Candidate }> = [];
    for (const prior of previous) {
      const pair = eligible.get(key(prior));
      eligible.delete(key(prior));
      if (prior.start <= now) {
        retained.push(prior);
        continue;
      }
      if (!pair) continue;
      if (
        prior.end > end ||
        prior.end - prior.start !== duration ||
        program.some((p) => overlaps(prior, p))
      ) {
        displaced.push({ ...pair, preferredTable: prior.tableId });
      } else if (!tables.length) {
        retained.push(booking(pair, { start: prior.start, end: prior.end }));
      } else if (prior.tableId && tables.includes(prior.tableId)) {
        retained.push(prior);
      } else {
        needsTable.push({ prior, pair });
      }
    }
    // After locking the established reservations, try assigning a table at
    // the original time before moving any booking that lost its table.
    for (const { prior, pair } of needsTable.sort((a, b) =>
      byTime(a.prior, b.prior),
    )) {
      const tableId = availableTables(prior, tables, retained)[0];
      if (tableId) retained.push({ ...prior, tableId });
      else displaced.push(pair);
    }
  }
  const moved = allocate(displaced, windows, duration, retained, tables);
  const fixed = [...retained, ...moved];
  const bookings = [
    ...fixed,
    ...allocate([...eligible.values()], windows, duration, fixed, tables),
  ].sort(byTime);
  const booked = new Set(bookings.map(key));
  return {
    bookings,
    canceled: previous.filter((p) => !booked.has(key(p))).sort(byTime),
  };
}
