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

function renderSheetCalculations(editor) {
  const level = editor.querySelector('[data-key="level"]').value;
  const dexterity = Number(editor.querySelector('[data-score="1"]').value);
  $('sheet-calculations').textContent = 'Proficiency ' + sign(characterProficiency(level)) +
    (dexterity >= 1 && dexterity <= 30 ? ' · Base initiative ' + sign(mod(dexterity)) + ' · Base unarmored AC ' + (10 + mod(dexterity)) : '');
}
