/** @param {{cards:Array<{id:string}>,state:any,today:string,size:number,rng:()=>number}} input @returns {string[]} */
export function buildSession({ cards, state, today, size, rng }) {
  if (!Array.isArray(cards) || !Number.isInteger(size) || size <= 0 || typeof rng !== 'function') return [];
  const unique = [], seen = new Set();
  for (const card of cards) if (card && typeof card.id === 'string' && !seen.has(card.id)) { seen.add(card.id); unique.push(card); }
  const due = unique.filter(card => state.cards?.[card.id] && state.cards[card.id].dueDay <= today);
  const undecided = [...due];
  const sorted = [];
  while (undecided.length) {
    // biome-ignore lint/complexity/useMathMinMax: due days are strings, so Math.min would give NaN.
    const oldest = undecided.reduce((min, card) => cardDue(card, state) < min ? cardDue(card, state) : min, cardDue(undecided[0], state));
    const tied = undecided.filter(card => cardDue(card, state) === oldest);
    const index = Math.min(tied.length - 1, Math.max(0, Math.floor(rng() * tied.length)));
    sorted.push(tied[index]); undecided.splice(undecided.indexOf(tied[index]), 1);
  }
  const ordered = [...sorted, ...unique.filter(card => !state.cards?.[card.id])];
  return ordered.slice(0, size).map(card => card.id);
}

export function buildExtraSession(cards, state, size = 10, recentIds = []) {
  if (!Array.isArray(cards) || !Number.isInteger(size) || size < 1) return [];
  const unique = [...new Map(cards.filter(card => card?.id).map(card => [card.id, card])).values()];
  const sorted = unique.sort((a, b) => {
    const left = state.cards?.[a.id]?.dueDay ?? '9999-12-31';
    const right = state.cards?.[b.id]?.dueDay ?? '9999-12-31';
    return left.localeCompare(right) || a.id.localeCompare(b.id);
  });
  const recent = new Set(recentIds);
  return [...sorted.filter(card => !recent.has(card.id)), ...sorted.filter(card => recent.has(card.id))]
    .slice(0, size).map(card => card.id);
}
const cardDue = (card, state) => state.cards[card.id].dueDay;
