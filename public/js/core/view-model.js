const INTERVALS = [0, 1, 3, 7, 14, 30];

export function nextIntervalCaption(rating, box = 0) {
  const nextBox = rating === 'again' ? 0 : Math.min(5, Math.max(0, box) + (rating === 'easy' ? 2 : 1));
  const days = INTERVALS[nextBox];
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

export function splitFrame(frame) {
  const source = String(frame ?? '');
  return source.split('___').map((text, index) => ({ text, gapAfter: index < source.split('___').length - 1 }));
}

export function highlightPatternWords(sentence, pattern) {
  const words = String(sentence ?? '').match(/[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*/g) ?? [];
  const literals = String(pattern ?? '').toLowerCase().replace(/[‘’]/g, "'").match(/[a-z0-9]+(?:'[a-z0-9]+)*/g) ?? [];
  const normalized = words.map(word => word.toLowerCase().replace(/[’]/g, "'"));
  const selected = new Set();
  let cursor = 0;
  for (const literal of literals) {
    const found = normalized.indexOf(literal, cursor);
    if (found >= 0) {
      selected.add(found);
      cursor = found + 1;
    }
  }
  return words.map((word, index) => ({ word, highlighted: selected.has(index) }));
}

export function countsAsSpoken({ recognized = false, recorded = false } = {}) {
  return Boolean(recognized || recorded);
}
