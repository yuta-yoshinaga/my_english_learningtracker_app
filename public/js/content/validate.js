import { matchesPattern } from '../core/grade.js';

const nonempty = value => typeof value === 'string' && value.trim().length > 0;
const matchesAny = (text, patterns) => Array.isArray(patterns) && patterns.some(pattern => matchesPattern(text, pattern));

/** @param {any[]} units @returns {string[]} */
export function validateUnits(units) {
  const errors = [];
  const ids = new Set();
  const sentences = new Set();
  const japanese = new Set();
  const english = new Set();
  if (!Array.isArray(units)) return ['units must be an array'];
  const addId = (id, path) => {
    if (typeof id !== 'string' || !/^[a-z]+(?:-[a-z0-9]+)*$/.test(id)) errors.push(`${path}: invalid id`);
    else if (ids.has(id)) errors.push(`${path}: duplicate id ${id}`);
    else ids.add(id);
  };
  for (const [index, unit] of units.entries()) {
    const path = `unit ${index + 1}`;
    if (!unit || typeof unit !== 'object') { errors.push(`${path}: missing unit`); continue; }
    addId(unit.id, `${path}.id`);
    for (const field of ['titleJa', 'titleEn', 'goalJa', 'tipJa']) {
      if (!nonempty(unit[field])) errors.push(`${path}.${field}: required`);
    }
    if (!Array.isArray(unit.frames) || !unit.frames.length) errors.push(`${path}.frames: required`);
    else unit.frames.forEach((frame, frameIndex) => {
      for (const field of ['en', 'ja']) if (!nonempty(frame?.[field])) errors.push(`${path}.frames[${frameIndex}].${field}: required`);
    });
    if (!Array.isArray(unit.cards) || !unit.cards.length) { errors.push(`${path}.cards: required`); continue; }
    for (const [cardIndex, card] of unit.cards.entries()) {
      const cardPath = `${path}.cards[${cardIndex}]`;
      if (!card || typeof card !== 'object') { errors.push(`${cardPath}: missing card`); continue; }
      addId(card.id, `${cardPath}.id`);
      if (
        !Array.isArray(card.patterns) ||
        card.patterns.length === 0 ||
        card.patterns.some(pattern => !nonempty(pattern))
      ) errors.push(`${cardPath}.patterns: required`);
      if (card.kind === 'phrase') {
        for (const field of ['ja', 'en']) if (!nonempty(card[field])) errors.push(`${cardPath}.${field}: required`);
        if (nonempty(card.en)) {
          const jaKey = card.ja.trim();
          const key = card.en.toLowerCase().trim();
          if (japanese.has(jaKey)) errors.push(`${cardPath}.ja: duplicate Japanese sentence`);
          if (english.has(key)) errors.push(`${cardPath}.en: duplicate English sentence`);
          japanese.add(jaKey);
          english.add(key);
          if (sentences.has(key)) errors.push(`${cardPath}.en: duplicate sentence`);
          sentences.add(key);
          if (!matchesAny(card.en, card.patterns)) errors.push(`${cardPath}.en: does not match a pattern`);
        }
      } else if (card.kind === 'talk') {
        for (const field of ['questionEn', 'questionJa']) if (!nonempty(card[field])) errors.push(`${cardPath}.${field}: required`);
        if (nonempty(card.questionJa)) {
          const key = card.questionJa.trim();
          if (japanese.has(key)) errors.push(`${cardPath}.questionJa: duplicate Japanese sentence`);
          japanese.add(key);
        }
        if (nonempty(card.questionEn)) {
          const key = card.questionEn.toLowerCase().trim();
          if (english.has(key)) errors.push(`${cardPath}.questionEn: duplicate English sentence`);
          english.add(key);
        }
        if (
          !Array.isArray(card.starters) || card.starters.length < 2 || card.starters.length > 3 ||
          card.starters.some(item => !nonempty(item))
        ) errors.push(`${cardPath}.starters: expected two or three openings`);
        if (
          !Array.isArray(card.models) || card.models.length < 2 || card.models.length > 3 ||
          card.models.some(item => !nonempty(item))
        ) errors.push(`${cardPath}.models: expected two or three answers`);
        else card.models.forEach((model, modelIndex) => {
          const key = model.toLowerCase().trim();
          if (english.has(key)) errors.push(`${cardPath}.models[${modelIndex}]: duplicate English sentence`);
          english.add(key);
          if (sentences.has(key)) errors.push(`${cardPath}.models[${modelIndex}]: duplicate sentence`);
          sentences.add(key);
          if (!matchesAny(model, card.patterns)) errors.push(`${cardPath}.models[${modelIndex}]: does not match a pattern`);
        });
      } else errors.push(`${cardPath}.kind: must be phrase or talk`);
    }
  }
  return errors;
}
