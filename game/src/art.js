'use strict';
// TIDELINE art: layered sunset watercolor. One light direction (low sun,
// upper right), fog-by-depth, animated water, swaying town. Everything
// drawn procedurally on canvas; no image assets.

function lerp(a, b, t){ return a + (b - a) * t; }
function clamp(v, lo, hi){ return v < lo ? lo : v > hi ? hi : v; }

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
    fog:    mix('rgba(242,166,90,', 'rgba(49,73,126,'),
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
    const len = 14 + row * 90 * (0.5 + 0.5 * Math.sin(i * 7.3 + t * 2.6));
    ctx.strokeStyle = pal.glint;
    ctx.globalAlpha = 0.10 + row * 0.30;
    ctx.lineWidth = 1.6 + row * 2.6;
    ctx.beginPath(); ctx.moveTo(cx - len / 2, y); ctx.lineTo(cx + len / 2, y); ctx.stroke();
  }
  ctx.restore();
  // Wavelets scrolling with the camera, denser near the bottom.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 70; i++){
    const wx = ((i * 211.7 - camX * 0.92) % (W + 160) + W + 160) % (W + 160) - 80;
    const wy = horizon + 14 + ((i * 61.3 - camY * 0.4) % (H - horizon - 20) + H) % (H - horizon - 20);
    const wlen = 16 + (i % 5) * 9 + Math.sin(t * 2 + i) * 5;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + wlen / 2, wy - 3.5, wx + wlen, wy);
    ctx.stroke();
  }
  // Rising tide: rolling surge bands with white foam crests, stronger and
  // higher the fuller the tide — the street level is visibly being eaten.
  for (let band = 0; band < 3; band++){
    const by = horizon + 26 + band * 52 + Math.sin(t * 1.6 + band * 2.1) * 7 - tide * 30;
    ctx.strokeStyle = `rgba(255,255,255,${0.28 + tide * 0.4 - band * 0.08})`;
    ctx.lineWidth = 3.4 - band * 0.7;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 26){
      const yy = by + Math.sin(x * 0.016 + t * 2.6 + band * 1.7) * (6 + tide * 7);
      x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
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
  // Reflection smear under the house.
  ctx.save();
  ctx.globalAlpha = 0.20;
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.ellipse(x, baseY + 16 * s + Math.sin(t * 2 + h.sway) * 2, w * 0.52, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Walls (front + side for oblique depth).
  ctx.fillStyle = shade(h.wall, -18);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y - hh); ctx.lineTo(x + w / 2 + d * 0.42, y - hh - d * 0.30);
  ctx.lineTo(x + w / 2 + d * 0.42, baseY - d * 0.30); ctx.lineTo(x + w / 2, baseY);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = h.wall;
  ctx.fillRect(x - w / 2, y - hh, w, hh + d * 0.4);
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
      const litWin = h.lit && (i + r) % 2 === 0;
      ctx.fillStyle = litWin
        ? (dayT > 0.4 ? '#ffd98a' : '#f7c873')
        : 'rgba(40,50,70,0.75)';
      ctx.fillRect(wx, wy, 12 * s, 15 * s);
      ctx.strokeStyle = 'rgba(90,60,40,0.8)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(wx, wy, 12 * s, 15 * s);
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
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 5 * s, y - hh + 3 * s);
  ctx.lineTo(x, y - hh - roofH);
  ctx.lineTo(x + w / 2 + 5 * s, y - hh + 3 * s);
  ctx.closePath(); ctx.fill();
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
  const { facing = 1, rowing = 0, walking = 0, carrying = false } = opts || {};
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
  const squash = 1 + rowing * Math.sin(t * 3.4) * 0.05;
  ctx.scale(1, squash);
  ctx.fillStyle = '#f2b63c';
  ctx.beginPath();
  ctx.moveTo(-17, -30);
  ctx.quadraticCurveTo(-20, -78, -8, -92);
  ctx.quadraticCurveTo(10, -98, 16, -84);
  ctx.quadraticCurveTo(20, -55, 17, -30);
  ctx.closePath(); ctx.fill();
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
  ctx.beginPath(); ctx.moveTo(12, -119); ctx.quadraticCurveTo(20, -124, 23, -117); ctx.stroke();
  // Eye with highlight + determined brow.
  ctx.fillStyle = '#2c2c34';
  ctx.beginPath(); ctx.ellipse(13, -106, 2.9, 3.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(14, -107.4, 1.1, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5a3a26'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(8.5, -112.5); ctx.lineTo(17, -110.5); ctx.stroke();
  // Nose + open smile.
  ctx.strokeStyle = '#d99a6a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(19, -102); ctx.quadraticCurveTo(21.5, -99.5, 18.5, -98); ctx.stroke();
  ctx.fillStyle = '#8a4632';
  ctx.beginPath(); ctx.arc(13.5, -96.5, 5.2, 0.15, Math.PI * 0.85); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(9.6, -97.6, 7.6, 2.2);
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
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++){
    ctx.globalAlpha = 0.5 - i * 0.14;
    ctx.beginPath();
    ctx.ellipse(-30 - i * 26, 26 + i * 5, 44 + i * 30, 9 + i * 4, 0, Math.PI * 0.15, Math.PI * 0.95);
    ctx.stroke();
  }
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
  ctx.fillStyle = '#96603c';
  ctx.fillRect(-112, -10, 232, 10);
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
  ctx.strokeStyle = '#d9c49a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(74, -8, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(74, -8, 7, 0, Math.PI * 2); ctx.stroke();
  // Lantern mast at the bow, the warm heart of the cover.
  ctx.strokeStyle = '#5a4232'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(104, -8); ctx.lineTo(112, -84); ctx.stroke();
  const swing = Math.sin(t * 2.4) * 6;
  const lx = 112 + swing, ly = -76 + Math.abs(swing) * 0.3;
  const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, 120);
  g.addColorStop(0, 'rgba(255,214,130,0.95)');
  g.addColorStop(0.35, 'rgba(255,180,90,0.45)');
  g.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(lx, ly, 120, 0, Math.PI * 2); ctx.fill();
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
