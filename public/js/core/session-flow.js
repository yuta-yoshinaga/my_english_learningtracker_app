const SNAPSHOT_MAX_AGE = 10 * 60 * 1000;
const SNAPSHOT_KEY = 'english-tracker-session-v1';

/** Create a card queue that tracks presentation identity and rating totals. */
export function createSessionFlow(ids, restored = null) {
  const queue = restored ? [...restored.queue] : [...ids];
  const againQueued = new Set(restored?.againQueued || []);
  const counts = { again: 0, good: 0, easy: 0, ...(restored?.counts || {}) };
  const ratedCards = new Set(restored?.ratedCards || []);
  const totalCards = ids.length;
  let totalPresentations = restored?.totalPresentations ?? 0;
  let active = restored ? restored.active : queue.shift() ?? null;
  if (!restored && active !== null) totalPresentations = 1;
  const current = () => active;
  const rate = (rating, id) => {
    if (active === null || id !== active || !Object.hasOwn(counts, rating)) return false;
    counts[rating] += 1;
    ratedCards.add(active);
    if (rating === 'again' && !againQueued.has(active)) {
      againQueued.add(active);
      queue.push(active);
    }
    active = queue.shift() ?? null;
    if (active !== null) totalPresentations += 1;
    return true;
  };
  const position = () => ({ index: totalPresentations, total: totalCards + againQueued.size });
  const finished = () => active === null && queue.length === 0;
  const results = () => ({ ...counts, uniqueCards: ratedCards.size });
  const snapshot = (now = Date.now()) => ({
    createdAt: now,
    ids: [...ids],
    active,
    queue: [...queue],
    againQueued: [...againQueued],
    ratedCards: [...ratedCards],
    counts: { ...counts },
    totalPresentations
  });
  return { current, rate, position, finished, results, snapshot };
}

export function restoreSessionFlow(snapshot, ids, now = Date.now()) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return null;
  const known = new Set(ids);
  const sessionIds = snapshot.ids;
  const validSessionIds = Array.isArray(sessionIds) && sessionIds.length >= 1 && sessionIds.length <= 60
    && new Set(sessionIds).size === sessionIds.length
    && sessionIds.every(id => typeof id === 'string' && known.has(id));
  if (!validSessionIds) return null;
  const sessionSet = new Set(sessionIds);
  const validId = id => typeof id === 'string' && sessionSet.has(id);
  const arrays = ['queue', 'againQueued', 'ratedCards'];
  if (!Number.isFinite(snapshot.createdAt) || now - snapshot.createdAt < 0
    || now - snapshot.createdAt > SNAPSHOT_MAX_AGE || !validId(snapshot.active)) return null;
  for (const key of arrays) {
    if (!Array.isArray(snapshot[key]) || snapshot[key].length > sessionIds.length
      || !snapshot[key].every(validId) || new Set(snapshot[key]).size !== snapshot[key].length) return null;
  }
  const remaining = [snapshot.active, ...snapshot.queue];
  if (new Set(remaining).size !== remaining.length || snapshot.queue.includes(snapshot.active)
    || new Set([...snapshot.ratedCards, ...remaining]).size !== sessionIds.length
      || !sessionIds.every(id => snapshot.ratedCards.includes(id) || remaining.includes(id))
    || !snapshot.againQueued.every(id => snapshot.queue.includes(id) || id === snapshot.active
    || snapshot.ratedCards.includes(id))) return null;
  const counts = snapshot.counts;
  if (!counts || typeof counts !== 'object' || Object.keys(counts).some(key => !['again', 'good', 'easy'].includes(key))
    || !['again', 'good', 'easy'].every(key => Number.isSafeInteger(counts[key]) && counts[key] >= 0
    && counts[key] <= sessionIds.length * 2)) return null;
  const ratingTotal = counts.again + counts.good + counts.easy;
  if (!Number.isSafeInteger(snapshot.totalPresentations) || snapshot.totalPresentations < 1
    || snapshot.totalPresentations > sessionIds.length * 2 || snapshot.ratedCards.length > sessionIds.length
    || ratingTotal > snapshot.totalPresentations) return null;
  return createSessionFlow(sessionIds, snapshot);
}

export function readSessionSnapshot(storage, ids, now = Date.now()) {
  let raw;
  try { if (storage === undefined) storage = globalThis.sessionStorage; } catch { return null; }
  try {
    raw = storage?.getItem(SNAPSHOT_KEY);
    storage?.removeItem(SNAPSHOT_KEY);
  } catch {
    return null;
  }
  if (!raw || raw.length > 100000) return null;
  try {
    const parsed = JSON.parse(raw);
    const wrapped = parsed && typeof parsed === 'object' && parsed.flow;
    const flow = restoreSessionFlow(wrapped ? parsed.flow : parsed, ids, now);
    return flow ? { flow, events: wrapped && Array.isArray(parsed.events) ? parsed.events.slice(-120) : [] } : null;
  } catch { return null; }
}

export function writeSessionSnapshot(flow, storage, events = []) {
  try {
    if (storage === undefined) storage = globalThis.sessionStorage;
    if (typeof storage?.setItem !== 'function') return false;
    storage.setItem(SNAPSHOT_KEY, JSON.stringify({ flow: flow.snapshot(), events: events.slice(-120) }));
    return true;
  } catch { return false; }
}
