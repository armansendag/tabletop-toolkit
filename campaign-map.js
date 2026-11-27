'use strict';

const campaignMaps = {
  brambleton: {
    title: 'Brambleton',
    locations: {
      'golden-stag': ['Golden Stag Tavern and Inn', 33, 48],
      square: ['Town Square and Notice Board', 51, 49],
      hall: ['Town Hall', 69, 38],
      bakery: ['Martha’s Bakery', 36, 33],
      curiosity: ['Gregory’s Curiosity Shop', 22, 65],
      market: ['Market Row', 49, 68],
      smith: ['Blacksmith', 65, 61],
      stable: ['Stable', 30, 82],
      shrine: ['Shrine', 55, 22],
      forest: ['North Forest Road', 43, 10],
      farms: ['Farms', 15, 30],
      mill: ['Mill', 82, 70],
      bridge: ['Stone Bridge', 81, 88]
    }
  },
  vareth: {
    title: 'Vareth',
    locations: {
      grumbald: ['Kingdom of Grumbald', 35, 43],
      goldhaven: ['Goldhaven', 28, 54],
      brambleton: ['Brambleton', 46, 53],
      oakhollow: ['Oakhollow', 49, 34],
      millford: ['Millford', 32, 70],
      wilds: ['Whispering Wilds', 68, 38],
      elderroot: ['Elderroot', 71, 25],
      mosswick: ['Mosswick', 58, 46],
      dominion: ['Northern Dominion', 32, 15],
      frostspire: ['Frostspire', 49, 13],
      ironhold: ['Ironhold', 24, 28],
      ashen: ['Ashen Expanse', 53, 78],
      dustmere: ['Dustmere', 48, 89],
      reach: ['Shattered Reach', 85, 62],
      ocean: ['Outer Expanse', 82, 83]
    }
  }
};
const startingLocation = 'golden-stag';

function campaignLocation(id) {
  for (const [map, region] of Object.entries(campaignMaps)) {
    if (Object.hasOwn(region.locations, id)) return { map, id, label: region.locations[id][0] };
  }
  return null;
}

function sharedPartyLocation() {
  return campaignLocation(state.partyLocation)?.id ?? startingLocation;
}

function renderCampaignMap(followParty = false) {
  const party = campaignLocation(role === 'player' ? live?.partyLocation : sharedPartyLocation());
  const mapChoice = $('map-view');
  if (followParty && party) {
    mapChoice.value = party.map;
    $('map-destination').value = party.id;
  }
  const mapId = mapChoice.value || 'brambleton';
  const region = campaignMaps[mapId];

  $('map-controls').hidden = role !== 'host';
  $('party-location').textContent = party
    ? 'Party location — ' + party.label
    : 'The party location appears once the DM approves your connection.';
  $('map-heading').textContent = region.title;
  $('map-art').dataset.region = mapId;
  drawMapTerrain($('map-terrain').getContext('2d'), mapId);
  $('map-points').replaceChildren();
  $('map-landmarks').replaceChildren();
  for (const [id, [label, x, y]] of Object.entries(region.locations)) {
    const active = id === party?.id || (id === 'brambleton' && party?.map === 'brambleton');
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'map-pin' + (active ? ' map-pin-party' : '');
    pin.style.left = x + '%';
    pin.style.top = y + '%';
    const pinLabel = document.createElement('span');
    pinLabel.textContent = label;
    pin.append(pinLabel);
    pin.setAttribute('aria-label', label + (active ? ', party location' : ''));
    pin.onclick = () => {
      $('map-detail').textContent = label;
      if (role === 'host') $('map-destination').value = id;
    };
    $('map-points').append(pin);
    const entry = document.createElement('li');
    entry.textContent = label + (active ? ' • Party location' : '');
    $('map-landmarks').append(entry);
  }
}

function drawMapTerrain(context, region) {
  if (!context) return;
  const width = 800, height = 560;
  context.clearRect(0, 0, width, height);
  const shape = (points, color, thickness = 0) => {
    context.beginPath();
    points.forEach(([x, y], i) => {
      if (i) context.lineTo(x * 8, y * 5.6);
      else context.moveTo(x * 8, y * 5.6);
    });
    if (thickness) {
      context.strokeStyle = color;
      context.lineWidth = thickness;
      context.lineJoin = 'round';
      context.stroke();
    } else {
      context.closePath();
      context.fillStyle = color;
      context.fill();
    }
  };
  context.fillStyle = region === 'vareth' ? '#173f4b' : '#8b9b69';
  context.fillRect(0, 0, width, height);
  if (region === 'vareth') {
    shape([[11,23],[18,13],[31,7],[46,8],[55,17],[69,16],[79,31],[76,46],[66,51],[69,68],[61,90],[47,94],[35,83],[22,77],[18,66],[20,50],[11,40]], '#849968');
    shape([[11,23],[18,13],[31,7],[46,8],[55,17],[54,26],[42,31],[27,32],[18,37],[11,40]], '#b3c5bd');
    shape([[48,29],[55,17],[69,16],[79,31],[76,46],[66,51],[60,53],[54,43]], '#426955');
    shape([[34,71],[46,65],[58,67],[69,68],[61,90],[47,94],[35,83]], '#bd945a');
    shape([[79,56],[86,52],[92,58],[90,66],[82,70],[77,63]], '#857392');
    shape([[93,70],[97,73],[96,81],[90,79]], '#857392');
    shape([[78,46],[83,44],[86,48],[83,51]], '#857392');
  } else {
    shape([[0,0],[100,0],[100,16],[78,22],[63,16],[47,21],[30,16],[16,22],[0,16]], '#426955');
    shape([[1,22],[24,22],[27,37],[2,50]], '#b3a16d');
    shape([[7,74],[24,70],[40,88],[31,98],[0,95]], '#a79e6a');
    shape([[26,39],[42,29],[65,30],[78,43],[77,66],[62,78],[40,81],[23,66]], '#a49778');
    shape([[101,11],[91,28],[90,47],[96,59],[90,73],[80,83],[74,93],[63,103]], '#4c8490', 33);
    shape([[43,0],[43,12],[52,29],[50,48],[48,67],[35,80],[22,100]], '#dac397', 11);
    shape([[0,55],[32,48],[50,48],[68,44],[78,56],[78,74],[81,88],[94,100]], '#dac397', 11);
    shape([[22,65],[48,67],[68,62],[78,73]], '#dac397', 7);
    shape([[75,86],[86,91]], '#e9d4a4', 9);
  }
}

$('map-destination').replaceChildren(...Object.values(campaignMaps).map(region => {
  const group = document.createElement('optgroup');
  group.label = region.title;
  for (const [id, [label]] of Object.entries(region.locations)) {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = label;
    group.append(option);
  }
  return group;
}));
$('map-view').onchange = () => {
  $('map-detail').textContent = '';
  renderCampaignMap();
};
$('move-party').onclick = () => {
  const destination = campaignLocation($('map-destination').value);
  if (role !== 'host' || !destination) return;
  state.partyLocation = destination.id;
  save();
  renderCampaignMap(true);
};
