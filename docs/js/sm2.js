/**
 * Pure SM-2 spaced repetition algorithm adapted for 4-button rating:
 * 1 = Errei (Again), 2 = Difícil (Hard), 3 = Bom (Good), 4 = Fácil (Easy)
 */

const DAY_MS = 24 * 60 * 60 * 1000;

export function defaultCardState() {
  return {
    repetitions: 0,
    interval: 0,
    easeFactor: 2.5,
    dueDate: null,
    lastRating: null,
    lastReviewed: null,
    correctCount: 0,
    wrongCount: 0,
  };
}

export function reviewCard(prev, rating, isCorrectAnswer, now = Date.now()) {
  const state = { ...defaultCardState(), ...(prev || {}) };
  let { repetitions, interval, easeFactor } = state;

  if (rating === 1) {
    repetitions = 0;
    interval = 0; // Review again in the same session / today
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
  } else if (rating === 2) {
    if (repetitions === 0) {
      interval = 1;
    } else {
      interval = Math.max(1, Math.round(interval * 1.2));
    }
    repetitions = Math.max(1, repetitions);
    easeFactor = Math.max(1.3, Number((easeFactor - 0.15).toFixed(2)));
  } else if (rating === 3) {
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 6;
    } else {
      interval = Math.max(2, Math.round(interval * easeFactor));
    }
    repetitions += 1;
  } else {
    // rating === 4 (Fácil)
    if (repetitions === 0) {
      interval = 4;
    } else if (repetitions === 1) {
      interval = 10;
    } else {
      interval = Math.max(4, Math.round(interval * easeFactor * 1.3));
    }
    repetitions += 1;
    easeFactor = Math.max(1.3, Number((easeFactor + 0.15).toFixed(2)));
  }

  const dueDate = interval === 0
    ? new Date(now + 10 * 60 * 1000).toISOString() // 10 min retry
    : new Date(now + interval * DAY_MS).toISOString();

  return {
    repetitions,
    interval,
    easeFactor,
    dueDate,
    lastRating: rating,
    lastReviewed: new Date(now).toISOString(),
    correctCount: state.correctCount + (isCorrectAnswer ? 1 : 0),
    wrongCount: state.wrongCount + (isCorrectAnswer ? 0 : 1),
  };
}

export function previewIntervals(prev) {
  const s = { ...defaultCardState(), ...(prev || {}) };
  const label = (r) => {
    const next = reviewCard(s, r, r > 1);
    if (next.interval === 0) return '10 min';
    if (next.interval === 1) return '1 dia';
    return `${next.interval} dias`;
  };
  return { 1: label(1), 2: label(2), 3: label(3), 4: label(4) };
}

export function isDue(state, now = Date.now()) {
  if (!state || !state.dueDate) return false;
  return new Date(state.dueDate).getTime() <= now;
}

export function isMastered(state) {
  return Boolean(state && state.repetitions >= 2 && state.interval >= 6);
}
