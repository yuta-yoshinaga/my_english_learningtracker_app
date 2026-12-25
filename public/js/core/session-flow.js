/** Create a card queue that tracks presentation identity and rating totals. */
export function createSessionFlow(ids) {
  const queue = [...ids];
  const againQueued = new Set();
  const counts = { again: 0, good: 0, easy: 0 };
  const ratedCards = new Set();
  const totalCards = ids.length;
  let totalPresentations = 0;
  let active = queue.shift() ?? null;
  if (active !== null) {
    totalPresentations = 1;
  }
  const current = () => active;
  const rate = (rating, id) => {
    if (active === null || id !== active || !Object.hasOwn(counts, rating)) {
      return false;
    }
    counts[rating] += 1;
    ratedCards.add(active);
    if (rating === 'again' && !againQueued.has(active)) {
      againQueued.add(active);
      queue.push(active);
    }
    active = queue.shift() ?? null;
    if (active !== null) {
      totalPresentations += 1;
    }
    return true;
  };
  const position = () => ({ index: active === null ? totalPresentations : totalPresentations, total: totalCards + againQueued.size });
  const finished = () => active === null && queue.length === 0;
  const results = () => ({ ...counts, uniqueCards: ratedCards.size });
  return { current, rate, position, finished, results };
}
