import { diffWords, tokenize } from './text.js';
import { matchPatternPositions } from './grade.js';

const INTERVALS = [0, 1, 3, 7, 14, 30];

export function nextIntervalCaption(rating, cardState = null, today = null) {
  const box = typeof cardState === 'number' ? cardState : cardState?.box ?? 0;
  let days;
  if (rating !== 'again' && cardState && today && cardState.dueDay > today) {
    days = Math.round((Date.parse(`${cardState.dueDay}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
  } else {
    const nextBox = rating === 'again' ? 0 : Math.min(5, Math.max(0, box) + (rating === 'easy' ? 2 : 1));
    days = INTERVALS[nextBox];
  }
  return days === 0 ? '今日' : days === 1 ? '明日' : `${days}日後`;
}

export function shouldRemindBackup(totalReviews, lastExportedAt, now = Date.now()) {
  return Number(totalReviews) >= 20 && (!Number.isFinite(lastExportedAt) || now - lastExportedAt >= 7 * 86400000);
}

export function parseGoal(value, fallback = 10) {
  const number = Number(value);
  if (!Number.isFinite(number)) return Math.min(100, Math.max(1, Math.trunc(fallback) || 10));
  return Math.min(100, Math.max(1, Math.round(number)));
}

export function updateSettings(state, changes) {
  return { ...state, settings: { ...state.settings, ...changes } };
}

export function splitFrame(frame) {
  const source = String(frame ?? '');
  const parts = source.split(/___|\.\.\./);
  return parts.map((text, index) => ({ text, gapAfter: index < parts.length - 1 }));
}

export function highlightPatternWords(sentence, pattern) {
  const words = String(sentence ?? '').match(/[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*/g) ?? [];
  const positions = matchPatternPositions(String(sentence ?? ''), String(pattern ?? '')) ?? [];
  const selected = new Set();
  let tokenIndex = 0;
  for (const [index, word] of words.entries()) {
    const count = tokenize(word).length;
    if (positions.some(position => position >= tokenIndex && position < tokenIndex + count)) selected.add(index);
    tokenIndex += count;
  }
  return words.map((word, index) => ({ word, highlighted: selected.has(index) }));
}

export function markMissed(sentence, transcript) {
  const source = String(sentence ?? '');
  const words = source.match(/[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*[.,!?;:]*/g) ?? [];
  const diff = diffWords(source, transcript);
  const tokenMisses = [];
  for (const part of diff) {
    if (part.type !== 'extra') tokenMisses.push(part.type === 'missing');
  }
  let tokenIndex = 0;
  return words.map(word => {
    const clean = word.match(/^[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*/)?.[0] ?? word;
    const count = tokenize(clean).length;
    const missed = tokenMisses.slice(tokenIndex, tokenIndex + count).some(Boolean);
    tokenIndex += count;
    return { text: word, missed };
  });
}

export function markExtra(sentence, transcript) {
  const diff = diffWords(sentence, transcript);
  const actual = diff.filter(part => part.type !== 'missing');
  let tokenIndex = 0;
  return String(transcript ?? '').split(/\s+/).filter(Boolean).map(text => {
    const count = tokenize(text).length;
    const extra = count > 0 && actual.slice(tokenIndex, tokenIndex + count).some(part => part.type === 'extra');
    tokenIndex += count;
    return { text, extra };
  });
}

export function countsAsSpoken({ recognized = false, recorded = false } = {}) {
  return Boolean(recognized || recorded);
}
