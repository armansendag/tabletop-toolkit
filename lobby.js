'use strict';
// Host owns campaign state. Only an explicit public projection travels to players.
let role='offline', peer=null, upstream=null, clients=new Map(), live=null, rev=0, pending=false;
const copy=o=>JSON.parse(JSON.stringify(o)), status=t=>$('netstatus').textContent=t;
function refresh(){renderCampaignMap();renderAll();renderJournal();$('editor').hidden=true;choices()}
function choices(){const old=$('ownchoice').value;$('ownchoice').innerHTML=state.chars.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');if(state.chars.some(c=>String(c.id)===old))$('ownchoice').value=old}
function roleUI(){const player=role==='player';document.body.dataset.role=role;renderRollCharacters();renderCampaignMap(true);if(role!=='host'&&$('character-info').open)$('character-info').close();$('menu-actions').hidden=role!=='offline'||!$('campaign').value;$('hostinfo').hidden=role!=='host';$('playerinfo').hidden=!player;$('leave').hidden=role==='offline';$('host').disabled=role!=='offline';$('join').disabled=role!=='offline';$('campaign').disabled=role!=='offline';for(const t of ['combat','journal'])document.querySelector(`[data-tab=${t}]`).hidden=player;if(player&&['combat','journal'].includes(document.querySelector('[data-tab].active')?.dataset.tab))document.querySelector('[data-tab=dice]').click();$('ink').hidden=role==='player';$('clearlog').disabled=player;choices()}
function publicView(entry){const c=state.chars.find(c=>String(c.id)===entry.cid);return {type:'snapshot',rev,session:$('session').value,partyLocation:sharedPartyLocation(),own:c?copy(c):null,round:state.round,active:state.active,fighters:state.fighters.map(f=>({id:f.id,name:f.name,type:f.type,init:f.init,...(f.type==='Player'?{hp:f.hp,max:f.max}:{defeated:f.hp===0})})),rolls:(state.sharedRolls||[]).slice(0,50)}}
function send(c,m){if(c?.open)try{c.send(m)}catch{}}
function broadcast(){if(role!=='host')return;rev++;for(const entry of clients.values())if(entry.approved)send(entry.conn,publicView(entry))}
const originalSave=save;save=function(){originalSave();if(role==='host')broadcast();if(role==='player')choices()};
function changeState(key) {
  storageKey = key;
  state = loadSavedState(key);
  refresh();
}
function closeLobby() {
  const oldRole = role;
  const oldPeer = peer;
  const oldUpstream = upstream;
  const oldClients = [...clients.values()];
  role = 'offline';
  peer = null;
  upstream = null;
  clients.clear();
  live = null;
  pending = false;
  rev = 0;
  for (const entry of oldClients) entry.conn.close();
  oldUpstream?.close();
  oldPeer?.destroy();
  $('roomcode').textContent = '';
  $('copycode').disabled = true;
  renderClients();
  renderLive();
  if (oldRole === 'host') changeState(campaigns[campaignId].workshop);
  roleUI();
}
$('copycode').onclick=async()=>{try{await navigator.clipboard.writeText($('roomcode').textContent);status('Lobby code copied.')}catch{status('Select and copy the displayed lobby code manually.')}};
function renderClients(){const box=$('connections');box.replaceChildren();for(const e of clients.values()){const row=document.createElement('div');row.className='entry';const title=document.createElement('b');title.textContent=(e.name||'Connecting player')+(e.approved?' — connected':' — awaiting approval');row.append(title);const character=state.chars.find(c=>String(c.id)===e.cid);if(character){const info=document.createElement('button');info.textContent='Info · '+character.name;info.onclick=()=>showCharacterInfo(state.chars.find(c=>String(c.id)===e.cid));row.append(' ',info)}if(!e.approved && e.name){const b=document.createElement('button');b.textContent='Approve player';b.onclick=()=>{e.approved=true;send(e.conn,publicView(e));renderClients()};row.append(' ',b)}if(e.request){const b=document.createElement('button');b.textContent='Approve character: '+e.request.name;b.onclick=()=>approveCharacter(e);row.append(' ',b);const no=document.createElement('button');no.textContent='Reject character';no.onclick=()=>{e.request=null;send(e.conn,{type:'notice',text:'Character request declined.'});renderClients()};row.append(' ',no)}const kick=document.createElement('button');kick.textContent='Disconnect';kick.onclick=()=>e.conn.close();row.append(' ',kick);box.append(row)}}
function acceptConnection(conn) {
  if (clients.size >= 4) {
    conn.on('open', () => {
      send(conn, { type: 'notice', text: 'Lobby full.' });
      setTimeout(() => conn.close(), 300);
    });
    return;
  }
  const entry = { conn, name: '', approved: false, cid: null, request: null };
  clients.set(conn, entry);
  const timer = setTimeout(() => {
    if (!entry.name) remove();
  }, connectionTimeout);
  function remove() {
    clearTimeout(timer);
    if (clients.delete(conn)) {
      conn.close();
      renderClients();
    }
  }
  conn.on('data', message => {
    if (!clients.has(conn)) return;
    try {
      hostMessage(entry, message);
      if (entry.name) clearTimeout(timer);
    } catch (error) {
      send(conn, { type: 'notice', text: 'Update rejected: ' + error.message });
    }
  });
  conn.on('close', remove);
  conn.on('error', remove);
  renderClients();
}
const playerEditableFields = ['inventory', 'features', 'slots', 'othertraits', 'backstory'];
function cleanCharacter(v){if(!v||typeof v!=='object'||typeof v.name!=='string'||!v.name.trim()||!Array.isArray(v.vals)||v.vals.length!==6||!v.vals.every(n=>Number.isInteger(n)&&n>=1&&n<=30)||!Number.isInteger(v.level)||v.level<1||v.level>20)throw Error('Invalid character');const c={id:0,name:v.name.slice(0,100),level:v.level,vals:v.vals.slice(),combatActions:cleanCombatActions(v.combatActions)};for(const k of Object.keys(textFields)){if(k==='name')continue;const val=v[k];if(typeof val==='string'||typeof val==='number')c[k]=String(val).slice(0,k==='backstory'?backstoryLimit:12000)}for(const k of numberFields){if(k==='level')continue;if(c[k]!==undefined&&c[k]!==''){const n=Number(c[k]);if(!Number.isInteger(n)||n<0||n>1000000)throw Error('Invalid '+k);c[k]=n}}if(c.max!==undefined&&c.max!==''&&(+c.max<1||+c.hp>+c.max))throw Error('Invalid HP');if(c.ac!==undefined&&c.ac!==''&&+c.ac<1)throw Error('Invalid AC');for(const k of ['skills','saves'])c[k]=Array.isArray(v[k])?[...new Set(v[k].filter(n=>Number.isInteger(n)&&n>=0&&n<(k==='skills'?18:6)))]:[];c.attacks=Array.from({length:3},(_,i)=>Array.from({length:4},(_,j)=>String(v.attacks?.[i]?.[j]??'').slice(0,1000)));c.spells=normalizeSpellRows(v.spells);for(const k of ['base','incs'])if(Array.isArray(v[k])&&v[k].length===6&&v[k].every(Number.isInteger))c[k]=v[k].slice();return c}
function approveCharacter(e){const incoming=e.request;if(!incoming)return;const existing=state.chars.find(c=>String(c.id)===String(e.requestId));if(existing&&[...clients.values()].some(x=>x!==e&&x.cid===String(existing.id))){alert('That character is already claimed.');return}if(existing){if(!confirm('Claim existing DM character '+existing.name+'? The DM copy takes precedence.'))return;e.cid=String(existing.id)}else{incoming.id=Date.now()+Math.random();state.chars.push(incoming);e.cid=String(incoming.id)}e.request=null;save();refresh();renderClients()}
function hostMessage(e,m){if(!m||typeof m!=='object')return;if(m.type==='hello'){if(m.campaign !== campaignId){send(e.conn,{type:'notice',text:'Select the DM’s campaign and rejoin.'});setTimeout(()=>e.conn.close(),300);return}e.name=String(m.name||'Player').trim().slice(0,60)||'Player';renderClients();return}if(!e.approved)return;if(m.type==='claim'){e.request=cleanCharacter(m.character);e.requestId=String(m.character.id);renderClients();send(e.conn,{type:'notice',text:'Waiting for DM character approval.'});return}if(m.type==='roll'){const n=Number(m.n),d=Number(m.d),b=Number(m.b),mode=m.mode;if(!Number.isInteger(n)||n<1||n>100||!dice.includes(d)||!Number.isInteger(b)||Math.abs(b)>1000||!['normal','adv','dis'].includes(mode))throw Error('Invalid dice');const r=roll(n,d,b,mode);const label=typeof m.label==='string'?m.label.slice(0,160):'';if(label)r.desc=label+': '+r.desc;sharedRoll(e.name,r.desc);send(e.conn,{type:'result',total:r.total,desc:r.desc,label});return}if(m.type==='update'){const c=state.chars.find(c=>String(c.id)===e.cid);if(!c)throw Error('No approved character');if(m.rev!==rev){send(e.conn,publicView(e));throw Error('State changed; review latest sheet and retry.')}for(const k of playerEditableFields)if(typeof m.fields?.[k]==='string')c[k]=m.fields[k].slice(0,k==='backstory'?backstoryLimit:12000);if(Array.isArray(m.spells))c.spells=normalizeSpellRows(m.spells);record('Character',c.name+' updated sheet details');refresh();return}}
function sharedRoll(name,desc){(state.sharedRolls??=[]).unshift(name+': '+desc);state.sharedRolls=state.sharedRolls.slice(0,100);log(name+': '+desc)}
$('submitown').onclick=()=>{const c=state.chars.find(c=>String(c.id)===$('ownchoice').value);if(!c||!upstream?.open){alert('Create or import a character first, and connect to the DM.');return}send(upstream,{type:'claim',character:c})};
function cacheOwn(c){const old=state.chars.findIndex(x=>String(x.id)===String(c.id));if(old<0)state.chars.push(copy(c));else state.chars[old]=copy(c);originalSave();renderChars();choices();$('ownchoice').value=String(c.id)}
function playerMessage(m){if(!m||typeof m!=='object')return;if(m.type==='snapshot'){const moved=!live||live.partyLocation!==m.partyLocation;live=m;pending=false;if(moved)renderCampaignMap(true);if(m.own){cacheOwn(m.own)}else{renderRollCharacters()}status('Connected to DM.');renderLive()}else if(m.type==='notice'){pending=false;$('syncstatus').textContent=m.text;if(!live)status(m.text)}else if(m.type==='result'){$('result').textContent=m.total;$('detail').textContent=m.desc;if(m.label)$('combat-action-result').textContent=m.desc;state.log.unshift(m.desc);state.log=state.log.slice(0,100);originalSave();renderLog()}}
function renderLive(){const c=live?.own;$('syncstatus').textContent=live?`Session: ${live.session||'Unlabeled'} • ${c?'Character approved':'Choose a character and request approval'}`:'Not connected';$('livecombat').innerHTML=live?`<p>Round ${live.round||'—'}</p>`+live.fighters.map(f=>`<div class="entry ${f.id===live.active?'turn':''}">${esc(f.name)} · Initiative ${esc(f.init)} ${f.type==='Player'?` · ${esc(f.hp)}/${esc(f.max)} HP`:f.defeated?' · Defeated':''}</div>`).join(''):'';$('livelog').innerHTML=(live?.rolls||[]).map(r=>`<div class="entry">${esc(r)}</div>`).join('');const el=$('liveown');if(!c){el.innerHTML='';return} // Preserve in-progress typed edits across unrelated snapshots.
const dirty=el.querySelector('[data-live-dirty="yes"]');if(dirty){el.querySelector('#livehp').textContent=`${c.name} · ${c.hp??'—'}/${c.max??'—'} HP · AC ${c.ac??'—'} · ${c.gp??0} GP`;el.querySelector('#livewarn').textContent='New host update received. Reload fields before submitting if needed.';return}
el.innerHTML=`<div class="panel"><h3 id="livehp">${esc(c.name)} · ${esc(c.hp??'—')}/${esc(c.max??'—')} HP · AC ${esc(c.ac??'—')} · ${esc(c.gp??0)} GP</h3><p class="muted">DM controls HP, gold and combat. Submit resource, spell, and backstory changes below.</p>${playerEditableFields.map(k=>k==='backstory'?backstoryField(c.backstory,'data-live="backstory"'):`<label>${esc(textFields[k])}<textarea data-live="${k}" rows="2">${esc(c[k]??'')}</textarea></label>`).join('')}<div data-live-spell-editor>${spellEditorMarkup}</div><p id="livewarn"></p><button id="liveupdate">Submit changes</button> <button id="livereload">Reload latest</button> <button id="liveexport">Export approved character</button> <button id="livedoc">Word sheet</button></div>`;const baseRev=live.rev;const spellEditor=el.querySelector('[data-live-spell-editor]');mountSpellEditor(spellEditor,c.spells,()=>spellEditor.dataset.liveDirty='yes');el.querySelectorAll('[data-live]').forEach(x=>x.oninput=()=>x.dataset.liveDirty='yes');$('liveupdate').onclick=()=>{if(!upstream?.open||pending)return;const fields=Object.fromEntries([...el.querySelectorAll('[data-live]')].map(x=>[x.dataset.live,x.value]));pending=true;el.querySelectorAll('[data-live]').forEach(x=>delete x.dataset.liveDirty);delete spellEditor.dataset.liveDirty;send(upstream,{type:'update',rev:baseRev,fields,spells:readSpellEditor(spellEditor)})};$('livereload').onclick=()=>{el.innerHTML='';renderLive()};$('liveexport').onclick=()=>exportPlayer(c);$('livedoc').onclick=()=>exportSheet(copy(c))}
const oldShow=showRoll;showRoll=function(n,d,b,m,label){if(role==='player'){if(!upstream?.open||!live){alert('Wait for DM approval and connection.');return}send(upstream,{type:'roll',n,d,b,mode:m,label});return}if(role==='host'){const r=roll(n,d,b,m);if(label){r.desc=label+': '+r.desc;$('combat-action-result').textContent=r.desc}$('result').textContent=r.total;$('detail').textContent=r.desc;sharedRoll('DM',r.desc);return}oldShow(n,d,b,m,label)};
// Export role-specific, user-named files. Keep private DM data out of player exports.
function filename(base){return ($('filename').value.trim()||base).replace(/\.json$/i,'').replace(/[^a-z0-9_. -]/gi,'_')+'.json'}
function exportPlayer(c){download(JSON.stringify({version:3,kind:'player',campaign:campaignId,session:$('savelabel').value,character:c},null,2),filename(`${campaigns[campaignId].title}_${c.name}_${$('savelabel').value||'Session'}`),'application/json')}
$('export').onclick=()=>{if(role==='player'){if(live?.own)exportPlayer(live.own);else alert('No approved character yet.');return}if(role==='offline'){const c=state.chars.find(c=>String(c.id)===$('ownchoice').value)||state.chars[0];if(c&&confirm('Export a single player character instead of a workshop backup?')){exportPlayer(c);return}}download(JSON.stringify({version:3,kind:role==='host'?'dm':'workshop',campaign:campaignId,session:$('savelabel').value,state},null,2),filename(`${campaigns[campaignId].title}_${role==='host'?'DM':'Workshop'}_${$('savelabel').value||'Session'}`),'application/json')};
$('import').onchange = async event => {
  const input = event.target;
  const file = input.files[0];
  if (!file) return;
  const target = storageKey;
  const importingRole = role;
  try {
    if (importingRole === 'player') throw new Error('Leave the lobby before importing.');
    const backup = JSON.parse(await file.text());
    if (storageKey !== target || role !== importingRole) {
      throw new Error('Your lobby changed while reading the file. Select the file again.');
    }
    if (!backup || (backup.campaign && backup.campaign !== campaignId)) {
      throw new Error('Choose a backup for the selected campaign.');
    }
    if (backup.version != null && backup.version !== 3) {
      throw new Error('This toolkit does not support that backup version.');
    }
    if (backup.kind === 'player') {
      const character = cleanCharacter(backup.character);
      const id = Number(backup.character.id);
      character.id = Number.isFinite(id) && id > 0 ? id : Date.now() + Math.random();
      const existing = state.chars.findIndex(c => c.id === character.id);
      if (existing < 0) state.chars.push(character);
      else if (confirm('Replace the existing character?')) state.chars[existing] = character;
      else return;
    } else {
      if (backup.kind === 'dm' && role !== 'host') {
        throw new Error('Host a DM lobby before importing a DM backup.');
      }
      if (backup.kind === 'workshop' && role !== 'offline') {
        throw new Error('Leave the lobby before importing a workshop backup.');
      }
      const restored = validateSavedState(backup.state ?? backup);
      if (!confirm('Replace current data? Export a backup first if needed.')) return;
      state = restored;
      if (typeof backup.session === 'string') $('savelabel').value = backup.session;
    }
    save();
    refresh();
  } catch (error) {
    alert(error instanceof SyntaxError ? 'This file is not valid JSON.' : error.message);
  } finally {
    input.value = '';
  }
};
const prevRender=renderChars;renderChars=function(){prevRender();choices();renderRollCharacters()};
// Character edits outside the lobby are draft-only; live edits use the approved fields above.
$('wipe').onclick=()=>{if(role!=='offline'){alert('Leave the lobby before resetting.');return}if(confirm('Reset local workshop?')){state=initial();save();refresh()}};
roleUI();
