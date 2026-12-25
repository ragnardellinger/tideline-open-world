'use strict';
// TIDELINE — row the rooftops before high tide.
// Open-world delivery across a flooded archipelago: walk docks and roofs,
// row the lantern boat between landmarks, beat the tide clock on 6 tasks.

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = 1280, H = 720;

const params = new URLSearchParams(location.search);
const SCENE = params.get('scene') || 'play'; // cover | market | map | night | play

const state = {
  t: 0,
  px: 420, py: 1240,          // player world position
  vx: 0, vy: 0,
  facing: 1,
  inBoat: true,
  taskIdx: 0,
  carrying: false,
  score: 0,
  tide: 0.35,                 // 0 low .. 1 high tide
  tideDir: 1,
  dayT: 0.08,                 // 0 sunset .. 1 night
  storm: 0,
  message: '',
  messageT: 0,
  floaters: [],
  particles: [],
  done: false,
  started: SCENE !== 'cover',
};

const keys = {};
addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(e.key.toLowerCase())) e.preventDefault();
  if (!state.started) state.started = true;
  if (e.key.toLowerCase() === 'e') interact();
  if (e.key.toLowerCase() === 'm') state.showMap = !state.showMap;
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('pointerdown', () => { state.started = true; });

function landmark(id){ return LANDMARKS.find(l => l.id === id); }
function currentTask(){ return TASKS[state.taskIdx] || null; }
function targetLandmark(){
  const task = currentTask();
  if (!task) return null;
  return landmark(state.carrying ? task.to : task.from);
}

function say(text){
  state.message = text;
  state.messageT = 4.5;
}
function floater(x, y, text, color){
  state.floaters.push({ x, y, text, color: color || '#ffe2a0', life: 1.6, vy: -46 });
}
function splash(x, y, n, color){
  for (let i = 0; i < n; i++){
    state.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 190,
      vy: -Math.random() * 170 - 30,
      life: 0.55 + Math.random() * 0.4,
      color: color || 'rgba(255,255,255,0.9)',
      r: 1.8 + Math.random() * 2.6,
    });
  }
}

function interact(){
  const task = currentTask();
  if (!task || state.done) return;
  const target = targetLandmark();
  const dist = Math.hypot(state.px - target.x, state.py - target.y);
  if (dist > 130){
    say(`${task.verb} the ${task.item} — head for ${target.name}.`);
    return;
  }
  if (!state.carrying){
    state.carrying = true;
    say(task.text);
    floater(state.px, state.py - 130, task.item + ' aboard!', '#ffe2a0');
    splash(state.px, state.py + 16, 16);
  } else {
    state.carrying = false;
    const tideBonus = Math.round((1 - state.tide) * 30);
    const gained = task.reward + tideBonus;
    state.score += gained;
    floater(target.x, target.y - 170, `+${gained}  delivered!`, '#a8e8a0');
    splash(target.x, target.y + 10, 34, 'rgba(255,226,160,0.95)');
    state.taskIdx++;
    if (state.taskIdx >= TASKS.length){
      state.done = true;
      say('The lamp is lit. The whole town glows — you beat the tide!');
    } else {
      const next = currentTask();
      say(`Next: ${next.verb.toLowerCase()} the ${next.item} from ${landmark(next.from).name}.`);
    }
  }
}

// Scene presets for screenshots and the opening frame.
function applyScene(){
  if (SCENE === 'cover'){
    state.px = 988; state.py = 1330; state.inBoat = true; state.facing = 1;
    state.carrying = true; state.tide = 0.86; state.dayT = 0.06; state.taskIdx = 0;
  } else if (SCENE === 'market'){
    state.px = 1150; state.py = 905; state.inBoat = false; state.facing = 1;
    state.carrying = true; state.tide = 0.45; state.dayT = 0.22; state.taskIdx = 1;
    state.score = 70;
  } else if (SCENE === 'map'){
    state.showMap = true; state.px = 1300; state.py = 860;
    state.carrying = true; state.tide = 0.5; state.dayT = 0.3; state.taskIdx = 3;
    state.score = 210;
  } else if (SCENE === 'night'){
    state.px = 1975; state.py = 665; state.inBoat = true; state.facing = 1;
    state.carrying = true; state.tide = 0.88; state.dayT = 0.92;
    state.taskIdx = 5; state.score = 340; state.storm = 1;
  }
}
applyScene();

let last = performance.now();
function frame(now){
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function update(dt){
  state.t += dt;
  const t = state.t;
  // Tide clock: full cycle ~3 minutes; streets flood as it rises.
  if (SCENE === 'play'){
    state.tide += state.tideDir * dt / 95;
    if (state.tide > 1){ state.tide = 1; state.tideDir = -1; say('High tide! Only rooftops and the boat now.'); }
    if (state.tide < 0.08){ state.tide = 0.08; state.tideDir = 1; say('Low tide — the lanes are walkable again.'); }
    state.dayT = clamp(0.08 + state.taskIdx * 0.13 + (state.tide > 0.8 ? 0.12 : 0), 0, 0.95);
    state.storm = state.taskIdx >= 5 ? clamp(state.storm + dt * 0.1, 0, 1) : 0;
  }
  // Movement: boat is fast on water, feet are slow but precise on roofs.
  let ax = 0, ay = 0;
  if (keys['a'] || keys['arrowleft']) ax -= 1;
  if (keys['d'] || keys['arrowright']) ax += 1;
  if (keys['w'] || keys['arrowup']) ay -= 1;
  if (keys['s'] || keys['arrowdown']) ay += 1;
  const moving = ax !== 0 || ay !== 0;
  if (moving && state.started){
    const len = Math.hypot(ax, ay);
    const speed = state.inBoat ? 235 : 165;
    // High tide current pushes the boat sideways near the lighthouse.
    const current = state.inBoat && state.tide > 0.7 ? Math.sin(t * 0.8) * 34 : 0;
    state.vx = lerp(state.vx, (ax / len) * speed, 0.12);
    state.vy = lerp(state.vy, (ay / len) * speed * 0.78 + current * 0.3, 0.12);
    if (ax !== 0) state.facing = ax > 0 ? 1 : -1;
    if (state.inBoat && Math.random() < 0.35){
      splash(state.px - state.facing * 60, state.py + 24, 2, 'rgba(255,255,255,0.7)');
    }
  } else {
    state.vx = lerp(state.vx, 0, 0.08);
    state.vy = lerp(state.vy, 0, 0.08);
  }
  state.px = clamp(state.px + state.vx * dt, 70, WORLD.w - 70);
  state.py = clamp(state.py + state.vy * dt, 300, WORLD.h - 60);
  state.moving = moving;
  // Board / leave the boat near docks and landmarks.
  if (keys['b']){
    keys['b'] = false;
    state.inBoat = !state.inBoat;
    say(state.inBoat ? 'Aboard the lantern boat.' : 'On foot — mind the wet tiles.');
    splash(state.px, state.py + 18, 12);
  }
  if (state.messageT > 0) state.messageT -= dt;
  for (const f of state.floaters){ f.y += f.vy * dt; f.life -= dt; }
  state.floaters = state.floaters.filter(f => f.life > 0);
  for (const p of state.particles){
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt; p.life -= dt;
  }
  state.particles = state.particles.filter(p => p.life > 0);
  // Rain during the storm leg.
  if (state.storm > 0.2 && Math.random() < 0.8){
    state.particles.push({
      x: state.px + (Math.random() - 0.5) * 1500,
      y: state.py - 420,
      vx: -190, vy: 640, life: 0.75,
      color: 'rgba(190,215,255,0.65)', r: 1.5, rain: true,
    });
  }
}

function camera(){
  return {
    x: clamp(state.px - W / 2, 0, WORLD.w - W),
    y: clamp(state.py - H * 0.58, 0, WORLD.h - H),
  };
}

function render(){
  const t = state.t;
  const pal = palette(state.dayT);
  const cam = camera();
  drawSky(ctx, W, H, pal, state.dayT, t, cam.x);
  drawFarTown(ctx, W, H, pal, state.dayT, t, cam.x);
  drawWater(ctx, W, H, pal, t, cam.x, cam.y, state.tide);

  // Depth scale: things lower in the world are nearer and bigger.
  const depthScale = wy => 0.62 + clamp((wy - cam.y) / H, 0, 1.15) * 0.55;
  const waterLineY = wy => {
    const s = depthScale(wy);
    return (wy - cam.y) + 26 * s - state.tide * 34 * s;
  };

  // Buoy route under everything else, dashed glow line joining them.
  const target = targetLandmark();
  ctx.save();
  ctx.strokeStyle = 'rgba(255,205,110,0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([2, 14]);
  ctx.lineDashOffset = -t * 40;
  ctx.beginPath();
  TOWN.buoys.forEach((b, i) => {
    const x = b.x - cam.x, y = b.y - cam.y;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.restore();

  // Sort the town by world y so nearer rooftops overlap farther ones.
  const drawables = [];
  for (const h of TOWN.houses) drawables.push({ y: h.y, kind: 'house', o: h });
  for (const tr of TOWN.trees) drawables.push({ y: tr.y, kind: 'tree', o: tr });
  for (const b of TOWN.buoys) drawables.push({ y: b.y, kind: 'buoy', o: b });
  for (const f of TOWN.folk) drawables.push({ y: f.y + 60, kind: 'folk', o: f });
  for (const l of LANDMARKS) drawables.push({ y: l.y + 8, kind: 'landmark', o: l });
  // Neighbours rowing their own errands — the town is inhabited.
  const npcs = [
    { x: 1290 + Math.sin(t * 0.11) * 150, y: 1335 + Math.cos(t * 0.09) * 36, facing: Math.cos(t * 0.11) >= 0 ? 1 : -1, coat: '#5a8ac9', s: 0.78 },
    { x: 640 + Math.cos(t * 0.08) * 190, y: 1015 + Math.sin(t * 0.10) * 30, facing: Math.sin(t * 0.08) >= 0 ? -1 : 1, coat: '#c97ab5', s: 0.55 },
  ];
  for (const n of npcs) drawables.push({ y: n.y + 2, kind: 'npc', o: n });
  drawables.push({ y: state.py + 4, kind: 'player', o: null });
  drawables.sort((a, b) => a.y - b.y);

  for (const d of drawables){
    const o = d.o;
    const wx = d.kind === 'player' ? state.px : o.x;
    const wy = d.kind === 'player' ? state.py : o.y;
    const x = wx - cam.x, y = wy - cam.y;
    if (x < -260 || x > W + 260 || y < -420 || y > H + 200) continue;
    const s = depthScale(wy);
    if (d.kind === 'house'){
      drawHouse(ctx, o, x, y, s, t, state.dayT, waterLineY(wy));
    } else if (d.kind === 'tree'){
      drawTree(ctx, o, x, y, s * o.s, t);
    } else if (d.kind === 'buoy'){
      const nearTarget = target && Math.hypot(o.x - target.x, o.y - target.y) < 340;
      drawBuoy(ctx, o, x, y, s, t, nearTarget);
    } else if (d.kind === 'folk'){
      drawFolk(ctx, o, x, y, s * 0.9, t);
    } else if (d.kind === 'landmark'){
      drawLandmark(o, x, y, s, t);
    } else if (d.kind === 'npc'){
      drawNpcBoat(ctx, x, y, s * o.s * 1.5, t, o.facing, o.coat);
    } else if (d.kind === 'player'){
      drawPlayer(x, y, s, t);
    }
  }

  // Tide surge rolling over the low streets, then the near foreground
  // plane cropping the frame edges. Both stay clear of the hero.
  drawSurge(ctx, W, H, t, state.tide, state.dayT);
  drawForeground(ctx, W, H, t, cam.x, state.dayT);
  // Vignette + faint moving grain for a printed-illustration feel.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.98);
  vg.addColorStop(0, 'rgba(10,10,26,0)');
  vg.addColorStop(1, 'rgba(10,10,26,0.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,244,220,0.05)';
  for (let i = 0; i < 130; i++){
    const gx = (i * 197.3 + Math.sin(t * 7 + i) * 3) % W;
    const gy = (i * 131.7 + Math.cos(t * 6 + i * 2) * 3) % H;
    ctx.fillRect(gx, gy, 1.6, 1.6);
  }

  // Particles (splashes, rain, delivery sparkles).
  for (const p of state.particles){
    const x = p.x - cam.x, y = p.y - cam.y;
    ctx.fillStyle = p.color;
    ctx.globalAlpha = clamp(p.life * 1.6, 0, 1);
    if (p.rain){
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 7, y + 22); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(x, y, p.r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Floating score text.
  ctx.textAlign = 'center';
  for (const f of state.floaters){
    const x = f.x - cam.x, y = f.y - cam.y;
    const scale = 1 + (1.6 - f.life) * 0.25;
    ctx.font = `bold ${Math.round(30 * scale)}px Georgia, serif`;
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.fillStyle = 'rgba(30,20,10,0.75)';
    ctx.fillText(f.text, x + 2, y + 2);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x, y);
  }
  ctx.globalAlpha = 1;

  drawHUD(t);
  if (state.showMap) drawMap(t);
  if (!state.started && SCENE === 'cover') drawCoverTitle(t);
  if (state.done) drawWin(t);
}

function drawPlayer(x, y, s, t){
  const big = SCENE === 'cover' ? 1.95 : 1.12;
  if (state.inBoat){
    drawBoat(ctx, x, y, s * big, t, state.facing);
    drawCourier(ctx, x - 6 * s * big * state.facing, y - 8 * s * big, s * big * 1.06, t, {
      facing: state.facing, rowing: state.moving || SCENE !== 'play' ? 1 : 0.35,
      carrying: state.carrying, alarm: state.tide > 0.72 ? 1 : 0,
    });
  } else {
    // Rooftop planks underfoot.
    ctx.fillStyle = '#8a5f38';
    ctx.fillRect(x - 90 * s, y - 4, 180 * s, 9 * s);
    ctx.fillStyle = '#a8763e';
    for (let i = 0; i < 6; i++) ctx.fillRect(x - 90 * s + i * 31 * s, y - 4, 26 * s, 9 * s);
    drawCourier(ctx, x, y - 4, s * (SCENE === 'market' ? 1.55 : 1.25), t, {
      facing: state.facing, walking: state.moving || SCENE === 'market' ? 1 : 0,
      carrying: state.carrying,
    });
  }
}

function drawLandmark(l, x, y, s, t){
  const target = targetLandmark();
  const isTarget = target && target.id === l.id;
  if (l.kind === 'lighthouse'){
    drawLighthouse(ctx, x, y, s * 1.05, t, state.dayT, state.storm > 0.2);
  } else if (l.kind === 'chapel'){
    // Chapel tower with a swinging bell.
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(x - 34 * s, y - 190 * s, 68 * s, 190 * s);
    ctx.fillStyle = '#7a5a8a';
    ctx.beginPath();
    ctx.moveTo(x - 44 * s, y - 190 * s);
    ctx.lineTo(x, y - 268 * s);
    ctx.lineTo(x + 44 * s, y - 190 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a3a44';
    ctx.fillRect(x - 20 * s, y - 182 * s, 40 * s, 52 * s);
    const swing = Math.sin(t * 2.2) * 0.35;
    ctx.save();
    ctx.translate(x, y - 180 * s);
    ctx.rotate(swing);
    ctx.fillStyle = '#e8c04c';
    ctx.beginPath();
    ctx.moveTo(-13 * s, 34 * s);
    ctx.quadraticCurveTo(-13 * s, 6 * s, 0, 2 * s);
    ctx.quadraticCurveTo(13 * s, 6 * s, 13 * s, 34 * s);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(x - 11 * s, y - 108 * s, 22 * s, 34 * s);
  } else if (l.kind === 'market'){
    // Rooftop market: striped stalls and string lanterns.
    for (let i = -1; i <= 1; i++){
      const sx = x + i * 108 * s;
      ctx.fillStyle = '#8a5f38';
      ctx.fillRect(sx - 44 * s, y - 46 * s, 88 * s, 46 * s);
      const flap = Math.sin(t * 3 + i * 2) * 3 * s;
      for (let stripe = 0; stripe < 6; stripe++){
        ctx.fillStyle = stripe % 2 ? '#f2e6d0' : '#c94a3a';
        ctx.beginPath();
        ctx.moveTo(sx - 54 * s + stripe * 18 * s, y - 46 * s);
        ctx.lineTo(sx - 36 * s + stripe * 18 * s, y - 46 * s);
        ctx.lineTo(sx - 28 * s + stripe * 15 * s, y - 92 * s + flap);
        ctx.lineTo(sx - 44 * s + stripe * 15 * s, y - 92 * s + flap);
        ctx.closePath(); ctx.fill();
      }
      // Goods: oranges, bread, cloth.
      const goods = ['#f28c3c', '#e8c07a', '#5a8ac9'];
      for (let gI = 0; gI < 7; gI++){
        ctx.fillStyle = goods[(gI + i + 3) % 3];
        ctx.beginPath();
        ctx.arc(sx - 32 * s + gI * 11 * s, y - 52 * s - (gI % 2) * 7 * s, 6.5 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // String lanterns sagging between poles.
    ctx.strokeStyle = 'rgba(40,30,20,0.7)';
    ctx.lineWidth = 2;
    for (let span = 0; span < 2; span++){
      const x0 = x - 170 * s + span * 170 * s, x1 = x0 + 170 * s;
      ctx.beginPath();
      ctx.moveTo(x0, y - 150 * s);
      ctx.quadraticCurveTo((x0 + x1) / 2, y - 112 * s, x1, y - 150 * s);
      ctx.stroke();
      for (let i = 1; i < 6; i++){
        const tt = i / 6;
        const lx = lerp(x0, x1, tt);
        const ly = lerp(y - 150 * s, y - 150 * s, tt) + Math.sin(tt * Math.PI) * 30 * s + 10 * s;
        const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 30 * s);
        g.addColorStop(0, 'rgba(255,214,130,0.9)');
        g.addColorStop(1, 'rgba(255,214,130,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(lx, ly, 30 * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = i % 2 ? '#e86a5a' : '#ffd98a';
        ctx.beginPath(); ctx.ellipse(lx, ly, 7 * s, 9 * s, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  } else if (l.kind === 'dock'){
    // Timber dock with moored boats and crates.
    ctx.fillStyle = '#8a5f38';
    ctx.fillRect(x - 150 * s, y - 12 * s, 300 * s, 14 * s);
    ctx.fillStyle = '#6e4a2c';
    for (let i = 0; i < 7; i++) ctx.fillRect(x - 140 * s + i * 46 * s, y - 12 * s, 9 * s, 44 * s);
    drawBoat(ctx, x - 190 * s, y + 26 * s, s * 0.62, t + 2, 1);
    drawBoat(ctx, x + 205 * s, y + 34 * s, s * 0.55, t + 4, -1);
    ctx.fillStyle = '#b98a4e';
    ctx.fillRect(x + 66 * s, y - 48 * s, 38 * s, 36 * s);
    ctx.fillRect(x + 108 * s, y - 40 * s, 32 * s, 28 * s);
    ctx.strokeStyle = '#7a5426'; ctx.lineWidth = 2.4;
    ctx.strokeRect(x + 66 * s, y - 48 * s, 38 * s, 36 * s);
  } else {
    // Bakery / school / clinic / mangrove: a proud roof house with a sign.
    const signs = { bakery:'BAKERY', school:'SCHOOL', clinic:'CLINIC', mangrove:'MANGROVE STEPS' };
    const fake = {
      x: l.x, y: l.y, w: 150, d: 80, h: 92,
      roof: l.kind === 'clinic' ? '#3f7a8a' : '#b5523c',
      wall: '#f0e0bc', chimney: l.kind === 'bakery',
      awning: true, lit: true, sway: l.x * 0.01,
    };
    drawHouse(ctx, fake, x, y, s, t, state.dayT, y + 40 * s);
    ctx.font = `bold ${Math.round(19 * s)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(30,20,10,0.8)';
    const label = signs[l.kind] || l.name.toUpperCase();
    const tw = ctx.measureText(label).width + 22 * s;
    ctx.fillRect(x - tw / 2, y - 196 * s, tw, 30 * s);
    ctx.fillStyle = '#ffe2a0';
    ctx.fillText(label, x, y - 174 * s);
  }
  // Target marker: bouncing arrow + pulsing ring, never covering the subject.
  if (isTarget && !state.done){
    const bounce = Math.sin(t * 4.2) * 9;
    ctx.strokeStyle = 'rgba(255,226,160,0.85)';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.ellipse(x, y + 26 * s, (74 + Math.sin(t * 4.2) * 9) * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffe2a0';
    const ay = y - (l.kind === 'lighthouse' ? 400 : 250) * s + bounce;
    ctx.beginPath();
    ctx.moveTo(x - 17, ay); ctx.lineTo(x + 17, ay); ctx.lineTo(x, ay + 26);
    ctx.closePath(); ctx.fill();
    ctx.font = 'bold 21px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(30,20,10,0.8)';
    ctx.fillText(l.name, x + 2, ay - 12);
    ctx.fillStyle = '#fff3cf';
    ctx.fillText(l.name, x, ay - 14);
  }
}

function drawHUD(t){
  // Thin top strip only — the world stays the subject.
  ctx.fillStyle = 'rgba(14,20,36,0.66)';
  ctx.fillRect(0, 0, W, 44);
  ctx.fillStyle = 'rgba(255,226,160,0.5)';
  ctx.fillRect(0, 44, W, 2);
  ctx.textAlign = 'left';
  ctx.font = 'bold 23px Georgia, serif';
  ctx.fillStyle = '#ffe2a0';
  ctx.fillText('TIDELINE', 20, 30);
  const task = currentTask();
  ctx.font = '18px Georgia, serif';
  ctx.fillStyle = '#f2e6d0';
  if (state.done){
    ctx.fillText('All 6 deliveries done — the lamp is lit!', 172, 30);
  } else if (task){
    const target = targetLandmark();
    const dist = Math.round(Math.hypot(state.px - target.x, state.py - target.y) / 10);
    const label = state.carrying
      ? `${task.verb} the ${task.item} → ${target.name}  (${dist}m)`
      : `Pick up the ${task.item} at ${target.name}  (${dist}m)`;
    ctx.fillText(`Task ${state.taskIdx + 1}/6 · ${label}`, 172, 30);
  }
  ctx.textAlign = 'right';
  ctx.font = 'bold 23px Georgia, serif';
  ctx.fillStyle = '#a8e8a0';
  ctx.fillText(`★ ${state.score}`, W - 196, 31);
  // Tide gauge: minutes to high tide, water filling the bar.
  const gx = W - 172, gy = 8, gw = 148, gh = 28;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(gx, gy, gw, gh);
  const grad = ctx.createLinearGradient(gx, gy, gx + gw, gy);
  grad.addColorStop(0, '#4a8aa0'); grad.addColorStop(1, '#c94a3a');
  ctx.fillStyle = grad;
  ctx.fillRect(gx, gy, gw * state.tide, gh);
  ctx.strokeStyle = 'rgba(255,226,160,0.8)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(gx, gy, gw, gh);
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3cf';
  const mins = Math.max(0, Math.round((1 - state.tide) * 42));
  ctx.fillText(state.tideDir > 0 ? `🌊 HIGH TIDE ${mins}m` : '🌊 TIDE FALLING', gx + gw / 2, gy + 21);
  // Bottom hint strip (hidden on the cover: the scene is the poster).
  if (SCENE === 'cover' && !state.started){ drawMinimap(t); return; }
  ctx.fillStyle = 'rgba(14,20,36,0.55)';
  ctx.fillRect(0, H - 38, W, 38);
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#e8dcc0';
  ctx.textAlign = 'left';
  ctx.fillText('WASD / arrows — move · E — pick up / deliver · B — boat / on foot · M — map', 22, H - 14);
  ctx.textAlign = 'right';
  ctx.fillText(state.inBoat ? '⛵ lantern boat' : '🥾 on foot', W - 22, H - 14);
  // Message toast.
  if (state.messageT > 0 && state.message){
    ctx.globalAlpha = clamp(state.messageT, 0, 1);
    ctx.font = 'italic 23px Georgia, serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(state.message).width + 44;
    ctx.fillStyle = 'rgba(14,20,36,0.78)';
    ctx.beginPath();
    ctx.roundRect(W / 2 - tw / 2, 70, tw, 44, 12);
    ctx.fill();
    ctx.fillStyle = '#fff3cf';
    ctx.fillText(state.message, W / 2, 99);
    ctx.globalAlpha = 1;
  }
  drawMinimap(t);
}

function drawMinimap(t){
  if (SCENE === 'cover' && !state.started) return; // cover stays a poster
  const mw = 152, mh = 100, mx = W - mw - 16, my = 56;
  ctx.fillStyle = 'rgba(246,232,200,0.84)';
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,226,160,0.65)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  const sx = v => mx + (v / WORLD.w) * mw;
  const sy = v => my + (v / WORLD.h) * mh;
  // District blobs.
  for (const d of DISTRICTS){
    ctx.fillStyle = d.hue + '99';
    ctx.beginPath();
    ctx.ellipse(sx(d.x), sy(d.y), 21, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Buoy route.
  ctx.strokeStyle = 'rgba(160,90,30,0.9)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  TOWN.buoys.forEach((b, i) => i === 0 ? ctx.moveTo(sx(b.x), sy(b.y)) : ctx.lineTo(sx(b.x), sy(b.y)));
  ctx.stroke();
  ctx.setLineDash([]);
  const target = targetLandmark();
  for (const l of LANDMARKS){
    const isTarget = target && target.id === l.id;
    ctx.fillStyle = isTarget ? '#c94a3a' : '#5a4232';
    ctx.beginPath();
    ctx.arc(sx(l.x), sy(l.y), isTarget ? 5 + Math.sin(t * 5) * 1.4 : 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // Player arrow.
  ctx.save();
  ctx.translate(sx(state.px), sy(state.py));
  ctx.rotate(Math.atan2(state.vy, state.vx || state.facing));
  ctx.fillStyle = '#c94a3a';
  ctx.beginPath();
  ctx.moveTo(9, 0); ctx.lineTo(-6, -5); ctx.lineTo(-6, 5);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5a3a1e';
  ctx.fillText('ARCHIPELAGO', mx + 8, my + 14);
}

function drawMap(t){
  // Full parchment map: districts, route, landmarks, task marker.
  ctx.fillStyle = 'rgba(10,16,30,0.72)';
  ctx.fillRect(0, 0, W, H);
  const mx = 110, my = 66, mw = W - 220, mh = H - 150;
  const grad = ctx.createLinearGradient(mx, my, mx, my + mh);
  grad.addColorStop(0, '#2e5a72'); grad.addColorStop(1, '#1d3d5c');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 16); ctx.fill();
  ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 3; ctx.stroke();
  const sx = v => mx + 40 + (v / WORLD.w) * (mw - 80);
  const sy = v => my + 56 + (v / WORLD.h) * (mh - 100);
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe2a0';
  ctx.fillText('THE FLOODED ARCHIPELAGO', W / 2, my + 42);
  for (const d of DISTRICTS){
    ctx.fillStyle = d.hue + '44';
    ctx.beginPath();
    ctx.ellipse(sx(d.x), sy(d.y), 118, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'italic 19px Georgia, serif';
    ctx.fillStyle = 'rgba(255,243,207,0.85)';
    ctx.fillText(d.name, sx(d.x), sy(d.y) + 66);
  }
  // Houses as roof dots.
  for (const h of TOWN.houses){
    ctx.fillStyle = 'rgba(240,220,190,0.75)';
    ctx.fillRect(sx(h.x) - 2.4, sy(h.y) - 2.4, 4.8, 4.8);
  }
  // Route with animated dashes.
  ctx.strokeStyle = '#ffcd6e';
  ctx.lineWidth = 3.4;
  ctx.setLineDash([8, 8]);
  ctx.lineDashOffset = -t * 46;
  ctx.beginPath();
  TOWN.buoys.forEach((b, i) => i === 0 ? ctx.moveTo(sx(b.x), sy(b.y)) : ctx.lineTo(sx(b.x), sy(b.y)));
  ctx.stroke();
  ctx.setLineDash([]);
  const target = targetLandmark();
  for (const l of LANDMARKS){
    const isTarget = target && target.id === l.id;
    ctx.fillStyle = isTarget ? '#ffe2a0' : '#fff3cf';
    ctx.beginPath();
    ctx.arc(sx(l.x), sy(l.y), isTarget ? 10 + Math.sin(t * 5) * 2.4 : 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a5426'; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = isTarget ? 'bold 21px Georgia, serif' : '18px Georgia, serif';
    ctx.fillStyle = isTarget ? '#ffe2a0' : '#f2e6d0';
    ctx.fillText(l.name, sx(l.x), sy(l.y) - 18);
    if (isTarget){
      ctx.font = 'bold 19px Georgia, serif';
      ctx.fillText('▼ TASK', sx(l.x), sy(l.y) - 44 + Math.sin(t * 4) * 4);
    }
  }
  // Player.
  ctx.save();
  ctx.translate(sx(state.px), sy(state.py));
  ctx.fillStyle = '#ffdf6b';
  ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a5426'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.restore();
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = '#e8dcc0';
  const task = currentTask();
  ctx.fillText(task
    ? `Task ${state.taskIdx + 1}/6 — ${task.verb} the ${task.item} to ${landmark(task.to).name} · M to close`
    : 'All deliveries done · M to close', W / 2, my + mh - 18);
}

function drawCoverTitle(t){
  // One small pill only: the title already lives in the thin HUD strip.
  // The flooded town, surge and hero are the poster.
  const label = 'Row the rooftops before high tide  ·  press any key';
  ctx.font = 'italic bold 19px Georgia, serif';
  const tw = ctx.measureText(label).width + 40;
  const px = 26, py = H - 58;
  ctx.fillStyle = 'rgba(12,18,32,0.62)';
  ctx.beginPath(); ctx.roundRect(px, py, tw, 38, 19); ctx.fill();
  ctx.strokeStyle = 'rgba(255,226,160,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.globalAlpha = 0.82 + Math.sin(t * 3.2) * 0.18;
  ctx.fillStyle = '#fff3cf';
  ctx.fillText(label, px + 20, py + 25);
  ctx.globalAlpha = 1;
}

function drawWin(t){
  ctx.fillStyle = 'rgba(10,16,30,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillStyle = '#ffe2a0';
  ctx.fillText('THE LAMP IS LIT', W / 2, H / 2 - 40);
  ctx.font = '28px Georgia, serif';
  ctx.fillStyle = '#f2e6d0';
  ctx.fillText(`6 deliveries across the flooded archipelago · ★ ${state.score}`, W / 2, H / 2 + 14);
  ctx.font = 'italic 23px Georgia, serif';
  ctx.fillText('The tide turns. The town glows. You rowed the rooftops.', W / 2, H / 2 + 58);
}
