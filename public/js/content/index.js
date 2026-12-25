import { UNITS_ONE } from './units-1.js';
import { UNITS_TWO } from './units-2.js';

export const UNITS = [...UNITS_ONE, ...UNITS_TWO];
export const ALL_CARDS = UNITS.flatMap(unit => unit.cards);

/** @param {string} id @returns {object|undefined} */
export function findCard(id) {
  return ALL_CARDS.find(card => card.id === id);
}
