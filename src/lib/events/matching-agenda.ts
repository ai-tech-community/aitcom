import blossom from "edmonds-blossom-fixed";
import { matchingPairKey } from "@/lib/communities/matching";

type Interval = { start: number; end: number };
type Pair = { userIdA: string; userIdB: string };
type Candidate = Pair & { score: number };
export type AgendaBooking = Pair & Interval;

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
  { start, end }: Interval,
): AgendaBooking => ({
  userIdA,
  userIdB,
  start,
  end,
});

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
) {
  const counts = attendeeCounts(ids, locks);
  const scheduled: AgendaBooking[] = [];
  let best: AgendaBooking[] = [];
  let bestCounts: number[] = [];
  let bestScore = -Infinity;
  const choices = pairs.map((pair) =>
    slots.filter(
      (slot) =>
        !locks.some(
          (lock) => overlaps(slot, lock) && intersectsPair(pair, lock),
        ),
    ),
  );
  function search(index: number, score: number) {
    if (index === pairs.length) {
      const sorted = [...counts.values()].sort((a, b) => a - b);
      const diff = sorted.findIndex((n, i) => n !== bestCounts[i]);
      if (
        diff === -1
          ? score > bestScore
          : sorted[diff]! > (bestCounts[diff] ?? -1)
      ) {
        best = scheduled.slice();
        bestCounts = sorted;
        bestScore = score;
      }
      return;
    }
    const pair = pairs[index]!;
    for (const slot of choices[index]!) {
      if (scheduled.some((b) => overlaps(slot, b) && intersectsPair(pair, b)))
        continue;
      for (const id of [pair.userIdA, pair.userIdB])
        counts.set(id, counts.get(id)! + 1);
      scheduled.push(booking(pair, slot));
      search(index + 1, score + pair.score);
      scheduled.pop();
      for (const id of [pair.userIdA, pair.userIdB])
        counts.set(id, counts.get(id)! - 1);
    }
    search(index + 1, score);
  }
  search(0, 0);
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
    const partners = blossom(edges, false);
    for (const pair of eligible) {
      if (partners[indices.get(pair.userIdA)!] !== indices.get(pair.userIdB))
        continue;
      const placed = booking(pair, slot);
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
) {
  if (!matches.length || !windows.length) return [];
  const pairs = [...matches].sort((a, b) => key(a).localeCompare(key(b)));
  const ids = [...new Set(pairs.flatMap((p) => [p.userIdA, p.userIdB]))].sort();
  const slots = roundSlots(windows, duration, locks, pairs.length);
  if (!slots.length) return [];
  if ((slots.length + 1) ** pairs.length <= 300_000) {
    return exactSchedule(pairs, slots, locks, ids);
  }
  return roundSchedule(pairs, slots, locks, ids);
}

export function buildMatchingAgenda(input: {
  start: number;
  end: number;
  meetingMinutes: number;
  program: Interval[];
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
  if (now >= start) {
    for (const prior of previous) {
      const pair = eligible.get(key(prior));
      if (
        prior.start <= now ||
        (pair &&
          prior.end <= end &&
          prior.end - prior.start === duration &&
          !program.some((p) => overlaps(prior, p)))
      ) {
        retained.push(prior);
      } else if (pair) {
        displaced.push(pair);
      }
      eligible.delete(key(prior));
    }
  }
  const moved = allocate(displaced, windows, duration, retained);
  const fixed = [...retained, ...moved];
  const bookings = [
    ...fixed,
    ...allocate([...eligible.values()], windows, duration, fixed),
  ].sort(byTime);
  const booked = new Set(bookings.map(key));
  return {
    bookings,
    canceled: previous.filter((p) => !booked.has(key(p))).sort(byTime),
  };
}
