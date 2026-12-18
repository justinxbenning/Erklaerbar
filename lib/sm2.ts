import type { Card, CardStatus, ReviewRating } from "../types/anki";

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export function getCardStatus(card: Card): CardStatus {
  if (card.repetitions === 0 && card.lastReviewedAt === null) {
    return "new";
  }
  if (card.intervalDays >= 14) {
    return "mastered";
  }
  return "learning";
}

export function isCardDue(card: Card, nowMs: number): boolean {
  return new Date(card.dueAt).getTime() <= nowMs;
}

export function formatInterval(days: number): string {
  if (days <= 0) return "< 10 Min";
  if (days === 1) return "1 Tag";
  if (days < 30) return `${days} Tage`;
  const months = Math.round(days / 30);
  return months === 1 ? "1 Monat" : `${months} Monate`;
}

function computeNextState(
  card: Card,
  rating: ReviewRating
): {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
} {
  let ef = card.easeFactor || 2.5;
  let interval = card.intervalDays || 0;
  let reps = card.repetitions || 0;
  let lapses = card.lapses || 0;

  if (rating === "again") {
    return {
      easeFactor: Math.max(1.3, Number((ef - 0.2).toFixed(2))),
      intervalDays: 0,
      repetitions: 0,
      lapses: lapses + 1,
    };
  }

  if (rating === "hard") {
    ef = Math.max(1.3, Number((ef - 0.15).toFixed(2)));
    interval = reps === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
    reps = Math.max(1, reps);
    return { easeFactor: ef, intervalDays: interval, repetitions: reps, lapses };
  }

  if (rating === "good") {
    if (reps === 0) {
      interval = 1;
    } else if (reps === 1) {
      interval = 6;
    } else {
      interval = Math.max(2, Math.round(interval * ef));
    }
    reps += 1;
    return { easeFactor: ef, intervalDays: interval, repetitions: reps, lapses };
  }

  // easy
  ef = Number((ef + 0.15).toFixed(2));
  if (reps === 0) {
    interval = 4;
  } else {
    interval = Math.max(4, Math.round(Math.max(1, interval) * ef * 1.3));
  }
  reps += 1;
  return { easeFactor: ef, intervalDays: interval, repetitions: reps, lapses };
}

export function previewIntervals(card: Card): Record<ReviewRating, string> {
  return {
    again: formatInterval(computeNextState(card, "again").intervalDays),
    hard: formatInterval(computeNextState(card, "hard").intervalDays),
    good: formatInterval(computeNextState(card, "good").intervalDays),
    easy: formatInterval(computeNextState(card, "easy").intervalDays),
  };
}

export function reviewCard(
  card: Card,
  rating: ReviewRating,
  nowMs: number = Date.now()
): Card {
  const next = computeNextState(card, rating);
  const dueAtMs =
    next.intervalDays === 0
      ? nowMs + 10 * MINUTE_MS
      : nowMs + next.intervalDays * DAY_MS;

  return {
    ...card,
    ...next,
    dueAt: new Date(dueAtMs).toISOString(),
    lastReviewedAt: new Date(nowMs).toISOString(),
  };
}