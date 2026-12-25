'use strict';
// TIDELINE world data: a flooded archipelago town. Coordinates are world
// units; the camera shows a 1280x720 window of a 2600x1700 world.
const WORLD = { w: 2600, h: 1700 };

// Five districts, each a cluster of rooftops around a landmark.
const DISTRICTS = [
  { id:'harbor',   name:'Harbor',         x:420,  y:1180, hue:'#e8a04c' },
  { id:'market',   name:'Market Roofs',   x:1150, y:900,  hue:'#d96a5a' },
  { id:'chapel',   name:'Chapel Hill',    x:760,  y:420,  hue:'#c9b458' },
  { id:'mangrove', name:'Mangrove',       x:1850, y:1250, hue:'#5aa469' },
  { id:'lighthouse',name:'Lighthouse Rock',x:2150,y:430,  hue:'#e5d9a0' },
];

const LANDMARKS = [
  { id:'dock',      name:'Harbor Dock',    x:420,  y:1240, kind:'dock' },
  { id:'market',    name:'Rooftop Market', x:1150, y:900,  kind:'market' },
  { id:'chapel',    name:'Chapel Bell',    x:760,  y:400,  kind:'chapel' },
  { id:'mangrove',  name:'Mangrove Steps', x:1850, y:1250, kind:'mangrove' },
  { id:'lighthouse',name:'The Lighthouse', x:2150, y:400,  kind:'lighthouse' },
  { id:'bakery',    name:'Bakery Roof',    x:980,  y:640,  kind:'bakery' },
  { id:'school',    name:'School Roof',    x:1500, y:560,  kind:'school' },
  { id:'clinic',    name:'Clinic Raft',    x:1620, y:1010, kind:'clinic' },
];

// Six delivery / rescue tasks chaining the landmarks together.
const TASKS = [
  { from:'dock',    to:'market',    item:'crate of oranges',  verb:'Deliver', reward:40,
    text:'Oranges for the Rooftop Market — before the awnings soak!' },
  { from:'market',  to:'bakery',    item:'sack of flour',     verb:'Deliver', reward:45,
    text:'Flour to the Bakery Roof. The ovens are already lit.' },
  { from:'bakery',  to:'school',    item:'warm bread rolls',  verb:'Deliver', reward:50,
    text:'Warm rolls for the children waiting on the School Roof.' },
  { from:'school',  to:'clinic',    item:'medicine parcel',   verb:'Deliver', reward:65,
    text:'Medicine to the Clinic Raft — the current runs fast there.' },
  { from:'clinic',  to:'chapel',    item:'rescue rope coil',  verb:'Carry',   reward:70,
    text:'Rope coil up to Chapel Hill. The bell-ringer is stranded.' },
  { from:'chapel',  to:'lighthouse',item:'lamp oil canister', verb:'Deliver', reward:100,
    text:'Lamp oil to the Lighthouse before the storm takes the light.' },
];

// Deterministic pseudo-random so every load builds the same town.
function mulberry(seed){
  let a = seed >>> 0;
  return function(){
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Houses: rooftops poking out of the water. `h` is roof height above the
// street; when the tide level passes a house's street depth its lane floods.
function buildTown(){
  const rnd = mulberry(20261224);
  const houses = [];
  const roofColors = ['#b5523c','#c96f4a','#a84a3a','#c25e46','#9c5a44','#b96a4e',
    '#3f7a7a','#5a6a8a','#7a4a6a','#8a5a3a','#4a7a5a','#c94a3a'];
  const wallColors = ['#e8d5b0','#dfc69a','#f0e0bc','#e2cfae','#d9be92',
    '#e8c8b0','#cfe0cc','#e8d0d8','#d8e2e8','#f2d8a0'];
  for (const d of DISTRICTS){
    const n = d.id === 'lighthouse' ? 7 : 26;
    for (let i = 0; i < n; i++){
      const ang = rnd() * Math.PI * 2;
      const rad = 60 + Math.pow(rnd(), 0.7) * 330;
      const x = d.x + Math.cos(ang) * rad * 1.25;
      const y = d.y + Math.sin(ang) * rad * 0.72;
      if (x < 90 || y < 90 || x > WORLD.w - 90 || y > WORLD.h - 90) continue;
      houses.push({
        x, y,
        w: 64 + rnd() * 70,
        d: 46 + rnd() * 40,
        h: 34 + rnd() * 46,
        roof: roofColors[(rnd() * roofColors.length) | 0],
        wall: wallColors[(rnd() * wallColors.length) | 0],
        chimney: rnd() < 0.45,
        awning: rnd() < 0.4,
        lit: rnd() < 0.75,
        sway: rnd() * Math.PI * 2,
        variant: rnd(),
        district: d.id,
      });
    }
  }
  // Buoy route: a curving chain of glowing buoys from dock to lighthouse,
  // threading every landmark so the route reads across the whole map.
  const buoys = [];
  const routePts = LANDMARKS.map(l => [l.x, l.y]);
  const order = [0,1,5,6,7,3,2,4];
  for (let s = 0; s < order.length - 1; s++){
    const [ax, ay] = routePts[order[s]];
    const [bx, by] = routePts[order[s+1]];
    const steps = Math.max(3, Math.round(Math.hypot(bx-ax, by-ay) / 150));
    for (let i = 0; i < steps; i++){
      const t = i / steps;
      const bend = Math.sin(t * Math.PI) * 70;
      const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
      buoys.push({
        x: ax + dx * t + (-dy / len) * bend,
        y: ay + dy * t + (dx / len) * bend,
        phase: rnd() * Math.PI * 2,
      });
    }
  }
  // Trees and mangrove roots along the shallow edges.
  const trees = [];
  for (let i = 0; i < 90; i++){
    const d = DISTRICTS[(rnd() * DISTRICTS.length) | 0];
    const ang = rnd() * Math.PI * 2, rad = 240 + rnd() * 260;
    trees.push({
      x: d.x + Math.cos(ang) * rad * 1.3,
      y: d.y + Math.sin(ang) * rad * 0.75,
      s: 0.7 + rnd() * 0.9, sway: rnd() * Math.PI * 2,
      mangrove: d.id === 'mangrove',
    });
  }
  // Townsfolk waiting on rooftops and docks.
  const folk = [];
  const folkColors = ['#d96a5a','#5a8ac9','#e8c04c','#7ab56a','#c97ab5','#e8e0d0'];
  for (let i = 0; i < 34; i++){
    const h = houses[(rnd() * houses.length) | 0];
    folk.push({
      x: h.x + (rnd() - 0.5) * h.w * 0.5,
      y: h.y - h.h - 6,
      color: folkColors[(rnd() * folkColors.length) | 0],
      phase: rnd() * Math.PI * 2,
      wave: rnd() < 0.4,
    });
  }
  return { houses, buoys, trees, folk };
}

const TOWN = buildTown();
