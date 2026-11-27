'use strict';

const combatSaveAbilities = ['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA'];
const maxCombatActions = 12;

function cleanCombatActions(actions) {
  if (!Array.isArray(actions)) return [];
  return actions.slice(0, maxCombatActions).filter(action => action && typeof action.name === 'string' && action.name.trim()).map(action => ({
    name: action.name.trim().slice(0, 100),
    mode: ['attack', 'save', 'effect'].includes(action.mode) ? action.mode : 'effect',
    bonus: typeof action.bonus === 'string' ? action.bonus.slice(0, 24) : '',
    save: combatSaveAbilities.includes(action.save) ? action.save : 'DEX',
    dc: typeof action.dc === 'string' ? action.dc.slice(0, 8) : '',
    damage: typeof action.damage === 'string' ? action.damage.slice(0, 40) : '',
    range: typeof action.range === 'string' ? action.range.slice(0, 100) : '',
    notes: typeof action.notes === 'string' ? action.notes.slice(0, 500) : ''
  }));
}

function actionDamage(formula) {
  const match = String(formula).trim().match(/^(\d{0,3})d(4|6|8|10|12|20|100)(?:\s*([+-])\s*(\d{1,4}))?$/i);
  if (!match) return null;
  const count = Number(match[1] || 1);
  const bonus = Number((match[3] ?? '+') + (match[4] ?? '0'));
  return count >= 1 && count <= 100 && Math.abs(bonus) <= 1000 ? [count, Number(match[2]), bonus] : null;
}

function characterCombatActions(character) {
  if (!character) return [];
  const saved = cleanCombatActions(character.combatActions);
  const attacks = (character.attacks ?? []).filter(row => String(row[0] ?? '').trim()).map(([name, bonus, damage, range]) =>
    ({ name, bonus, damage, range, mode: 'attack' }));
  if (String(character.species).trim().toLowerCase() === 'dragonborn' &&
      !saved.some(action => action.name.toLowerCase() === 'breath weapon')) {
    const level = Number(character.level);
    saved.push({
      name: 'Breath Weapon', mode: 'save', save: 'DEX',
      dc: String(8 + mod(character.vals[2]) + characterProficiency(level)),
      damage: (1 + Number(level >= 5) + Number(level >= 11) + Number(level >= 17)) + 'd10',
      range: '15-foot cone or 30-foot line, 5 feet wide',
      notes: 'Replaces one attack. Half damage on a successful save. Use your ancestry’s damage type. ' +
        characterProficiency(level) + ' uses per long rest. Track uses on your sheet.'
    });
  }
  return [...attacks, ...saved];
}

function mountCombatActionEditor(editor, character) {
  const container = editor.querySelector('[data-action-rows]');
  const add = editor.querySelector('[data-add-action]');
  function appendAction(action = {}) {
    const row = document.createElement('fieldset');
    row.className = 'combat-action-row';
    const input = (key, label, limit, placeholder = '') =>
      '<label>' + label + '<input data-action-field="' + key + '" maxlength="' + limit +
      '" value="' + esc(action[key] ?? '') + '" placeholder="' + placeholder + '"></label>';
    row.innerHTML = '<div class="grid">' + input('name', 'Action name', 100) +
      '<label>Resolution<select data-action-field="mode"><option value="attack">Attack roll</option><option value="save">Target saving throw</option><option value="effect">Effect only</option></select></label>' +
      input('bonus', 'Attack bonus', 24, '+5') +
      '<label>Target save<select data-action-field="save">' + combatSaveAbilities.map(name => '<option>' + name + '</option>').join('') + '</select></label>' +
      input('dc', 'Save DC', 8, '12') + input('damage', 'Damage dice', 40, '1d8+3') +
      input('range', 'Range or area', 100) + '</div>' +
      '<label>Effect, damage type, or uses<textarea data-action-field="notes" maxlength="500" rows="2">' + esc(action.notes ?? '') +
      '</textarea></label><button type="button">Remove action</button>';
    row.querySelector('[data-action-field="mode"]').value = action.mode ?? 'attack';
    row.querySelector('[data-action-field="save"]').value = action.save ?? 'DEX';
    row.querySelector('button').onclick = () => { row.remove(); add.disabled = false; };
    container.append(row);
    add.disabled = container.children.length >= maxCombatActions;
  }
  cleanCombatActions(character.combatActions).forEach(appendAction);
  add.onclick = () => appendAction();
}

function readCombatActionEditor(editor) {
  return cleanCombatActions([...editor.querySelectorAll('.combat-action-row')].map(row =>
    Object.fromEntries([...row.querySelectorAll('[data-action-field]')].map(field =>
      [field.dataset.actionField, field.value]))));
}

function renderCombatActions() {
  const characterSelect = $('combat-character');
  const previous = characterSelect.value;
  const characters = rollerCharacters();
  characterSelect.innerHTML = '<option value="">Choose a character</option>' + characters.map(c =>
    '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>').join('');
  if (characters.some(c => String(c.id) === previous)) characterSelect.value = previous;
  else if (characters.length === 1) characterSelect.value = String(characters[0].id);
  renderCombatActionChoices();
}

function renderCombatActionChoices() {
  const actionSelect = $('combat-action');
  const previous = actionSelect.value;
  const actions = characterCombatActions(rollerCharacters().find(c => String(c.id) === $('combat-character').value));
  actionSelect.innerHTML = '<option value="">Choose an action</option>' + actions.map(({name}, i) =>
    '<option value="' + i + '">' + esc(name) + '</option>').join('');
  if (previous !== '' && actions[Number(previous)]) actionSelect.value = previous;
  renderSelectedCombatAction();
}

function renderSelectedCombatAction() {
  const selected = $('combat-action').value;
  const character = rollerCharacters().find(c => String(c.id) === $('combat-character').value);
  const action = selected === '' ? null : characterCombatActions(character)[Number(selected)];
  const attack = $('combat-attack');
  const damage = $('combat-damage');
  attack.disabled = true;
  damage.disabled = true;
  attack.onclick = null;
  damage.onclick = null;
  if (!action) {
    $('combat-action-detail').textContent = 'Save attacks or custom combat actions on the full character sheet.';
    return;
  }
  const rawBonus = String(action.bonus ?? '').trim();
  const bonus = /^[+-]?\d{1,4}$/.test(rawBonus) && Math.abs(Number(rawBonus)) <= 1000 ? Number(rawBonus) : null;
  const damageRoll = actionDamage(action.damage);
  const label = character.name + ' — ' + action.name;
  const resolution = action.mode === 'save' ? 'Target rolls ' + action.save + ' against DC ' + (action.dc || 'set by DM')
    : action.mode === 'attack' ? (bonus === null ? 'Enter a numeric attack bonus on the sheet' : 'Attack ' + sign(bonus)) : 'Apply the listed effect';
  $('combat-action-detail').textContent = [resolution, action.damage && 'Damage ' + action.damage, action.range, action.notes].filter(Boolean).join(' · ');
  if (action.mode === 'attack' && bonus !== null) {
    attack.disabled = false;
    attack.onclick = () => showRoll(1, 20, bonus, $('mode').value, label + ' attack');
  }
  if (damageRoll) {
    damage.disabled = false;
    damage.onclick = () => showRoll(...damageRoll, 'normal', label + ' damage');
  }
}

$('combat-character').onchange = () => { $('combat-action').value = ''; renderCombatActionChoices(); };
$('combat-action').onchange = renderSelectedCombatAction;
