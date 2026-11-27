'use strict';

const groups = [
  ['Ability checks', abilities.map((name, ability) => [name + ' check', ability])],
  ['Skills', skillNames.map((name, index) => [name, skillAb[index], 'skills', index])],
  ['Saving throws', abilities.map((name, ability) => [name + ' save', ability, 'saves', ability])]
];
const characterRolls = groups.flatMap(([, options]) => options);
let rollIndex = 0;
$('roll-kind').innerHTML = groups.map(([name, options]) =>
  '<optgroup label="' + esc(name) + '">' + options.map(([label]) =>
    '<option value="' + rollIndex++ + '">' + esc(label) + '</option>'
  ).join('') + '</optgroup>'
).join('');

function rollerCharacters() {
  return role === 'player' ? (live?.own ? [live.own] : []) : state.chars;
}

function renderRollCharacters() {
  const select = $('roll-character');
  const previous = select.value;
  const characters = rollerCharacters();
  select.innerHTML = '<option value="">Manual bonus only</option>' + characters.map(c =>
    '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>'
  ).join('');
  if (characters.some(c => String(c.id) === previous)) select.value = previous;
  renderRollCalculation();
  renderCombatActions();
}

function selectedRollModifier() {
  const c = rollerCharacters().find(character => String(character.id) === $('roll-character').value);
  if (!c) return null;
  const [, ability, field, index] = characterRolls[Number($('roll-kind').value)];
  const training = field === 'saves' ? c.saves ?? classSaves[c.class] ?? [] : c.skills ?? [];
  return {
    ability: mod(c.vals[ability]),
    name: abilities[ability],
    proficiency: field && training.includes(index) ? characterProficiency(c.level) : 0
  };
}

function rollBonus(count, sides) {
  const manual = num('bonus');
  const selected = count === 1 && sides === 20 ? selectedRollModifier() : null;
  return manual + (selected ? selected.ability + selected.proficiency : 0);
}

function renderRollCalculation() {
  const selected = selectedRollModifier();
  $('roll-kind').disabled = !selected;
  if (!selected) {
    $('roll-calculation').textContent = 'Manual bonus only.';
    return;
  }
  if (num('count', 1) !== 1 || num('sides') !== 20) {
    $('roll-calculation').textContent = 'Choose one d20 to use this character modifier.';
    return;
  }
  const parts = [selected.name + ' ' + sign(selected.ability)];
  if (selected.proficiency) parts.push('proficiency ' + sign(selected.proficiency));
  if (num('bonus')) parts.push('manual ' + sign(num('bonus')));
  $('roll-calculation').textContent = parts.join(' · ') + ' · Total ' + sign(rollBonus(1, 20));
}

for (const id of ['roll-character', 'roll-kind', 'sides', 'count', 'bonus']) {
  $(id).addEventListener('input', renderRollCalculation);
}

const classHitDice = new Map([
  ['barbarian', 12],
  ...['fighter', 'paladin', 'ranger'].map(name => [name, 10]),
  ...['bard', 'cleric', 'druid', 'monk', 'rogue', 'warlock'].map(name => [name, 8]),
  ...['sorcerer', 'wizard'].map(name => [name, 6])
]);

function startingHitPoints(className, level, constitution) {
  const die = classHitDice.get(className.trim().toLowerCase());
  if (Number(level) !== 1 || !die || !Number.isInteger(constitution) ||
      constitution < 1 || constitution > 30) return null;
  return die + mod(constitution);
}

function setupSheetCalculations(editor) {
  const field = key => editor.querySelector('[data-key="' + key + '"]');
  const level = field('level');
  const className = field('class');
  const max = field('max');
  const current = field('hp');
  const constitution = editor.querySelector('[data-score="2"]');
  const dexterity = editor.querySelector('[data-score="1"]');
  let fillMax = max.value === '';
  let fillCurrent = current.value === '' && fillMax;

  function update() {
    const hp = startingHitPoints(className.value, level.value, Number(constitution.value));
    if (fillMax) max.value = hp ?? '';
    if (fillCurrent) current.value = hp ?? '';
    const dex = Number(dexterity.value);
    const notes = ['Proficiency ' + sign(characterProficiency(level.value))];
    if (dex >= 1 && dex <= 30) {
      notes.push('Base initiative ' + sign(mod(dex)), 'Base unarmored AC ' + (10 + mod(dex)));
    }
    if (hp !== null) notes.push('Level 1 starting HP ' + hp);
    $('sheet-calculations').textContent = notes.join(' · ');
  }

  editor.oninput = event => {
    if (event.target === max) {
      fillMax = false;
      if (fillCurrent) current.value = max.value;
      fillCurrent = false;
    }
    if (event.target === current) fillCurrent = false;
    update();
  };
  update();
}
