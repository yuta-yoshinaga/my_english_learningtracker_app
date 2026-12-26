export function splitUnit(cards) {
  const parts = [];
  for (const kind of ['phrase', 'talk']) {
    const matching = cards.filter(card => card.kind === kind);
    for (let offset = 0; offset < matching.length; offset += 4) {
      parts.push({ number: parts.length + 1, kind, cards: matching.slice(offset, offset + 4) });
    }
  }
  return parts;
}

export function nextPart(parts, reviewedIds) {
  return parts.find(part => part.cards.some(card => !reviewedIds.includes(card.id))) ?? parts[0];
}
