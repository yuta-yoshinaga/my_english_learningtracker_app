const intervals = [0, 1, 3, 7, 14, 30];
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value) &&
  (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
const validDay = day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && new Date(`${day}T00:00:00Z`).toISOString().slice(0,
  10) === day;

/** @returns {{version:1,cards:Object,days:Object,settings:{rate:number,dailyGoal:number}}} */
export function createState() { return { version: 1, cards: {}, days: {}, settings: { rate: 0.9, dailyGoal: 10 } }; }

/** @param {Date} date @returns {string} */
export function localDay(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) throw new TypeError('date must be valid');
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/** @param {string} day @param {number} n @returns {string} */
export function addDays(day, n) {
  if (!validDay(day) || !Number.isInteger(n)) throw new TypeError('invalid day or offset');
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

/** @param {any} state @param {string} cardId @param {'again'|'good'|'easy'} rating @param {{now:Date,spoken?:boolean}} options */
export function review(state, cardId, rating, { now, spoken = false }) {
  if (!plain(state) || typeof cardId !== 'string' || !cardId || ['__proto__',
 'constructor', 'prototype'].includes(cardId) || !['again', 'good',
    'easy'].includes(rating) || !(now instanceof Date) || Number.isNaN(now.getTime()) ||
    typeof spoken !== 'boolean') throw new TypeError('invalid review');
  const today = localDay(now), old = state.cards?.[cardId] ?? { box: 0, dueDay: today, reps: 0, lapses: 0 };
  const early = Boolean(state.cards?.[cardId] && old.dueDay > today && rating !== 'again');
  const box = early ? old.box : rating === 'again' ? 0 : Math.min(5, old.box + (rating === 'easy' ? 2 : 1));
  const dueDay = early ? old.dueDay : addDays(today, intervals[box]);
  const card = { box, dueDay, reps: old.reps + 1, lapses: old.lapses + (rating === 'again' ? 1 : 0) };
  const day = state.days?.[today] ?? { reviews: 0, speaking: 0 };
  return { ...state, cards: { ...state.cards, [cardId]: card },
    days: { ...state.days, [today]: { reviews: day.reviews + 1, speaking: day.speaking + (spoken ? 1 : 0) } } };
}

/** @param {any} state @param {string} today @returns {number} */
export function streak(state, today) {
  if (!validDay(today)) return 0;
  let cursor = state?.days?.[today]?.reviews ? today : addDays(today, -1), count = 0;
  while (state?.days?.[cursor]?.reviews > 0) { count++; cursor = addDays(cursor, -1); }
  return count;
}

/** @param {any} state @param {string[]} cardIds @param {string} today */
export function summary(state, cardIds, today) {
  const cards = cardIds.map(id => state.cards[id]).filter(Boolean);
  return { total: cardIds.length, started: cards.length, mastered: cards.filter(card => card.box >= 4).length,
 due: cards.filter(card => card.dueDay <= today).length, todayReviews: state.days[today]?.reviews ?? 0,
    streak: streak(state, today) };
}

/** @param {any} state @returns {string} */
export function exportState(state) { return JSON.stringify(state); }

/** @param {string} json @returns {{ok:true,state:ReturnType<typeof createState>}|{ok:false,error:string}} */
export function importState(json) {
  try {
    if (typeof json !== 'string') throw new Error('input must be JSON text');
    const source = JSON.parse(json);
    if (!plain(source) || source.version !== 1 || !plain(source.cards) || !plain(source.days) ||
      !plain(source.settings)) throw new Error('invalid state shape or version');
    const settings = source.settings;
    if (Object.keys(settings).some(key => !['rate', 'dailyGoal'].includes(key)) ||
      typeof settings.rate !== 'number' || !Number.isFinite(settings.rate) || settings.rate < 0.5 ||
      settings.rate > 1.5 || !Number.isInteger(settings.dailyGoal) || settings.dailyGoal < 1 ||
      settings.dailyGoal > 10000) throw new Error('invalid settings');
    const state = createState(); state.settings = { rate: source.settings.rate, dailyGoal: source.settings.dailyGoal };
    for (const [id, card] of Object.entries(source.cards)) {
      if (!id || ['__proto__', 'constructor', 'prototype'].includes(id) || !plain(card) ||
        !Number.isInteger(card.box) || card.box < 0 || card.box > 5 || !validDay(card.dueDay) ||
        !Number.isInteger(card.reps) || card.reps < 0 || !Number.isInteger(card.lapses) ||
        card.lapses < 0) throw new Error('invalid card');
      state.cards[id] = { box: card.box, dueDay: card.dueDay, reps: card.reps, lapses: card.lapses };
    }
    for (const [day, counts] of Object.entries(source.days)) {
      if (!validDay(day) || !plain(counts) || !Number.isInteger(counts.reviews) ||
        counts.reviews < 0 || !Number.isInteger(counts.speaking) || counts.speaking < 0 ||
        counts.speaking > counts.reviews) throw new Error('invalid day');
      state.days[day] = { reviews: counts.reviews, speaking: counts.speaking };
    }
    return { ok: true, state };
  } catch (error) { return { ok: false, error: error instanceof Error ? error.message : 'invalid input' }; }
}
