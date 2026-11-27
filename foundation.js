'use strict';

const campaigns = Object.freeze({
  vareth: {
    title: 'Vareth',
    workshop: 'tabletop-v3-workshop',
    dm: 'tabletop-v3-dm-vareth'
  }
});

function validateSavedState(value) {
  const validId = id => typeof id === 'number' && Number.isFinite(id);
  if (!value || !Array.isArray(value.chars) || !Array.isArray(value.fighters) ||
      !Array.isArray(value.log) ||
      !value.chars.every(c => c && validId(c.id) && typeof c.name === 'string' &&
        Number.isInteger(c.level) && Array.isArray(c.vals) && c.vals.length === 6 &&
        c.vals.every(Number.isFinite) &&
        ['skills', 'saves'].every(k => c[k] == null || Array.isArray(c[k])) &&
        ['attacks', 'spells'].every(k => c[k] == null ||
          (Array.isArray(c[k]) && c[k].every(Array.isArray)))) ||
      !value.fighters.every(f => f && validId(f.id) && typeof f.name === 'string' &&
        [f.hp, f.max, f.ac, f.init].every(Number.isFinite) && f.max > 0) ||
      (value.journal != null && (!Array.isArray(value.journal) ||
        !value.journal.every(entry => entry && typeof entry.time === 'string'))) ||
      ['partyLoot', 'sharedRolls'].some(k => value[k] != null && !Array.isArray(value[k]))) {
    throw new Error('This file does not contain a valid toolkit backup.');
  }
  return value;
}

function loadSavedState(key) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? validateSavedState(JSON.parse(saved)) : initial();
  } catch {
    return initial();
  }
}
