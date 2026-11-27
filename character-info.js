'use strict';

function showCharacterInfo(character) {
  if (role !== 'host' || !character) return;
  const sheet = defaults(copy(character));
  const fieldList = keys => '<dl class="info-fields">' + keys.map(key => {
    const value = sheet[key] === '' || sheet[key] == null ? '—' : sheet[key];
    return '<div><dt>' + esc(textFields[key]) + '</dt><dd>' + esc(value) + '</dd></div>';
  }).join('') + '</dl>';
  const training = (labels, indexes) => esc(labels.filter((_, i) => indexes.includes(i)).join(', ') || 'None listed');
  const listEntries = (title, rows, headers) => {
    const populated = rows.filter(row => row.some(cell => String(cell ?? '').trim()));
    if (!populated.length) return '<h3>' + title + '</h3><p class="muted">None listed</p>';
    return '<h3>' + title + '</h3><ul>' + populated.map(row =>
      '<li>' + headers.map((header, index) => row[index]
        ? '<b>' + header + '</b> ' + esc(row[index])
        : '').filter(Boolean).join(' · ') + '</li>'
    ).join('') + '</ul>';
  };

  $('character-info-title').textContent = sheet.name + ' · Level ' + sheet.level;
  const storyFields = ['backstory', 'appearance', 'reason', 'goals', 'cooperate'];
  const quickFields = ['player', 'species', 'class', 'background', 'hp', 'max', 'ac'];
  $('character-info-body').innerHTML =
    '<h3>Overview</h3>' + fieldList(quickFields) +
    '<h3>Ability scores and training</h3><dl class="info-fields">' +
    abilities.map((ability, index) => '<div><dt>' + ability + '</dt><dd>' +
      esc(sheet.vals[index]) + ' (' + sign(mod(sheet.vals[index])) + ')</dd></div>').join('') +
    '</dl><p><b>Skills</b> ' + training(skillNames, sheet.skills) + '</p>' +
    '<p><b>Saving throws</b> ' + training(abilities, sheet.saves) + '</p>' +
    '<h3>Backstory and roleplaying</h3>' + fieldList(storyFields) +
    '<h3>Equipment, features and spellcasting</h3>' +
    fieldList(Object.keys(textFields).filter(key => !['name', ...quickFields, ...storyFields].includes(key))) +
    listEntries('Attacks', sheet.attacks, ['Name', 'Bonus', 'Damage', 'Range']) +
    listEntries('Spells', sheet.spells, ['Name', 'Level', 'Effect']) +
    listEntries('Combat abilities', characterCombatActions(sheet).slice(sheet.attacks.filter(row => String(row[0] ?? '').trim()).length).map(action => [action.name, action.mode === 'save' ? action.save + ' DC ' + action.dc : action.bonus, action.damage, action.range, action.notes]), ['Name', 'Roll', 'Damage', 'Range', 'Effect']);
  $('character-info').showModal();
}
