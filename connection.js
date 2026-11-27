'use strict';

const connectionTimeout = 20000;
let openingTimer;
let campaignId = '';

function selectCampaign() {
  campaignId = $('campaign').value;
  const campaign = campaigns[campaignId];
  try { localStorage.setItem('tabletop-campaign', campaignId); } catch {}
  if (campaign && storageKey !== campaign.workshop) changeState(campaign.workshop);
  $('nav').hidden = !campaign;
  document.querySelectorAll('main > section:not(.always)').forEach(section => {
    section.hidden = true;
  });
  if (campaign) document.querySelector('[data-tab=dice]').click();
  roleUI();
  status(campaign ? 'Workshop open. Host or join a lobby when your group is ready.' :
    'Choose a campaign to get started.');
}

function endConnection(message) {
  clearTimeout(openingTimer);
  closeLobby();
  status(message);
}

function startConnection(nextRole, id) {
  if (role !== 'offline' || !campaignId) return;
  if (typeof Peer === 'undefined') {
    status('PeerJS could not load. Check your internet connection and reload.');
    return;
  }

  try {
    const activePeer = nextRole === 'host' ? new Peer(id) : new Peer();
    peer = activePeer;
    role = nextRole;
    if (role === 'host') changeState(campaigns[campaignId].dm);
    roleUI();
    status(role === 'host' ? 'Starting lobby…' : 'Connecting to the DM…');
    openingTimer = setTimeout(() => {
      if (peer === activePeer) endConnection('Connection timed out. Check the lobby code and network, then retry.');
    }, connectionTimeout);

    activePeer.on('open', peerId => {
      if (peer !== activePeer) return;
      if (nextRole === 'host') {
        clearTimeout(openingTimer);
        $('roomcode').textContent = peerId;
        $('copycode').disabled = false;
        status('Lobby open. Share the code privately with your players.');
      } else if (!upstream) {
        connectPlayer(activePeer, id);
      }
    });
    activePeer.on('connection', conn => {
      if (peer === activePeer && nextRole === 'host') acceptConnection(conn);
      else conn.close();
    });
    activePeer.on('disconnected', () => {
      if (peer !== activePeer || activePeer.destroyed) return;
      status('Reconnecting to the signaling service…');
      activePeer.reconnect();
    });
    activePeer.on('error', error => {
      if (peer !== activePeer) return;
      if (error.type === 'peer-unavailable' && nextRole === 'player' && !upstream?.open) {
        endConnection('Lobby not found. Confirm the code with your DM and retry.');
      } else if (activePeer.destroyed || !activePeer.open && !upstream?.open) {
        endConnection('Could not connect (' + error.type + '). Check your network and retry.');
      } else {
        status('Network issue (' + error.type + '). Existing connections may continue.');
      }
    });
  } catch (error) {
    endConnection(error.message);
  }
}

function connectPlayer(activePeer, code) {
  const conn = activePeer.connect(code, { reliable: true });
  if (!conn) {
    endConnection('Could not start the player connection. Retry joining.');
    return;
  }
  upstream = conn;
  const isCurrent = () => peer === activePeer && upstream === conn;
  conn.on('open', () => {
    if (!isCurrent()) return;
    clearTimeout(openingTimer);
    status('Connected. Waiting for DM approval.');
    send(conn, { type: 'hello', name: $('nickname').value.trim(), campaign: campaignId });
  });
  conn.on('data', message => {
    if (isCurrent()) playerMessage(message);
  });
  conn.on('close', () => {
    if (isCurrent()) endConnection('Lobby disconnected. Rejoin with your DM’s code.');
  });
  conn.on('error', () => {
    if (isCurrent()) endConnection('Player connection failed. Retry joining.');
  });
}

$('host').onclick = () => {
  if (!globalThis.crypto?.randomUUID) {
    status('Hosting requires HTTPS or localhost.');
    return;
  }
  startConnection('host', 'tt-' + crypto.randomUUID());
};
$('join-form').onsubmit = event => {
  event.preventDefault();
  const code = $('joincode').value.trim().toLowerCase();
  if (!/^tt-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(code)) {
    status('Paste the full lobby code from your DM.');
    $('joincode').focus();
    return;
  }
  if (!$('nickname').value.trim()) {
    status('Enter a display name.');
    $('nickname').focus();
    return;
  }
  startConnection('player', code);
};
$('leave').onclick = () => endConnection('Lobby closed. Your local workshop is open.');
$('campaign').onchange = selectCampaign;
try {
  const savedCampaign = localStorage.getItem('tabletop-campaign');
  if (Object.hasOwn(campaigns, savedCampaign)) $('campaign').value = savedCampaign;
} catch {}
selectCampaign();
