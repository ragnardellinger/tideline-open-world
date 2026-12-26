'use strict';
// TIDELINE art: layered sunset watercolor. One light direction (low sun,
// upper right), fog-by-depth, animated water, swaying town. Everything
// drawn procedurally on canvas; no image assets.

function lerp(a, b, t){ return a + (b - a) * t; }
function clamp(v, lo, hi){ return v < lo ? lo : v > hi ? hi : v; }

// Painterly texture system (v4): deterministic hash-scattered brush dabs.
// Same seed -> same dabs every frame (no boiling), optional drift slides
// the field for flowing water. Caller clips to the shape being painted.
function hash01(n){ const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
function dab(ctx, x, y, rx, ry, rot, color, alpha){
  ctx.globalAlpha = alpha; ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}
function brushField(ctx, x, y, w, h, count, seed, colors, a0, a1, size, flat, rot, drift){
  ctx.save();
  for (let i = 0; i < count; i++){
    const u = hash01(seed + i * 3.17), v = hash01(seed * 1.71 + i * 5.31);
    const r = size * (0.45 + hash01(seed * 2.3 + i * 7.77) * 1.15);
    const px = x + ((u * w + (drift || 0)) % w);
    ctx.globalAlpha = a0 + hash01(seed * 3.9 + i * 1.93) * (a1 - a0);
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath();
    ctx.ellipse(px, y + v * h, r, r * flat, rot + (hash01(seed + i * 9.1) - 0.5) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// dayT: 0 = sunset, 1 = deep night. Palettes blend between the two.
function palette(dayT){
  const mix = (c1, c2) => {
    const p = c => [parseInt(c.slice(1,3),16), parseInt(c.slice(3,5),16), parseInt(c.slice(5,7),16)];
    const a = p(c1), b = p(c2);
    return `rgb(${Math.round(lerp(a[0],b[0],dayT))},${Math.round(lerp(a[1],b[1],dayT))},${Math.round(lerp(a[2],b[2],dayT))})`;
  };
  return {
    skyTop: mix('#7a4a7e', '#0d1530'),
    skyMid: mix('#d96a5a', '#1c2a52'),
    skyLow: mix('#f2a65a', '#31497e'),
    sun:    mix('#ffd98a', '#e8ecf5'),
    waterDeep: mix('#2e5a72', '#12283e'),
    waterShallow: mix('#4a8aa0', '#1d3d5c'),
    glint:  mix('#ffb36b', '#9fb8e8'),
    fog:    `rgba(${Math.round(lerp(242,49,dayT))},${Math.round(lerp(166,73,dayT))},${Math.round(lerp(90,126,dayT))},`,
  };
}

function drawSky(ctx, W, H, pal, dayT, t, camX){
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, pal.skyTop);
  g.addColorStop(0.55, pal.skyMid);
  g.addColorStop(1, pal.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Sun / moon disc, low and huge at sunset.
  const sunX = W * 0.78 - camX * 0.02, sunY = H * (0.34 - dayT * 0.16);
  const sunR = lerp(86, 40, dayT);
  const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.3, sunX, sunY, sunR * 4.2);
  glow.addColorStop(0, dayT < 0.5 ? 'rgba(255,190,110,0.55)' : 'rgba(180,200,240,0.28)');
  glow.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - sunR * 4.2, sunY - sunR * 4.2, sunR * 8.4, sunR * 8.4);
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.fill();
  // Painterly sky wash: broad broken brush bands, warm near the sun side,
  // mauve in shadow — the flat gradient stops reading as a backdrop fill.
  brushField(ctx, -40, 0, W + 80, H * 0.60, 42, 11.3,
    dayT < 0.5 ? ['#e88a6a', '#c95f74', '#f7b267', '#8a557f', '#e8a37a']
               : ['#24365e', '#16244a', '#31497e', '#0d1530'],
    0.02, 0.05, 32, 0.16, -0.07, -t * 3);
  brushField(ctx, W * 0.42, H * 0.06, W * 0.62, H * 0.44, 20, 23.7,
    dayT < 0.5 ? ['#ffd98a', '#ffb36b'] : ['#9fb8e8'],
    0.02, 0.05, 30, 0.20, -0.10, -t * 2);
  // Stars fade in at night.
  if (dayT > 0.35){
    ctx.fillStyle = `rgba(255,255,255,${(dayT - 0.35) * 1.2})`;
    for (let i = 0; i < 130; i++){
      const sx = (i * 173.3 + camX * 0.01) % W, sy = (i * 97.7) % (H * 0.5);
      ctx.fillRect(sx, sy, i % 5 === 0 ? 2.4 : 1.4, i % 5 === 0 ? 2.4 : 1.4);
    }
  }
  // Parallax cloud bands drifting at three depths.
  for (let layer = 0; layer < 3; layer++){
    const speed = 4 + layer * 7, baseY = H * (0.10 + layer * 0.11);
    ctx.fillStyle = layer === 2
      ? (dayT < 0.5 ? 'rgba(120,60,90,0.5)' : 'rgba(20,30,60,0.6)')
      : (dayT < 0.5 ? 'rgba(255,180,140,0.35)' : 'rgba(60,80,130,0.35)');
    for (let i = 0; i < 7; i++){
      const cx = ((i * 340 + layer * 130 - camX * (0.03 + layer * 0.035) - t * speed) % (W + 420) + W + 420) % (W + 420) - 210;
      const cy = baseY + Math.sin(i * 2.3 + layer) * 16;
      const s = 60 + layer * 46 + (i % 3) * 22;
      ctx.beginPath();
      ctx.ellipse(cx, cy, s, s * 0.30, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + s * 0.55, cy + 6, s * 0.7, s * 0.24, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - s * 0.55, cy + 8, s * 0.62, s * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Distant headland silhouettes.
  ctx.fillStyle = dayT < 0.5 ? 'rgba(90,50,80,0.55)' : 'rgba(16,24,48,0.8)';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.60);
  for (let x = 0; x <= W; x += 40){
    ctx.lineTo(x, H * 0.60 - Math.abs(Math.sin((x + camX * 0.06) * 0.004)) * H * 0.13 - 8);
  }
  ctx.lineTo(W, H * 0.62); ctx.lineTo(0, H * 0.62); ctx.closePath(); ctx.fill();
  // Birds wheeling.
  ctx.strokeStyle = dayT < 0.5 ? 'rgba(60,30,50,0.8)' : 'rgba(10,14,30,0.9)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 9; i++){
    const bx = ((i * 260 + t * (26 + i * 3) - camX * 0.05) % (W + 200) + W + 200) % (W + 200) - 100;
    const by = H * 0.16 + Math.sin(t * 0.9 + i * 1.7) * 26 + (i % 3) * 30;
    const flap = Math.sin(t * 7 + i * 2.1) * 5;
    ctx.beginPath();
    ctx.moveTo(bx - 11, by + flap);
    ctx.quadraticCurveTo(bx - 4, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 4, bx + 11, by + flap);
    ctx.stroke();
  }
}

function drawWater(ctx, W, H, pal, t, camX, camY, tide){
  const horizon = H * (0.64 - tide * 0.13); // water climbs as tide rises
  const g = ctx.createLinearGradient(0, horizon, 0, H);
  g.addColorStop(0, pal.waterShallow);
  g.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, horizon, W, H - horizon);
  // Sun glint path shimmering toward the viewer.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 90; i++){
    const row = i / 90;
    const y = horizon + row * row * (H - horizon);
    const spread = 26 + row * 300;
    const cx = W * 0.78 - camX * 0.02 + Math.sin(i * 12.9 + t * 1.7) * spread * 0.5;
    const len = 12 + row * 54 * (0.5 + 0.5 * Math.sin(i * 7.3 + t * 2.6));
    ctx.strokeStyle = pal.glint;
    ctx.globalAlpha = 0.04 + row * 0.12;
    ctx.lineWidth = 1.6 + row * 2.6;
    ctx.beginPath(); ctx.moveTo(cx - len / 2, y); ctx.lineTo(cx + len / 2, y); ctx.stroke();
  }
  ctx.restore();
  // Wavelets scrolling with the camera, denser near the bottom.
    // Dark current bands sliding under the surface, two speeds.
  for (let band = 0; band < 5; band++){
    const by2 = horizon + 30 + band * ((H - horizon) / 5);
    ctx.fillStyle = `rgba(16,52,76,${0.13 + band * 0.02})`;
    ctx.beginPath();
    ctx.moveTo(0, by2);
    for (let x = 0; x <= W; x += 40){
      ctx.lineTo(x, by2 + Math.sin(x * 0.008 + t * (0.9 + band * 0.22) + band * 2.4 - camX * 0.004) * 9);
    }
    ctx.lineTo(W, by2 + 26); ctx.lineTo(0, by2 + 26);
    ctx.closePath(); ctx.fill();
  }
  // Layered current, not uniform dashes: broad depth patches, sinuous
  // ribbons at two speeds, broken glint arcs, foam flecks.
  brushField(ctx, -60, horizon + 6, W + 120, H - horizon - 6, 18, 41.9,
    ['#1d4a63', '#5fa8b4', '#2e6a80', '#7ab8b0'], 0.06, 0.13, 60, 0.15, -0.03, -camX * 0.85 - t * 9);
  for (let band = 0; band < 4; band++){
    const by3 = horizon + 34 + band * ((H - horizon) / 4.2);
    for (const [wd, al, col] of [[11, 0.06, 'rgba(140,210,205,1)'], [4, 0.09, 'rgba(220,245,240,1)']]){
      ctx.save(); ctx.globalAlpha = al; ctx.strokeStyle = col;
      ctx.lineWidth = wd; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let x = -30; x <= W + 30; x += 34){
        const yy = by3 + Math.sin(x * 0.006 + t * (0.7 + band * 0.3) + band * 2.2 - camX * 0.005) * 11
                 + Math.sin(x * 0.021 - t * 1.4 + band) * 3;
        x === -30 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
      }
      ctx.stroke(); ctx.restore();
    }
  }
  // Broken glint arcs: varied length/curve/alpha, warm near the sun path,
  // each arc split by a gap so no two strokes read as the same dash stamp.
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++){
    const wx = ((hash01(i * 3.7) * (W + 220) - camX * 0.92 - t * (6 + hash01(i) * 14)) % (W + 220) + W + 220) % (W + 220) - 110;
    const depth = hash01(i * 7.13 + 2);
    const wy = horizon + 12 + depth * depth * (H - horizon - 24);
    const wlen = (10 + hash01(i * 5.3) * 30) * (0.55 + depth * 0.8);
    const lift = 2 + hash01(i * 9.7) * 6 * (0.5 + depth);
    const warm = Math.abs(wx - (W * 0.78 - camX * 0.02)) < W * 0.20;
    ctx.strokeStyle = warm ? pal.glint : 'rgba(235,248,250,1)';
    ctx.globalAlpha = 0.03 + hash01(i * 4.1) * 0.08 + depth * 0.03;
    ctx.lineWidth = 1.2 + depth * 2.4;
    const gapAt = 0.35 + hash01(i * 6.9) * 0.3;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + wlen * gapAt * 0.5, wy - lift, wx + wlen * gapAt, wy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(wx + wlen * (gapAt + 0.16), wy + 1);
    ctx.quadraticCurveTo(wx + wlen * 0.85, wy - lift * 0.8, wx + wlen, wy + 1);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  brushField(ctx, -40, horizon + 16, W + 80, H - horizon - 20, 26, 67.1,
    ['#ffffff', '#dff4f2'], 0.04, 0.14, 4, 0.42, 0, -camX * 0.92 - t * 16);
  // Rising tide: rolling surge bands with white foam crests, stronger and
  // higher the fuller the tide — the street level is visibly being eaten.
  for (let band = 0; band < 3; band++){
    const by = horizon + 26 + band * 52 + Math.sin(t * 1.6 + band * 2.1) * 7 - tide * 30;
    ctx.strokeStyle = `rgba(255,255,255,${0.28 + tide * 0.4 - band * 0.08})`;
    ctx.lineWidth = 3.4 - band * 0.7;
    ctx.lineCap = 'round';
    for (let x = 0; x <= W; x += 26){
      if (hash01(band * 31.7 + Math.floor((x + t * 40) / 26) * 3.3) < 0.30) continue; // broken crest
      const yy = by + Math.sin(x * 0.016 + t * 2.6 + band * 1.7) * (6 + tide * 7);
      const yy2 = by + Math.sin((x + 26) * 0.016 + t * 2.6 + band * 1.7) * (6 + tide * 7);
      ctx.beginPath(); ctx.moveTo(x, yy);
      ctx.quadraticCurveTo(x + 13, (yy + yy2) / 2 - 3, x + 26, yy2); ctx.stroke();
    }
    // Foam blobs riding the crest.
    ctx.fillStyle = `rgba(255,255,255,${0.35 + tide * 0.35})`;
    for (let i = 0; i < 16; i++){
      const fx = ((i * 173.3 + t * (26 + band * 14)) % (W + 60)) - 30;
      const fy = by + Math.sin(fx * 0.016 + t * 2.6 + band * 1.7) * (6 + tide * 7);
      ctx.beginPath();
      ctx.ellipse(fx, fy - 2, 13 + (i % 4) * 5, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// One house: walls rising from the water, tiled roof, lit windows, awning
// swaying, chimney smoke. `s` scales for foreground/background depth.
function drawHouse(ctx, h, x, y, s, t, dayT, waterY){
  const w = h.w * s, d = h.d * s, hh = h.h * s;
  const baseY = y + d * 0.4;
  const vSeed = (h.variant !== undefined ? h.variant : 0.5);
  // Soft contact shadow anchoring the house in the water.
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = '#14283e';
  ctx.beginPath();
  ctx.ellipse(x + w * 0.08, baseY + 13 * s, w * 0.66, 15 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Warm window-light streaks shimmering down the water below the house.
  if (h.lit){
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++){
      const rx = x - w * 0.32 + i * w * 0.21 + Math.sin(t * 2.4 + h.sway + i * 2) * 3 * s;
      ctx.strokeStyle = dayT > 0.4 ? 'rgba(255,205,130,0.5)' : 'rgba(255,180,100,0.38)';
      ctx.lineWidth = 3.4 * s;
      ctx.lineCap = 'round';
      for (let seg = 0; seg < 3; seg++){
        const ry = baseY + (14 + seg * 15) * s;
        const rl = (15 - seg * 3.4) * s * (0.7 + 0.3 * Math.sin(t * 3.4 + i * 3 + seg * 2));
        ctx.globalAlpha = 0.75 - seg * 0.22;
        ctx.beginPath(); ctx.moveTo(rx - rl / 2, ry); ctx.lineTo(rx + rl / 2, ry); ctx.stroke();
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  // Reflection smear under the house.
  ctx.save();
  ctx.globalAlpha = 0.20;
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.ellipse(x, baseY + 16 * s + Math.sin(t * 2 + h.sway) * 2, w * 0.52, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Walls (front + side for oblique depth).
  const sidePath = () => {
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y - hh); ctx.lineTo(x + w / 2 + d * 0.42, y - hh - d * 0.30);
    ctx.lineTo(x + w / 2 + d * 0.42, baseY - d * 0.30); ctx.lineTo(x + w / 2, baseY);
    ctx.closePath();
  };
  ctx.fillStyle = shade(h.wall, -18);
  sidePath(); ctx.fill();
  ctx.save(); sidePath(); ctx.clip();
  brushField(ctx, x + w / 2, y - hh - d * 0.3, d * 0.45, hh + d * 0.4,
    Math.round(9 * s) + 3, h.sway * 131 + 7,
    ['rgba(70,44,66,1)', 'rgba(255,196,140,1)', 'rgba(120,90,70,1)'],
    0.05, 0.12, 8 * s, 0.6, 0.2);
  ctx.restore();
  ctx.fillStyle = h.wall;
  ctx.fillRect(x - w / 2, y - hh, w, hh + d * 0.4);
  // Plaster grain + sun-side warm wash (light from upper right).
  ctx.save();
  ctx.beginPath(); ctx.rect(x - w / 2, y - hh, w, hh + d * 0.4); ctx.clip();
  const wash = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  wash.addColorStop(0, 'rgba(90,50,80,0.20)');
  wash.addColorStop(0.62, 'rgba(255,190,130,0)');
  wash.addColorStop(1, 'rgba(255,196,130,0.30)');
  ctx.fillStyle = wash;
  ctx.fillRect(x - w / 2, y - hh, w, hh + d * 0.4);
  // Painterly plaster: warm/cool brush dabs, rain drips, damp foot,
  // shadow pooling under the eave. Seed is per-house so no two walls match.
  brushField(ctx, x - w / 2, y - hh, w, hh + d * 0.4,
    Math.round(18 * s) + 5, h.sway * 197 + 3,
    ['rgba(255,224,180,1)', 'rgba(190,130,90,1)', 'rgba(110,76,96,1)', 'rgba(255,255,246,1)'],
    0.04, 0.10, 8 * s, 0.58, 0.12);
  ctx.strokeStyle = 'rgba(96,70,58,0.20)'; ctx.lineWidth = 1.6 * s; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++){
    const dx2 = x - w / 2 + hash01(h.sway * 61 + i * 13.7) * w;
    const dy2 = y - hh + hash01(h.sway * 43 + i * 7.9) * hh * 0.4;
    ctx.beginPath(); ctx.moveTo(dx2, dy2);
    ctx.lineTo(dx2 + Math.sin(h.sway + i) * 2 * s, dy2 + (16 + hash01(i + h.sway) * 26) * s); ctx.stroke();
  }
  const eave = ctx.createLinearGradient(0, y - hh, 0, y - hh + 17 * s);
  eave.addColorStop(0, 'rgba(60,36,52,0.34)'); eave.addColorStop(1, 'rgba(60,36,52,0)');
  ctx.fillStyle = eave; ctx.fillRect(x - w / 2, y - hh, w, 17 * s);
  const damp = ctx.createLinearGradient(0, baseY - 30 * s, 0, baseY + 4);
  damp.addColorStop(0, 'rgba(46,90,100,0)'); damp.addColorStop(1, 'rgba(46,90,100,0.38)');
  ctx.fillStyle = damp; ctx.fillRect(x - w / 2, baseY - 30 * s, w, 34 * s);
  ctx.restore();
  // Waterline stain + lapping foam at the wall base.
  const lap = waterY;
  if (lap > y - hh && lap < baseY + 6){
    ctx.fillStyle = 'rgba(46,90,114,0.45)';
    ctx.fillRect(x - w / 2, lap, w, baseY - lap + 4);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++){
      const fx = x - w / 2 + (w / 6) * i;
      const fy = lap + Math.sin(t * 3.2 + h.sway + i * 1.4) * 2.2;
      i === 0 ? ctx.moveTo(fx, fy) : ctx.lineTo(fx, fy);
    }
    ctx.stroke();
  }
  // Windows, warm at dusk, glowing at night.
  const cols = Math.max(2, Math.round(w / 34));
  for (let i = 0; i < cols; i++){
    for (let r = 0; r < 2; r++){
      const wx = x - w / 2 + (i + 0.5) * (w / cols) - 6 * s;
      const wy = y - hh + 12 * s + r * hh * 0.42;
      if (wy + 14 * s > baseY - 4) continue;
      const litWin = h.lit && ((i * 2 + r + Math.floor(vSeed * 5)) % 3 !== 0);
      if (litWin) dab(ctx, wx + 6 * s, wy + 7.5 * s, 15 * s, 13 * s, 0,
                      dayT > 0.4 ? '#ffca7a' : '#ffb36b', 0.30);
      ctx.fillStyle = litWin
        ? (dayT > 0.4 ? '#ffd98a' : '#f7c873')
        : 'rgba(40,50,70,0.75)';
      ctx.fillRect(wx, wy, 12 * s, 15 * s);
      if (litWin){ // uneven lamplight inside the pane
        dab(ctx, wx + 4 * s, wy + 11 * s, 5 * s, 4 * s, 0, '#fff0c0', 0.55);
        dab(ctx, wx + 9 * s, wy + 4 * s, 4 * s, 3.4 * s, 0, '#e89a4a', 0.45);
      } else {
        dab(ctx, wx + 8 * s, wy + 4 * s, 4.4 * s, 3 * s, -0.5, '#bcd4e8', 0.35);
      }
      ctx.strokeStyle = 'rgba(90,60,40,0.85)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(wx, wy, 12 * s, 15 * s);
      ctx.beginPath();
      ctx.moveTo(wx + 6 * s, wy); ctx.lineTo(wx + 6 * s, wy + 15 * s);
      ctx.moveTo(wx, wy + 7.5 * s); ctx.lineTo(wx + 12 * s, wy + 7.5 * s);
      ctx.stroke();
      ctx.fillStyle = 'rgba(90,60,40,0.55)';
      ctx.fillRect(wx - 2 * s, wy + 15 * s, 16 * s, 2.6 * s);
    }
  }
  // Per-house variation so the town stops reading as one repeated stamp:
  // shutters, a door with steps into the water, dormer, laundry line.
  const seed = Math.abs(Math.sin(h.sway * 12.9898) * 43758.5453) % 1;
  ctx.strokeStyle = 'rgba(120,90,60,0.20)';
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 4; i++){
    const ty = y - hh + (hh + d * 0.4) * (i / 4);
    ctx.beginPath(); ctx.moveTo(x - w / 2 + 3, ty); ctx.lineTo(x + w / 2 - 3, ty); ctx.stroke();
  }
  if (seed > 0.35){ // shutters beside the windows
    ctx.fillStyle = seed > 0.7 ? '#3f7a6a' : '#7a4a6a';
    for (let i = 0; i < cols; i++){
      const wx = x - w / 2 + (i + 0.5) * (w / cols) - 6 * s;
      const wy = y - hh + 12 * s;
      ctx.fillRect(wx - 7 * s, wy, 5 * s, 15 * s);
      ctx.fillRect(wx + 13 * s, wy, 5 * s, 15 * s);
    }
  }
  if (seed > 0.2){ // door + steps descending into the flood
    const dx = x + (seed - 0.5) * w * 0.5;
    ctx.fillStyle = '#6a4230';
    ctx.fillRect(dx - 8 * s, baseY - 34 * s, 16 * s, 34 * s);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(dx + 4 * s, baseY - 17 * s, 1.8 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(90,70,55,0.9)';
    ctx.fillRect(dx - 13 * s, baseY, 26 * s, 5 * s);
    ctx.fillRect(dx - 17 * s, baseY + 6 * s, 34 * s, 5 * s);
  }
  if (seed > 0.55){ // laundry line strung from the eave, cloth flapping
    const lx0 = x - w * 0.42, lx1 = x + w * 0.30, ly = y - hh * 0.62;
    ctx.strokeStyle = 'rgba(60,45,35,0.7)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(lx0, ly);
    ctx.quadraticCurveTo((lx0 + lx1) / 2, ly + 9 * s, lx1, ly); ctx.stroke();
    const cloth = ['#e8e0f0', '#c94a3a', '#7ab8d9'];
    for (let i = 0; i < 3; i++){
      const cx = lx0 + (i + 0.6) * (lx1 - lx0) / 3.4;
      const flap = Math.sin(t * 4.2 + h.sway + i * 1.6) * 3.4 * s;
      ctx.fillStyle = cloth[i];
      ctx.beginPath();
      ctx.moveTo(cx, ly + 4 * s);
      ctx.lineTo(cx + 13 * s, ly + 4 * s);
      ctx.lineTo(cx + 13 * s + flap, ly + 20 * s);
      ctx.lineTo(cx + flap, ly + 20 * s);
      ctx.closePath(); ctx.fill();
    }
  }
  // Awning over the front, flapping gently.
  if (h.awning){
    const flap = Math.sin(t * 3.4 + h.sway) * 3 * s;
    ctx.fillStyle = '#3f7a6a';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.36, y - hh * 0.34);
    ctx.lineTo(x + w * 0.36, y - hh * 0.34);
    ctx.lineTo(x + w * 0.44, y - hh * 0.34 + 16 * s + flap);
    ctx.lineTo(x - w * 0.44, y - hh * 0.34 + 16 * s - flap);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 5; i++){
      const ax = x - w * 0.36 + i * w * 0.18;
      ctx.fillRect(ax, y - hh * 0.34, w * 0.09, 15 * s);
    }
  }
  if (vSeed > 0.62){ // flower pots on the sill, leaves trembling
    for (let i = 0; i < 3; i++){
      const px2 = x - w * 0.30 + i * w * 0.30, py2 = y - hh * 0.30;
      ctx.fillStyle = '#a85a3a';
      ctx.beginPath();
      ctx.moveTo(px2 - 7 * s, py2); ctx.lineTo(px2 + 7 * s, py2);
      ctx.lineTo(px2 + 5 * s, py2 + 11 * s); ctx.lineTo(px2 - 5 * s, py2 + 11 * s);
      ctx.closePath(); ctx.fill();
      for (let leaf = 0; leaf < 4; leaf++){
        const sway2 = Math.sin(t * 3.6 + h.sway + leaf * 1.7 + i) * 2.4 * s;
        ctx.fillStyle = leaf % 2 ? '#4f8a52' : '#c94a6a';
        ctx.beginPath();
        ctx.arc(px2 + (leaf - 1.5) * 5 * s + sway2, py2 - 5 * s - (leaf % 2) * 4 * s, 4.2 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Roof: two slabs with tile rows and a ridge.
  const roofH = d * 0.85;
  ctx.fillStyle = shade(h.roof, -26);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y - hh);
  ctx.lineTo(x, y - hh - roofH);
  ctx.lineTo(x + d * 0.42, y - hh - roofH - d * 0.30);
  ctx.lineTo(x + w / 2 + d * 0.42, y - hh - d * 0.30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = h.roof;
  const ridgeHalf = vSeed < 0.34 ? w * 0.20 : 0; // hip-roof variant
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 5 * s, y - hh + 3 * s);
  ctx.lineTo(x - ridgeHalf, y - hh - roofH);
  ctx.lineTo(x + ridgeHalf, y - hh - roofH);
  ctx.lineTo(x + w / 2 + 5 * s, y - hh + 3 * s);
  ctx.closePath(); ctx.fill();
  // Painterly tiles: scalloped rows following the slope, brush dabs in
  // sun/shadow tones, warm wash on the sun side. Clipped to the roof.
  ctx.save();
  ctx.clip();
  const slope = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  slope.addColorStop(0, 'rgba(56,32,58,0.30)');
  slope.addColorStop(0.58, 'rgba(255,190,130,0)');
  slope.addColorStop(1, 'rgba(255,205,150,0.34)');
  ctx.fillStyle = slope;
  ctx.fillRect(x - w / 2 - 6 * s, y - hh - roofH - 4 * s, w + 12 * s, roofH + 10 * s);
  brushField(ctx, x - w / 2, y - hh - roofH, w, roofH + 4 * s,
    Math.round(15 * s) + 4, h.sway * 271 + 5,
    ['rgba(255,224,180,1)', 'rgba(40,24,44,1)', 'rgba(255,255,246,1)'],
    0.05, 0.12, 8 * s, 0.42, -0.35);
  ctx.lineWidth = 1.7 * s;
  for (let row = 0; row < 3; row++){
    const ry = y - hh + 2 * s - row * (roofH / 3.6);
    const off = (row % 2) * 7 * s + hash01(h.sway * 17 + row) * 5 * s;
    ctx.strokeStyle = row % 2 ? 'rgba(30,18,36,0.30)' : 'rgba(255,230,200,0.22)';
    for (let tx = x - w / 2 - 8 * s + off; tx < x + w / 2 + 8 * s; tx += 14 * s){
      ctx.beginPath();
      ctx.arc(tx, ry, 7 * s, Math.PI * 0.08, Math.PI * 0.92);
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(40,24,36,0.45)'; ctx.lineWidth = 2.4 * s; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 5 * s, y - hh + 3 * s); ctx.lineTo(x + w / 2 + 5 * s, y - hh + 3 * s);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1.3;
  for (let i = 1; i <= 3; i++){
    const ty = y - hh + 3 * s - (roofH + 3 * s) * (i / 4);
    const half = (w / 2 + 5 * s) * (1 - i / 4);
    ctx.beginPath(); ctx.moveTo(x - half, ty); ctx.lineTo(x + half, ty); ctx.stroke();
  }
  ctx.strokeStyle = shade(h.roof, 30);
  ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.moveTo(x, y - hh - roofH); ctx.lineTo(x + d * 0.42, y - hh - roofH - d * 0.30); ctx.stroke();
  if (seed > 0.45){ // dormer window poking through the roof slope
    const dw = 17 * s, dh = 20 * s, dx = x - dw / 2 + (seed - 0.6) * w * 0.4;
    const dy = y - hh - roofH * 0.42;
    ctx.fillStyle = h.wall; ctx.fillRect(dx, dy - dh, dw, dh);
    ctx.fillStyle = shade(h.roof, -14);
    ctx.beginPath();
    ctx.moveTo(dx - 3 * s, dy - dh); ctx.lineTo(dx + dw / 2, dy - dh - 10 * s);
    ctx.lineTo(dx + dw + 3 * s, dy - dh); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dayT > 0.4 ? '#ffd98a' : '#f7c873';
    ctx.fillRect(dx + 3.5 * s, dy - dh + 4 * s, dw - 7 * s, dh - 8 * s);
  }
  if (h.chimney){
    const cx = x + w * 0.22, cy = y - hh - roofH * 0.72;
    ctx.fillStyle = '#8a6a58';
    ctx.fillRect(cx, cy - 20 * s, 11 * s, 22 * s);
    // Smoke puffs drifting with the wind.
    for (let i = 0; i < 4; i++){
      const pt = ((t * 0.35 + i * 0.25 + h.sway * 0.1) % 1);
      ctx.fillStyle = `rgba(240,235,230,${0.35 * (1 - pt)})`;
      ctx.beginPath();
      ctx.arc(cx + 5 * s + pt * 34 * s, cy - 24 * s - pt * 42 * s, (4 + pt * 11) * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function shade(hex, amt){
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 0xff) + amt, 0, 255);
  const b = clamp((n & 0xff) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

function drawTree(ctx, tr, x, y, s, t){
  const sway = Math.sin(t * 1.6 + tr.sway) * 3 * s;
  ctx.strokeStyle = '#5a4232';
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + sway * 0.4, y - 34 * s, x + sway, y - 58 * s);
  ctx.stroke();
  if (tr.mangrove){
    ctx.lineWidth = 2.6 * s;
    for (let i = -2; i <= 2; i++){
      ctx.beginPath();
      ctx.moveTo(x, y - 16 * s);
      ctx.quadraticCurveTo(x + i * 14 * s, y - 4 * s, x + i * 20 * s, y + 12 * s);
      ctx.stroke();
    }
  }
  const greens = ['#3f7a4a', '#4f8a52', '#356b40'];
  for (let i = 0; i < 5; i++){
    ctx.fillStyle = greens[i % 3];
    const a = i * 1.26 + tr.sway;
    ctx.beginPath();
    ctx.arc(x + sway + Math.cos(a) * 20 * s, y - 66 * s + Math.sin(a) * 13 * s,
            (20 - i * 2) * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // Leaf-cluster dabs: dark heart, sunlit rim on the upper right.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x + sway, y - 66 * s, 42 * s, 32 * s, 0, 0, Math.PI * 2);
  ctx.clip();
  brushField(ctx, x + sway - 42 * s, y - 98 * s, 84 * s, 64 * s,
    Math.round(26 * s) + 6, tr.sway * 337 + 9,
    ['#2c5a36', '#5f9a52', '#86b85e', '#3f7a4a'], 0.22, 0.50, 5.6 * s, 0.72, 0.3);
  brushField(ctx, x + sway + 2 * s, y - 98 * s, 42 * s, 34 * s,
    Math.round(10 * s) + 3, tr.sway * 401 + 13,
    ['#c9d97a', '#ffb36b'], 0.18, 0.42, 4.6 * s, 0.7, 0.3);
  ctx.restore();
}

function drawBuoy(ctx, b, x, y, s, t, active){
  const bob = Math.sin(t * 2.4 + b.phase) * 4 * s;
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#ffb36b';
  ctx.beginPath(); ctx.ellipse(x, y + 8 * s, 20 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#c94a3a';
  ctx.beginPath();
  ctx.moveTo(x - 11 * s, y + bob + 6 * s);
  ctx.lineTo(x + 11 * s, y + bob + 6 * s);
  ctx.lineTo(x + 6 * s, y + bob - 12 * s);
  ctx.lineTo(x - 6 * s, y + bob - 12 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2e6d0';
  ctx.fillRect(x - 8.5 * s, y + bob - 4 * s, 17 * s, 5 * s);
  // Lantern on top, pulsing; the active route buoy burns brighter.
  const pulse = 0.65 + 0.35 * Math.sin(t * 4 + b.phase);
  const glowR = (active ? 46 : 26) * s * pulse;
  const g = ctx.createRadialGradient(x, y + bob - 18 * s, 2, x, y + bob - 18 * s, glowR);
  g.addColorStop(0, `rgba(255,205,110,${active ? 0.85 : 0.5})`);
  g.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y + bob - 18 * s, glowR, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe2a0';
  ctx.beginPath(); ctx.arc(x, y + bob - 18 * s, 5 * s, 0, Math.PI * 2); ctx.fill();
}

// The courier: big foreground character, yellow raincoat, scarf streaming.
function drawCourier(ctx, x, y, s, t, opts){
  const { facing = 1, rowing = 0, walking = 0, carrying = false, alarm = 0 } = opts || {};
  const bob = Math.sin(t * 2.6) * 2.4 * s;
  const lean = rowing * Math.sin(t * 3.4) * 0.14 + walking * 0.06;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(facing * s, s);
  ctx.rotate(lean);
  // Legs (walking) or tucked (rowing).
  ctx.strokeStyle = '#3a4a6a';
  ctx.lineWidth = 9; ctx.lineCap = 'round';
  if (walking > 0){
    const step = Math.sin(t * 9) * 13;
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(step, -2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(-step, -2); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(16, -12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(10, -6); ctx.stroke();
  }
  // Raincoat body, squash on each row stroke.
  const squash = 1 + rowing * Math.sin(t * 3.4) * 0.05 + Math.sin(t * 2.6) * 0.016;
  ctx.scale(1, squash);
  ctx.fillStyle = '#f2b63c';
  ctx.beginPath();
  ctx.moveTo(-17, -30);
  ctx.quadraticCurveTo(-20, -78, -8, -92);
  ctx.quadraticCurveTo(10, -98, 16, -84);
  ctx.quadraticCurveTo(20, -55, 17, -30);
  ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip(); // coat shading: sun side bright, folds dark
  brushField(ctx, -20, -98, 40, 70, 22, 53.1,
    ['#ffd06a', '#e89a28', '#c97f1e'], 0.10, 0.22, 7, 0.8, 0.4);
  ctx.strokeStyle = 'rgba(160,96,20,0.34)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (const fx of [-9, 1, 10]){
    ctx.beginPath(); ctx.moveTo(fx, -88);
    ctx.quadraticCurveTo(fx + 3, -60, fx - 1, -34); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#d99a28';
  ctx.fillRect(-17, -44, 34, 7);
  // Arm reaching to the oar / swinging while walking.
  ctx.strokeStyle = '#e8a832';
  ctx.lineWidth = 10;
  const armA = rowing > 0 ? Math.sin(t * 3.4) * 0.5 : Math.sin(t * 9) * 0.4 * walking;
  ctx.beginPath();
  ctx.moveTo(8, -80);
  ctx.quadraticCurveTo(26, -66 + armA * 18, 34, -48 + armA * 26);
  ctx.stroke();
  ctx.fillStyle = '#e8b48a';
  ctx.beginPath(); ctx.arc(34, -48 + armA * 26, 6, 0, Math.PI * 2); ctx.fill();
  // Parcel on the back.
  if (carrying){
    ctx.fillStyle = '#a8763e';
    ctx.fillRect(-30, -86, 24, 26);
    ctx.strokeStyle = '#7a5426'; ctx.lineWidth = 2.4;
    ctx.strokeRect(-30, -86, 24, 26);
    ctx.beginPath(); ctx.moveTo(-30, -73); ctx.lineTo(-6, -73); ctx.stroke();
  }
  // Head, hood, face: big enough to read expression at thumbnail size —
  // determined eye + brow, open smile, hair tuft, rosy cheek.
  ctx.fillStyle = '#f2c49a';
  ctx.beginPath(); ctx.arc(5, -105, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2b63c';
  ctx.beginPath();
  ctx.arc(0, -108, 19.5, Math.PI * 0.82, Math.PI * 2.02);
  ctx.quadraticCurveTo(18, -98, 12, -90);
  ctx.quadraticCurveTo(-14, -92, -17, -101);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#d99a28'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(2, -106, 16.5, Math.PI * 1.15, Math.PI * 1.95); ctx.stroke();
  // Hair tuft escaping the hood.
  ctx.strokeStyle = '#5a3a26'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(9, -121); ctx.quadraticCurveTo(15, -127, 19, -122); ctx.stroke();
  // Eye with highlight + determined brow.
  ctx.fillStyle = '#2c2c34';
  ctx.beginPath(); ctx.ellipse(alarm > 0.4 ? 10.6 : 13, -106, 2.9, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(14, -107.4, 1.1, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5a3a26'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  if (alarm > 0.4){ ctx.moveTo(8, -110); ctx.lineTo(17.5, -113.5); } // worried brow, glancing back at the surge
  else { ctx.moveTo(8.5, -112.5); ctx.lineTo(17, -110.5); }
  ctx.stroke();
  // Nose + open smile.
  ctx.strokeStyle = '#d99a6a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(19, -102); ctx.quadraticCurveTo(21.5, -99.5, 18.5, -98); ctx.stroke();
  if (alarm > 0.4){ // small tense 'o' mouth + sweat drops flying
    ctx.fillStyle = '#8a4632';
    ctx.beginPath(); ctx.ellipse(15, -96, 3.4, 4.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(170,220,255,0.95)';
    for (let i = 0; i < 3; i++){
      const ph = (t * 1.6 + i * 0.34) % 1;
      ctx.beginPath();
      ctx.arc(-8 - ph * 20, -112 - Math.sin(ph * Math.PI) * 9 + i * 6, 2.6 - ph, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#8a4632';
    ctx.beginPath(); ctx.arc(13.5, -96.5, 5.2, 0.15, Math.PI * 0.85); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(9.6, -97.6, 7.6, 2.2);
  }
  ctx.fillStyle = 'rgba(240,130,100,0.6)';
  ctx.beginPath(); ctx.arc(17, -99, 4.6, 0, Math.PI * 2); ctx.fill();
  // Red scarf streaming behind, wave-animated.
  ctx.fillStyle = '#c94a3a';
  ctx.beginPath();
  ctx.moveTo(-6, -92);
  for (let i = 0; i <= 4; i++){
    ctx.lineTo(-6 - i * 13, -90 + Math.sin(t * 6 - i * 1.2) * 5 + i * 2.4);
  }
  for (let i = 4; i >= 0; i--){
    ctx.lineTo(-6 - i * 13, -82 + Math.sin(t * 6 - i * 1.2) * 5 + i * 2.4);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Lantern rowboat, big in the foreground on the cover.
function drawBoat(ctx, x, y, s, t, facing){
  const bob = Math.sin(t * 2.2) * 3.4 * s;
  const rock = Math.sin(t * 1.8) * 0.022;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(rock);
  ctx.scale(facing * s, s);
  // Wake foam.
  ctx.strokeStyle = 'rgba(255,255,255,0.34)';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 3; i++){
    ctx.globalAlpha = 0.5 - i * 0.14;
    ctx.beginPath();
    ctx.ellipse(-30 - i * 26, 26 + i * 5, 44 + i * 30, 9 + i * 4, 0, Math.PI * 0.15, Math.PI * 0.95);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Lantern light streaking down the water under the bow.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let seg = 0; seg < 4; seg++){
    const ry = 46 + seg * 15;
    const rl = (64 - seg * 11) * (0.72 + 0.28 * Math.sin(t * 3.8 + seg * 2.1));
    ctx.strokeStyle = 'rgba(255,196,110,0.55)';
    ctx.globalAlpha = 0.8 - seg * 0.18;
    ctx.lineWidth = 4.6 - seg * 0.7;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(88 - rl / 2, ry); ctx.lineTo(88 + rl / 2, ry); ctx.stroke();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  // Hull.
  ctx.fillStyle = '#7a4a30';
  ctx.beginPath();
  ctx.moveTo(-118, -6);
  ctx.quadraticCurveTo(-104, 30, -52, 36);
  ctx.lineTo(66, 36);
  ctx.quadraticCurveTo(112, 30, 128, -16);
  ctx.quadraticCurveTo(96, -2, 60, 0);
  ctx.lineTo(-78, 0);
  ctx.quadraticCurveTo(-104, -2, -118, -6);
  ctx.closePath(); ctx.fill();
  ctx.save(); ctx.clip(); // painted wood: grain dabs + sunlit strake
  brushField(ctx, -118, -16, 246, 54, 40, 71.7,
    ['#96603c', '#5f3a24', '#b98a5e', '#7a4a30'], 0.14, 0.30, 13, 0.30, -0.04);
  ctx.strokeStyle = 'rgba(46,28,18,0.5)'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++){
    ctx.beginPath();
    ctx.moveTo(-112, -2 + i * 9);
    ctx.quadraticCurveTo(0, 4 + i * 9 + Math.sin(i * 7) * 2, 116, -6 + i * 8);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#96603c';
  ctx.fillRect(-112, -10, 232, 10);
  ctx.fillStyle = 'rgba(255,220,170,0.5)';
  ctx.fillRect(-112, -10, 232, 2.6);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++){
    ctx.beginPath();
    ctx.moveTo(-104 + i * 8, 8 + i * 9);
    ctx.quadraticCurveTo(0, 16 + i * 9, 108 - i * 10, 6 + i * 8);
    ctx.stroke();
  }
  // Bench + cargo crate + coiled rope.
  ctx.fillStyle = '#a8763e';
  ctx.fillRect(-34, -16, 58, 8);
  ctx.fillStyle = '#b98a4e';
  ctx.fillRect(-96, -34, 36, 30);
  ctx.strokeStyle = '#7a5426'; ctx.lineWidth = 2.4;
  ctx.strokeRect(-96, -34, 36, 30);
  ctx.beginPath();
  ctx.moveTo(-96, -34); ctx.lineTo(-60, -4);
  ctx.moveTo(-60, -34); ctx.lineTo(-96, -4);
  ctx.stroke();
  // Oranges peeking over the crate rim — the delivery itself, visible.
  for (let i = 0; i < 5; i++){
    const ox = -90 + i * 8.6, oy = -36 - (i % 2) * 3.4;
    ctx.fillStyle = i % 2 ? '#f28c28' : '#ffa53c';
    ctx.beginPath(); ctx.arc(ox, oy, 5.6, 0, Math.PI * 2); ctx.fill();
    dab(ctx, ox - 1.8, oy - 2, 2, 1.5, -0.5, '#ffd98a', 0.8);
    ctx.fillStyle = '#4f8a52';
    ctx.beginPath(); ctx.ellipse(ox + 2.6, oy - 5, 3, 1.6, 0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#d9c49a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(74, -8, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(74, -8, 7, 0, Math.PI * 2); ctx.stroke();
  // Lantern mast at the bow, the warm heart of the cover.
  ctx.strokeStyle = '#5a4232'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(104, -8); ctx.lineTo(112, -84); ctx.stroke();
  const swing = Math.sin(t * 2.4) * 6;
  const lx = 112 + swing, ly = -76 + Math.abs(swing) * 0.3;
  const flick = 0.88 + Math.sin(t * 11.3) * 0.07 + Math.sin(t * 23.7) * 0.05;
  const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, 120 * flick);
  g.addColorStop(0, 'rgba(255,214,130,0.95)');
  g.addColorStop(0.35, 'rgba(255,180,90,0.45)');
  g.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(lx, ly, 120 * flick, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a3a44';
  ctx.fillRect(lx - 11, ly - 16, 22, 32);
  ctx.fillStyle = '#ffe2a0';
  ctx.fillRect(lx - 7.5, ly - 12, 15, 24);
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.arc(lx, ly, 5.5 + Math.sin(t * 9) * 0.9, 0, Math.PI * 2); ctx.fill();
  // Oar dipping with the row stroke.
  const dip = Math.sin(t * 3.4);
  ctx.strokeStyle = '#8a5f38'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(28, -52 + dip * 8);
  ctx.lineTo(-52, 16 + dip * 16);
  ctx.stroke();
  ctx.fillStyle = '#a8763e';
  ctx.save();
  ctx.translate(-56, 20 + dip * 16);
  ctx.rotate(0.7 + dip * 0.25);
  ctx.fillRect(-6, -4, 30, 11);
  ctx.restore();
  if (dip > 0.55){
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 6; i++){
      ctx.beginPath();
      ctx.arc(-58 + (i - 3) * 7, 24 + dip * 14 - Math.abs(i - 3) * 3, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawLighthouse(ctx, x, y, s, t, dayT, beamOn){
  // Rock.
  ctx.fillStyle = '#5a5a6e';
  ctx.beginPath();
  ctx.moveTo(x - 90 * s, y + 30 * s);
  ctx.quadraticCurveTo(x - 60 * s, y - 46 * s, x - 18 * s, y - 58 * s);
  ctx.lineTo(x + 34 * s, y - 58 * s);
  ctx.quadraticCurveTo(x + 78 * s, y - 30 * s, x + 96 * s, y + 30 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.ellipse(x, y + 34 * s, 104 * s, 13 * s, 0, 0, Math.PI * 2); ctx.fill();
  // Striped tower.
  const topY = y - 300 * s;
  for (let i = 0; i < 6; i++){
    const ty = y - 58 * s - i * 40 * s;
    const wTop = (34 - i * 2.4) * s, wBot = (36.4 - i * 2.4) * s;
    ctx.fillStyle = i % 2 === 0 ? '#e8e0d0' : '#c94a3a';
    ctx.beginPath();
    ctx.moveTo(x - wBot, ty); ctx.lineTo(x + wBot, ty);
    ctx.lineTo(x + wTop, ty - 40 * s); ctx.lineTo(x - wTop, ty - 40 * s);
    ctx.closePath(); ctx.fill();
  }
  // Gallery + lamp room.
  ctx.fillStyle = '#3a3a44';
  ctx.fillRect(x - 30 * s, topY - 8 * s, 60 * s, 9 * s);
  const lampGlow = beamOn ? 1 : 0.35 + dayT * 0.4;
  const g = ctx.createRadialGradient(x, topY - 26 * s, 4, x, topY - 26 * s, 150 * s);
  g.addColorStop(0, `rgba(255,226,160,${0.9 * lampGlow})`);
  g.addColorStop(1, 'rgba(255,226,160,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, topY - 26 * s, 150 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe2a0';
  ctx.fillRect(x - 17 * s, topY - 44 * s, 34 * s, 36 * s);
  ctx.fillStyle = '#3a3a44';
  ctx.beginPath();
  ctx.moveTo(x - 24 * s, topY - 44 * s);
  ctx.lineTo(x, topY - 72 * s);
  ctx.lineTo(x + 24 * s, topY - 44 * s);
  ctx.closePath(); ctx.fill();
  // Rotating beam at night / storm.
  if (beamOn || dayT > 0.45){
    const ang = Math.sin(t * 0.45) * 0.55 - 0.12;
    ctx.save();
    ctx.translate(x, topY - 26 * s);
    ctx.rotate(ang);
    const bg = ctx.createLinearGradient(0, 0, -640 * s, 0);
    bg.addColorStop(0, 'rgba(255,240,190,0.55)');
    bg.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-640 * s, -86 * s);
    ctx.lineTo(-640 * s, 86 * s);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawFolk(ctx, f, x, y, s, t){
  const bob = Math.sin(t * 2.2 + f.phase) * 1.8 * s;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  ctx.fillStyle = f.color;
  ctx.beginPath();
  ctx.moveTo(-7, 0); ctx.quadraticCurveTo(-8, -26, 0, -30);
  ctx.quadraticCurveTo(8, -26, 7, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c49a';
  ctx.beginPath(); ctx.arc(0, -36, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a3828';
  ctx.beginPath(); ctx.arc(0, -39, 7.5, Math.PI, Math.PI * 2); ctx.fill();
  if (f.wave){
    ctx.strokeStyle = f.color; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    const w = Math.sin(t * 6 + f.phase) * 0.55;
    ctx.beginPath();
    ctx.moveTo(6, -24);
    ctx.lineTo(15 + Math.sin(w) * 5, -38 - Math.cos(w) * 4);
    ctx.stroke();
  }
  ctx.restore();
}

// Far parallax layer: a foggy silhouette town on the horizon, drifting at
// 0.12x camera speed so the mid town and foreground read as nearer planes.
function drawFarTown(ctx, W, H, pal, dayT, t, camX){
  const baseY = H * 0.585;
  for (let layer = 0; layer < 2; layer++){
    const par = 0.07 + layer * 0.09;
    const alpha = layer === 0 ? 0.34 : 0.52;
    const col = dayT < 0.5 ? `rgba(96,54,86,${alpha})` : `rgba(18,28,56,${alpha + 0.18})`;
    ctx.fillStyle = col;
    const span = 150;
    const off = -((camX * par) % span);
    for (let i = -1; i < W / span + 2; i++){
      const seed = Math.abs(Math.sin((i + Math.floor(camX * par / span) + layer * 37) * 12.9898) * 43758.5) % 1;
      const x = off + i * span + seed * 26;
      const w = 74 + seed * 66, hgt = (46 + seed * 88) * (layer ? 1 : 0.78);
      const y = baseY - layer * 4;
      ctx.fillRect(x, y - hgt, w, hgt);
      ctx.beginPath(); // roof
      ctx.moveTo(x - 6, y - hgt);
      ctx.lineTo(x + w / 2, y - hgt - 26 - seed * 26);
      ctx.lineTo(x + w + 6, y - hgt);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = dayT < 0.5 ? 'rgba(255,190,140,0.35)' : 'rgba(160,190,230,0.30)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + w / 2, y - hgt - 26 - seed * 26);
      ctx.lineTo(x + w + 6, y - hgt);
      ctx.stroke();
      ctx.fillStyle = col;
      if (seed > 0.55) ctx.fillRect(x + w * 0.66, y - hgt - 40, 9, 30); // chimney
      if (seed > 0.8){ // distant tower / spire
        ctx.fillRect(x + w * 0.38, y - hgt - 74, 18, 74);
        ctx.beginPath();
        ctx.moveTo(x + w * 0.38 - 4, y - hgt - 74);
        ctx.lineTo(x + w * 0.38 + 9, y - hgt - 108);
        ctx.lineTo(x + w * 0.38 + 22, y - hgt - 74);
        ctx.closePath(); ctx.fill();
      }
      // Pinprick lit windows in the fog.
      ctx.fillStyle = dayT < 0.5 ? 'rgba(255,205,130,0.55)' : 'rgba(255,220,150,0.85)';
      for (let k = 0; k < 5; k++){
        const wx = x + 8 + ((seed * 97 + k * 29) % Math.max(10, w - 16));
        const wy = y - hgt + 10 + ((seed * 61 + k * 23) % Math.max(10, hgt - 18));
        ctx.fillRect(wx, wy, 3.4, 4.6);
      }
      ctx.fillStyle = col;
    }
  }
  // Fog band melting the far town into the water.
  const fog = ctx.createLinearGradient(0, baseY - H * 0.20, 0, baseY + 16);
  fog.addColorStop(0, pal.fog + '0)');
  fog.addColorStop(1, pal.fog + (dayT < 0.5 ? '0.42)' : '0.30)'));
  ctx.fillStyle = fog;
  ctx.fillRect(0, baseY - H * 0.20, W, H * 0.20 + 16);
}

// The surge: a physical wall of tide rolling in from the left, crest
// curling and foaming, swallowing low roofs, carrying debris. Strength
// follows the tide clock; it never reaches the hero at frame centre.
function drawSurge(ctx, W, H, t, tide, dayT){
  const strength = clamp((tide - 0.42) / 0.58, 0, 1);
  if (strength <= 0.03) return;
  const reach = W * (0.19 + strength * 0.15);          // lip x
  const crestY = H * (0.64 - strength * 0.34) + Math.sin(t * 1.7) * 7;
  const body = ctx.createLinearGradient(0, crestY, 0, H);
  body.addColorStop(0, dayT < 0.5 ? 'rgba(86,168,178,0.92)' : 'rgba(38,86,120,0.94)');
  body.addColorStop(0.55, dayT < 0.5 ? 'rgba(46,110,132,0.95)' : 'rgba(22,54,86,0.96)');
  body.addColorStop(1, dayT < 0.5 ? 'rgba(30,80,104,0.97)' : 'rgba(14,38,66,0.97)');
  const traceBody = () => {
    ctx.beginPath();
    ctx.moveTo(-30, H + 10);
    ctx.lineTo(-30, crestY + 26);
    // High flat back, lip hooking right and down, steep falling face.
    ctx.bezierCurveTo(reach * 0.34, crestY - 40, reach * 0.72, crestY - 38, reach * 0.97, crestY + 4);
    ctx.bezierCurveTo(reach * 1.14, crestY + 34, reach * 1.04, crestY + 92, reach * 0.90, crestY + 128);
    ctx.bezierCurveTo(reach * 1.10, crestY + 196, reach * 1.26, H * 0.86, reach * 1.44, H * 0.95);
    ctx.lineTo(reach * 1.60, H + 10);
    ctx.closePath();
  };
  ctx.fillStyle = body;
  traceBody(); ctx.fill();
  // Painterly face (v4): the smooth gradient gets broken into water.
  // Everything clipped to the body so the silhouette/hook stays clean.
  ctx.save(); traceBody(); ctx.clip();
  // Deep/mid/turquoise brush patches sliding with the flow.
  brushField(ctx, -30, crestY - 44, reach * 1.75, H - crestY + 50, 72, 97.3,
    dayT < 0.5 ? ['#1d5068', '#2e7a8c', '#4a9aa4', '#25667e', '#6fb8b4']
               : ['#0c2a44', '#1d4a66', '#2e6a84', '#122f4a'],
    0.05, 0.12, 26, 0.36, -0.55, t * 30);
  brushField(ctx, -30, crestY - 30, reach * 1.5, (H - crestY) * 0.62, 34, 113.9,
    dayT < 0.5 ? ['#8fc8c0', '#6fc4bc', '#b8e0d8'] : ['#4a7a96', '#7aa8bc'],
    0.04, 0.10, 16, 0.42, -0.6, t * 44);
  // Trough shadow pooling under the curl, layered soft strokes.
  for (const [wd, al] of [[40, 0.16], [26, 0.20], [14, 0.24]]){
    ctx.strokeStyle = `rgba(10,44,64,${al})`;
    ctx.lineWidth = wd; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(reach * 0.16, crestY + 92);
    ctx.quadraticCurveTo(reach * 0.66, crestY + 18, reach * 0.94, crestY + 92);
    ctx.stroke();
  }
  // Flow streaks curving down the face, sliding with time.
  ctx.lineCap = 'round';
  for (let i = 0; i < 22; i++){
    const u = hash01(i * 3.41 + 8);
    const ph = (hash01(i * 7.93) + t * 0.055 * (0.6 + hash01(i))) % 1;
    const sx = reach * (0.06 + u * 0.92);
    const sy = crestY + 6 + ph * (H - crestY) * 0.82;
    const len = 34 + hash01(i * 5.7) * 62;
    ctx.strokeStyle = i % 3 ? 'rgba(225,248,246,1)' : 'rgba(14,58,80,1)';
    ctx.globalAlpha = 0.06 + hash01(i * 9.3) * 0.12;
    ctx.lineWidth = 2 + hash01(i * 4.9) * 3.6;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + len * 0.42, sy + len * 0.30, sx + len * 0.78, sy + len * 0.72);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Bubble field, denser and bigger near the lip, thinning down the face.
  for (let i = 0; i < 62; i++){
    const u = Math.pow(hash01(i * 6.17 + 4), 0.72);
    const bx = reach * (0.03 + u * 1.10) + Math.sin(t * 2.6 + i * 2.9) * 4;
    const by = crestY - 8 + Math.pow(hash01(i * 8.41 + 1), 1.35) * (H - crestY) * 0.92
             + Math.cos(t * 3.1 + i * 1.7) * 3;
    if (by > H - 16) continue;
    const r = 0.9 + hash01(i * 4.37) * (1.7 + (1 - u) * 2.6);
    ctx.globalAlpha = 0.06 + hash01(i * 5.91) * 0.18;
    ctx.fillStyle = '#eafaf6';
    ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
    if (r > 2.6){
      ctx.globalAlpha *= 0.9; ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(bx - r * 0.34, by - r * 0.38, r * 0.34, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Foam lace: clustered small rings in broken patches, mostly upper face.
  for (let c = 0; c < 14; c++){
    const cu = Math.pow(hash01(c * 11.3 + 2), 0.8);
    const cx = reach * (0.08 + cu * 1.02);
    const cy = crestY + 14 + Math.pow(hash01(c * 13.7 + 6), 1.5) * (H - crestY) * 0.78;
    const n = 5 + Math.floor(hash01(c * 7.1) * 6);
    for (let k = 0; k < n; k++){
      const a = hash01(c * 31 + k * 3.7) * Math.PI * 2;
      const rr = hash01(c * 17 + k * 5.3) * 30;
      ctx.globalAlpha = 0.13 + hash01(c * 23 + k) * 0.20;
      ctx.fillStyle = '#fffdf4';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rr * 1.5, cy + Math.sin(a) * rr * 0.55,
              1.6 + hash01(c * 41 + k * 2.9) * 3.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // Warm sun kiss on the lip edge (pale moonlight at night).
  brushField(ctx, reach * 0.55, crestY - 34, reach * 0.62, 150, 26, 139.7,
    dayT < 0.5 ? ['#ffc98a', '#ffe2b0'] : ['#c8dcf2'],
    0.05, 0.13, 15, 0.55, -0.7, t * 20);
  ctx.restore();
  // Pale translucent lip edge so the curl reads against the town.
  ctx.strokeStyle = 'rgba(190,235,238,0.55)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(reach * 0.30, crestY - 26);
  ctx.bezierCurveTo(reach * 0.66, crestY - 34, reach * 0.94, crestY - 6, reach * 1.02, crestY + 42);
  ctx.stroke();
  // Inner curl shading + moving current streaks on the face.
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  for (let i = 0; i < 7; i++){
    const yy = crestY + 34 + i * 44 + Math.sin(t * 2.6 + i * 1.8) * 6;
    ctx.lineWidth = 3.2 - i * 0.25;
    ctx.beginPath();
    ctx.moveTo(-10, yy + 26);
    ctx.quadraticCurveTo(reach * 0.55, yy - 14, reach * (0.92 + i * 0.055), yy + 22);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(16,54,74,0.35)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(reach * 0.30, crestY + 66);
  ctx.quadraticCurveTo(reach * 0.72, crestY + 6, reach * 0.92, crestY + 64);
  ctx.stroke();
  // Face texture: foam streaks sliding down, bubbles, deep-water patches.
  for (let i = 0; i < 22; i++){
    const u = (i * 0.618) % 1;
    const fx = reach * (0.08 + u * 0.85) + Math.sin(t * 2.2 + i * 2.7) * 7;
    const fy = crestY + 40 + ((i * 67) % 300) + Math.cos(t * 2.8 + i) * 6;
    if (fy > H - 30) continue;
    ctx.strokeStyle = `rgba(255,252,244,${0.16 + (i % 4) * 0.05})`;
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx - 22, fy);
    ctx.quadraticCurveTo(fx, fy - 7, fx + 26 + (i % 3) * 12, fy + 3);
    ctx.stroke();
  }
  for (let i = 0; i < 26; i++){
    const bx = reach * ((i * 0.381) % 1) + Math.sin(t * 3 + i * 3.1) * 5;
    const by = crestY + 26 + ((i * 89) % 340);
    if (by > H - 24) continue;
    ctx.fillStyle = `rgba(220,245,248,${0.20 + (i % 3) * 0.10})`;
    ctx.beginPath(); ctx.arc(bx, by, 2.4 + (i % 4) * 1.3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(14,60,86,0.20)';
  for (let i = 0; i < 5; i++){
    ctx.beginPath();
    ctx.ellipse(reach * (0.16 + i * 0.17), crestY + 120 + i * 62, reach * 0.20, 26, -0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  // Foam lip: irregular boiling masses — shadowed underside, bright top,
  // satellite bubbles, teal speckle breaking the cartoon-white chain.
  for (let i = 0; i < 26; i++){
    const u = i / 25;
    const fx = lerp(-16, reach * 1.04, u) + Math.sin(t * 3.1 + i * 2.2) * 5;
    const fy = crestY - 24 + Math.sin(u * Math.PI * 0.9) * -12 + Math.pow(u, 3) * 118 + Math.cos(t * 4.3 + i * 1.7) * 5;
    const r = (9 + hash01(i * 7.7) * 9 + u * 9) * (0.55 + strength * 0.6);
    const rot = (hash01(i * 3.3) - 0.5) * 0.9;
    dab(ctx, fx + r * 0.16, fy + r * 0.42, r * 1.06, r * 0.72, rot, '#7fb8bc', 0.55 - u * 0.14);
    dab(ctx, fx, fy, r * 1.12, r * (0.72 + hash01(i * 5.1) * 0.3), rot, '#fffcf2', 0.94 - u * 0.16);
    dab(ctx, fx - r * 0.3, fy - r * 0.34, r * 0.55, r * 0.36, rot, '#ffffff', 0.95);
    dab(ctx, fx + r * 0.78, fy + r * 0.5, r * 0.6, r * 0.44, rot, '#f4fbf2', 0.88 - u * 0.15);
    for (let k = 0; k < 4; k++){
      const a = hash01(i * 19 + k * 7.3) * Math.PI * 2;
      dab(ctx, fx + Math.cos(a) * r * 0.95, fy + Math.sin(a) * r * 0.62,
          1.6 + hash01(i * 29 + k) * 3.2, 1.4 + hash01(i * 37 + k) * 2.4, 0,
          k % 2 ? '#dff4ec' : '#9fd0cc', 0.5);
    }
  }
  // Mist hanging off the crest.
  brushField(ctx, reach * 0.3, crestY - 66, reach * 0.95, 84, 12, 151.3,
    ['#ffffff', '#e8f6f2'], 0.05, 0.13, 30, 0.5, -0.2, t * 26);
  // Spray bursting off the lip.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 30; i++){
    const ph = (t * 0.9 + i * 0.137) % 1;
    const sx = reach * (0.55 + (i % 7) * 0.075) + ph * 130;
    const sy = crestY - 6 - Math.sin(ph * Math.PI) * (46 + (i % 5) * 13);
    ctx.globalAlpha = (1 - ph) * 0.8;
    ctx.beginPath(); ctx.arc(sx, sy, 2.2 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Foam fingers racing right across the street-water toward the hero.
  for (let f = 0; f < 4; f++){
    const fy = H * (0.80 + f * 0.055) + Math.sin(t * 2.2 + f * 2) * 5;
    const len = reach * (0.95 + f * 0.30) + Math.sin(t * 1.9 + f) * 22;
    ctx.strokeStyle = `rgba(255,252,244,${0.38 - f * 0.07})`;
    ctx.lineWidth = 6 - f;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(reach * 0.7, fy);
    ctx.quadraticCurveTo(reach + len * 0.4, fy - 9, reach + len * 0.72, fy + 3);
    ctx.stroke();
    for (let i = 0; i < 4; i++){
      ctx.fillStyle = 'rgba(255,252,244,0.55)';
      ctx.beginPath();
      ctx.arc(reach * 0.8 + i * len * 0.11 + Math.sin(t * 3 + i + f) * 6, fy + Math.cos(i * 2.4 + t * 2) * 6, 5.5 - f * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Debris riding the surge: chair, crate, barrel, umbrella, plank.
  const debris = [
    { u: 0.30, dy: 150, kind: 'chair' }, { u: 0.56, dy: 205, kind: 'crate' },
    { u: 0.82, dy: 168, kind: 'barrel' }, { u: 0.42, dy: 268, kind: 'umbrella' },
    { u: 1.04, dy: 252, kind: 'plank' }, { u: 0.68, dy: 322, kind: 'crate' },
  ];
  for (const d of debris){
    const dx = reach * d.u + Math.sin(t * 1.6 + d.dy) * 9;
    const dy = crestY + d.dy + Math.sin(t * 2.8 + d.u * 9) * 7;
    ctx.save(); ctx.translate(dx, dy); ctx.rotate(Math.sin(t * 1.9 + d.dy) * 0.30);
    if (d.kind === 'chair'){
      ctx.strokeStyle = '#6e4a2c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-13, 12); ctx.lineTo(-13, -20); ctx.moveTo(13, 12); ctx.lineTo(13, -4);
      ctx.moveTo(-13, -4); ctx.lineTo(13, -4); ctx.moveTo(-13, -20); ctx.lineTo(13, -20);
      ctx.stroke();
    } else if (d.kind === 'crate'){
      ctx.fillStyle = '#b98a4e'; ctx.fillRect(-17, -14, 34, 28);
      ctx.strokeStyle = '#7a5426'; ctx.lineWidth = 3; ctx.strokeRect(-17, -14, 34, 28);
      ctx.beginPath(); ctx.moveTo(-17, -14); ctx.lineTo(17, 14); ctx.moveTo(17, -14); ctx.lineTo(-17, 14); ctx.stroke();
    } else if (d.kind === 'barrel'){
      ctx.fillStyle = '#8a5f38';
      ctx.beginPath(); ctx.ellipse(0, 0, 15, 19, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#5a4232'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(-15, -8); ctx.lineTo(15, -8); ctx.moveTo(-15, 8); ctx.lineTo(15, 8); ctx.stroke();
    } else if (d.kind === 'umbrella'){
      ctx.fillStyle = '#c94a6a';
      ctx.beginPath(); ctx.arc(0, 2, 26, Math.PI, Math.PI * 2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5a4232'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(4, 26); ctx.stroke();
    } else {
      ctx.fillStyle = '#a8763e'; ctx.fillRect(-30, -5, 60, 10);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(-30, 1, 60, 3);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(dx, dy + 17, 30, 7, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // Birds bursting away from the crest.
  ctx.strokeStyle = 'rgba(44,26,44,0.9)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++){
    const ph = (t * 0.16 + i * 0.143) % 1;
    const bx = reach * 0.7 + ph * W * 0.42;
    const by = crestY - 30 - ph * 150 + Math.sin(t * 3 + i * 2) * 9 + (i % 3) * 17;
    const flap = Math.sin(t * 11 + i * 2.4) * 6;
    const s = 1.15 - ph * 0.4;
    ctx.beginPath();
    ctx.moveTo(bx - 13 * s, by + flap);
    ctx.quadraticCurveTo(bx - 4 * s, by - 5 * s, bx, by);
    ctx.quadraticCurveTo(bx + 4 * s, by - 5 * s, bx + 13 * s, by + flap);
    ctx.stroke();
  }
}

// Foreground plane: dark near roofs + tree canopy cropping the frame edges,
// parallaxing fastest. Corners only — the subject stays clear.
function drawForeground(ctx, W, H, t, camX, dayT){
  const dark = dayT < 0.5 ? 'rgba(43,30,52,0.92)' : 'rgba(10,16,32,0.95)';
  const dark2 = dayT < 0.5 ? 'rgba(64,40,58,0.95)' : 'rgba(16,24,46,0.95)';
  const off = ((camX * 0.22) % 90 + 90) % 90;
  // Bottom-left near roof.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(-40, H + 10); ctx.lineTo(-40, H - 44);
  ctx.lineTo(150 - off * 0.4, H - 102); ctx.lineTo(300 - off * 0.4, H - 40);
  ctx.lineTo(340 - off * 0.4, H + 10); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,130,0.35)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-40, H - 44); ctx.lineTo(150 - off * 0.4, H - 102); ctx.lineTo(300 - off * 0.4, H - 40); ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-40, H + 10); ctx.lineTo(-40, H - 44);
  ctx.lineTo(150 - off * 0.4, H - 102); ctx.lineTo(300 - off * 0.4, H - 40);
  ctx.lineTo(340 - off * 0.4, H + 10); ctx.closePath(); ctx.clip();
  brushField(ctx, -40, H - 110, 380, 120, 16, 163.9,
    ['#5a3a52', '#2c1e38', '#7a4a4a'], 0.08, 0.20, 20, 0.5, -0.3);
  ctx.restore();
  // Bottom-right near roof + chimney with smoke.
  ctx.fillStyle = dark2;
  ctx.beginPath();
  ctx.moveTo(W + 40, H + 10); ctx.lineTo(W + 40, H - 64);
  ctx.lineTo(W - 170 + off * 0.4, H - 124); ctx.lineTo(W - 330 + off * 0.4, H - 52);
  ctx.lineTo(W - 370 + off * 0.4, H + 10); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,130,0.30)';
  ctx.beginPath(); ctx.moveTo(W + 40, H - 64); ctx.lineTo(W - 170 + off * 0.4, H - 124); ctx.lineTo(W - 330 + off * 0.4, H - 52); ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(W + 40, H + 10); ctx.lineTo(W + 40, H - 64);
  ctx.lineTo(W - 170 + off * 0.4, H - 124); ctx.lineTo(W - 330 + off * 0.4, H - 52);
  ctx.lineTo(W - 370 + off * 0.4, H + 10); ctx.closePath(); ctx.clip();
  brushField(ctx, W - 370, H - 132, 410, 142, 16, 179.1,
    ['#6a4258', '#33223e', '#8a5a4a'], 0.08, 0.20, 20, 0.5, 0.3);
  ctx.restore();
  const chx = W - 128 + off * 0.4, chy = H - 108;
  ctx.fillStyle = dark; ctx.fillRect(chx, chy - 44, 26, 52);
  for (let i = 0; i < 4; i++){
    const pt = (t * 0.30 + i * 0.25) % 1;
    ctx.fillStyle = `rgba(240,232,228,${0.30 * (1 - pt)})`;
    ctx.beginPath(); ctx.arc(chx + 13 + pt * 52, chy - 52 - pt * 58, 7 + pt * 17, 0, Math.PI * 2); ctx.fill();
  }
  // Lit window in the near roof, warm against the silhouette.
  ctx.fillStyle = 'rgba(255,205,130,0.95)';
  ctx.fillRect(W - 236 + off * 0.4, H - 66, 21, 27);
  ctx.strokeStyle = 'rgba(30,20,30,0.9)'; ctx.lineWidth = 2.4;
  ctx.strokeRect(W - 236 + off * 0.4, H - 66, 21, 27);
  ctx.beginPath();
  ctx.moveTo(W - 225.5 + off * 0.4, H - 66); ctx.lineTo(W - 225.5 + off * 0.4, H - 39);
  ctx.stroke();
  // Tree canopy cropping top corners, leaves swaying.
  for (const side of [0, 1]){
    const bx = side ? W + 30 : -30;
    for (let i = 0; i < 9; i++){
      const sway = Math.sin(t * 1.5 + i * 1.3 + side * 4) * 5;
      const cx = bx + (side ? -1 : 1) * (i % 4) * 44 + sway;
      const cy = -26 + Math.floor(i / 4) * 42 + Math.cos(t * 1.2 + i) * 4;
      ctx.fillStyle = i % 2 ? dark : (dayT < 0.5 ? 'rgba(38,58,52,0.92)' : 'rgba(12,26,34,0.95)');
      ctx.beginPath(); ctx.arc(cx, cy, 44 - (i % 3) * 8, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// A neighbour's little boat: hull, rower, lantern — the town is inhabited.
function drawNpcBoat(ctx, x, y, s, t, facing, coat){
  const bob = Math.sin(t * 2.1 + x * 0.01) * 3 * s;
  ctx.save(); ctx.translate(x, y + bob); ctx.scale(facing * s, s);
  ctx.rotate(Math.sin(t * 1.7 + x * 0.01) * 0.03);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.ellipse(-16, 17, 52, 8, 0, Math.PI * 0.1, Math.PI * 0.95); ctx.stroke();
  ctx.fillStyle = '#6e4a2c';
  ctx.beginPath();
  ctx.moveTo(-62, -4); ctx.quadraticCurveTo(-50, 16, -22, 19);
  ctx.lineTo(38, 19); ctx.quadraticCurveTo(62, 14, 70, -10);
  ctx.quadraticCurveTo(40, 0, -40, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8a5f38'; ctx.fillRect(-58, -8, 122, 7);
  // Rower leaning into the stroke.
  const lean = Math.sin(t * 3.1 + x * 0.02) * 0.16;
  ctx.save(); ctx.translate(-4, -6); ctx.rotate(lean);
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-11, 0); ctx.quadraticCurveTo(-13, -34, -4, -42);
  ctx.quadraticCurveTo(9, -44, 11, -30); ctx.quadraticCurveTo(12, -12, 10, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c49a';
  ctx.beginPath(); ctx.arc(3, -50, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a3828';
  ctx.beginPath(); ctx.arc(1, -53, 9.5, Math.PI * 0.9, Math.PI * 2.05); ctx.fill();
  ctx.strokeStyle = coat; ctx.lineWidth = 6.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(6, -34); ctx.quadraticCurveTo(20, -24, 27, -12 + Math.sin(t * 3.1 + x * 0.02) * 7); ctx.stroke();
  ctx.restore();
  // Oar + splash.
  const dip = Math.sin(t * 3.1 + x * 0.02);
  ctx.strokeStyle = '#8a5f38'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(22, -18 + dip * 5); ctx.lineTo(-30, 14 + dip * 9); ctx.stroke();
  if (dip > 0.5){
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 5; i++){
      ctx.beginPath(); ctx.arc(-33 + (i - 2) * 6, 16 + dip * 8 - Math.abs(i - 2) * 2.6, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Bow lantern.
  ctx.strokeStyle = '#5a4232'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(56, -6); ctx.lineTo(61, -42); ctx.stroke();
  const flick = 0.85 + Math.sin(t * 11 + x) * 0.15;
  const g = ctx.createRadialGradient(61, -38, 2, 61, -38, 52 * flick);
  g.addColorStop(0, 'rgba(255,214,130,0.9)'); g.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(61, -38, 52 * flick, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe2a0'; ctx.fillRect(56.5, -45, 9, 14);
  ctx.restore();
}
