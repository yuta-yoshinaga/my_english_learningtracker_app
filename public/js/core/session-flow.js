export function createSessionFlow(ids) {
  let queue = [...ids], rated = false, again = new Set(), active = null;
  return { next() { active = queue.shift() ?? null; rated = false; return active; }, rate(rating) { if (!active || rated || !['again','good','easy'].includes(rating)) return false; rated = true; if (rating === 'again' && !again.has(active)) { again.add(active); queue.push(active); } active = null; return true; }, finish() { return queue.length === 0 && active === null; }, pending() { return [...queue]; } };
}
