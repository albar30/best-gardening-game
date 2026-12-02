// render.js — draws the garden on canvas: beds, soil, plants at every
// growth stage, weeds, moisture, compost, weather and little particles.
// Nothing here changes game state; it only paints what state.js holds.

import { COLS, ROWS } from './state.js';
import { cropById, growthStage } from './crops.js';

const BED_GAP = 14;

/** Layout of the bed grid inside the canvas. */
export function bedLayout(width, height) {
  const padX = 26;
  const padTop = 64;
  const padBottom = 30;
  const gridW = width - padX * 2;
  const gridH = height - padTop - padBottom;
  const bw = (gridW - BED_GAP * (COLS - 1)) / COLS;
  const bh = (gridH - BED_GAP * (ROWS - 1)) / ROWS;
  return { x: padX, y: padTop, bw, bh };
}

export function bedAt(layout, index) {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  return {
    x: layout.x + col * (layout.bw + BED_GAP),
    y: layout.y + row * (layout.bh + BED_GAP),
    w: layout.bw,
    h: layout.bh,
  };
}

/** Which bed, if any, a canvas point sits on. */
export function bedFromPoint(layout, px, py) {
  for (let i = 0; i < COLS * ROWS; i++) {
    const b = bedAt(layout, i);
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return i;
  }
  return -1;
}

/** A tiny particle system for water drops, sparkles and coin pops. */
export function createParticles() {
  return [];
}

export function spawnWater(particles, x, y) {
  for (let i = 0; i < 14; i++) {
    particles.push({
      kind: 'drop', x: x - 14 + Math.random() * 28, y: y - 6,
      vx: -12 + Math.random() * 24, vy: 40 + Math.random() * 50,
      life: 0.55, max: 0.55, color: '#5aa9e6',
    });
  }
}

export function spawnSparkle(particles, x, y) {
  for (let i = 0; i < 8; i++) {
    particles.push({
      kind: 'star', x: x - 20 + Math.random() * 40, y: y - 30 + Math.random() * 30,
      vx: -8 + Math.random() * 16, vy: -18 - Math.random() * 20,
      life: 0.8, max: 0.8, color: '#ffd94d',
    });
  }
}

export function spawnCoinPop(particles, x, y) {
  for (let i = 0; i < 6; i++) {
    particles.push({
      kind: 'coin', x, y: y - 10,
      vx: -30 + Math.random() * 60, vy: -60 - Math.random() * 40,
      life: 0.7, max: 0.7, color: '#f2c230',
    });
  }
}

function drawParticles(ctx, particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind !== 'drop') p.vy += 140 * dt;
    const a = Math.max(0, p.life / p.max);
    ctx.globalAlpha = a;
    ctx.fillStyle = p.color;
    if (p.kind === 'drop') {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 2.5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'star') {
      ctx.font = '12px sans-serif';
      ctx.fillText('✦', p.x, p.y);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a6d00';
      ctx.font = 'bold 8px sans-serif';
      ctx.fillText('¢', p.x - 2.5, p.y + 3);
    }
  }
  ctx.globalAlpha = 1;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawLeaf(ctx, x, y, size, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -size / 2, size * 0.32, size / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draw one plant at a growth stage, rooted at (x, soilY). */
function drawPlant(ctx, crop, stage, x, soilY, scale, t) {
  const s = scale;
  const sway = Math.sin(t * 1.6 + x * 0.05) * 1.5;
  ctx.save();
  ctx.translate(x + sway, soilY);
  if (stage === 0) {
    drawLeaf(ctx, -4 * s, -4 * s, 12 * s, -0.5, crop.leaf);
    drawLeaf(ctx, 4 * s, -4 * s, 12 * s, 0.5, crop.leaf);
    ctx.fillStyle = '#7a5a3a';
    ctx.beginPath();
    ctx.arc(0, -2 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (stage === 1) {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(2 * s, -16 * s, 0, -26 * s);
    ctx.stroke();
    drawLeaf(ctx, -6 * s, -12 * s, 14 * s, -0.7, crop.leaf);
    drawLeaf(ctx, 6 * s, -16 * s, 14 * s, 0.7, crop.leaf);
    drawLeaf(ctx, 0, -24 * s, 12 * s, -0.1, crop.leaf);
  } else if (stage === 2) {
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3.5 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(3 * s, -20 * s, 0, -36 * s);
    ctx.stroke();
    drawLeaf(ctx, -9 * s, -16 * s, 16 * s, -0.8, crop.leaf);
    drawLeaf(ctx, 9 * s, -20 * s, 16 * s, 0.8, crop.leaf);
    drawLeaf(ctx, -6 * s, -30 * s, 14 * s, -0.5, crop.leaf);
    drawLeaf(ctx, 6 * s, -32 * s, 14 * s, 0.5, crop.leaf);
    ctx.fillStyle = crop.fruit;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(0, -38 * s, 4.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else {
    drawRipe(ctx, crop, s, t);
  }
  ctx.restore();
}

/** The ripe plant: fruit in the crop's own shape and colour. */
function drawRipe(ctx, crop, s, t) {
  const bob = Math.sin(t * 2.4) * 1.2;
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(4 * s, -22 * s, 0, -40 * s);
  ctx.stroke();
  drawLeaf(ctx, -11 * s, -18 * s, 18 * s, -0.8, crop.leaf);
  drawLeaf(ctx, 11 * s, -22 * s, 18 * s, 0.8, crop.leaf);
  drawLeaf(ctx, 0, -34 * s, 15 * s, 0, crop.leaf);
  ctx.fillStyle = crop.fruit;
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1;
  if (crop.shape === 'root') {
    ctx.beginPath();
    ctx.ellipse(0, -6 * s + bob, 10 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(-3 * s, -10 * s + bob, 3 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (crop.shape === 'stalk') {
    ctx.fillStyle = crop.fruit;
    roundRect(ctx, -5 * s, -52 * s + bob, 10 * s, 52 * s, 5 * s);
    ctx.fill();
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(0, -52 * s + bob);
    ctx.lineTo(0, -62 * s + bob);
    ctx.stroke();
  } else if (crop.shape === 'pods') {
    for (const dx of [-8, 0, 8]) {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.ellipse(dx * s, -34 * s + bob + Math.abs(dx) * 0.4 * s, 5 * s, 11 * s, dx * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (crop.shape === 'round') {
    ctx.beginPath();
    ctx.ellipse(0, -14 * s + bob, 17 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.moveTo(0, -28 * s + bob);
    ctx.quadraticCurveTo(3 * s, -36 * s, 8 * s, -38 * s);
    ctx.stroke();
  } else if (crop.shape === 'reed') {
    for (const dx of [-10, -3, 4, 11]) {
      ctx.strokeStyle = crop.leaf;
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.moveTo(dx * s, 0);
      ctx.quadraticCurveTo(dx * s + 2, -30 * s, dx * s, -52 * s + bob);
      ctx.stroke();
      ctx.fillStyle = crop.fruit;
      ctx.beginPath();
      ctx.arc(dx * s, -54 * s + bob, 4 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Golden shimmer on anything ripe.
  ctx.fillStyle = '#ffd94d';
  ctx.font = `${11 * s}px sans-serif`;
  ctx.fillText('✦', -16 * s, -44 * s + bob);
  ctx.fillText('✦', 12 * s, -30 * s + bob);
}

function drawWeed(ctx, x, soilY, s, t) {
  const sway = Math.sin(t * 2 + x) * 2;
  ctx.save();
  ctx.translate(x + sway, soilY);
  ctx.strokeStyle = '#5d7d46';
  ctx.lineWidth = 2.5 * s;
  for (const a of [-0.6, -0.2, 0.2, 0.6]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(a * 18 * s, -14 * s, a * 26 * s, -26 * s);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBed(ctx, bed, rect, t, hovered) {
  const { x, y, w, h } = rect;
  // Wooden frame.
  ctx.fillStyle = '#8a6b45';
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 10);
  ctx.fill();
  // Soil: darker and cracked when parched, rich dark when wet.
  const soil = bed.moisture === 0 ? '#9a7a52' : bed.moisture === 3 ? '#5f4128' : '#7d5c38';
  ctx.fillStyle = soil;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  // Furrow lines.
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    const fy = y + (h / 4) * i;
    ctx.beginPath();
    ctx.moveTo(x + 8, fy);
    ctx.lineTo(x + w - 8, fy);
    ctx.stroke();
  }
  // Compost ring.
  if (bed.compost > 0) {
    ctx.strokeStyle = bed.compost === 2 ? '#e8b64c' : '#b98d4f';
    ctx.lineWidth = bed.compost === 2 ? 4 : 2.5;
    ctx.setLineDash([6, 4]);
    roundRect(ctx, x + 4, y + 4, w - 8, h - 8, 6);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // The plant, or a weed, or nothing yet.
  const cx = x + w / 2;
  const soilY = y + h - 16;
  if (bed.weed) {
    drawWeed(ctx, cx, soilY, 1, t);
  } else if (bed.crop) {
    const crop = cropById(bed.crop);
    const stage = growthStage(crop, bed.grown);
    drawPlant(ctx, crop, stage, cx, soilY, 1.9, t);
    if (stage === 3) {
      ctx.fillStyle = '#fff8d6';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('READY!', cx, y + 16);
      ctx.textAlign = 'left';
    } else if (bed.moisture === 0) {
      // A thirsty leaf flag on a dry bed.
      ctx.fillStyle = '#ffd94d';
      ctx.font = '13px sans-serif';
      ctx.fillText('💧?', x + 8, y + 16);
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('empty bed', cx, y + h / 2 + 5);
    ctx.textAlign = 'left';
  }
  // Moisture pips along the bottom edge.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < bed.moisture ? '#5aa9e6' : 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(x + 14 + i * 14, y + h - 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Growth progress bar when planted and not yet ripe.
  if (bed.crop) {
    const crop = cropById(bed.crop);
    const frac = Math.min(1, bed.grown / crop.days);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    roundRect(ctx, x + w - 62, y + h - 13, 54, 6, 3);
    ctx.fill();
    ctx.fillStyle = '#8fd07a';
    roundRect(ctx, x + w - 62, y + h - 13, 54 * frac, 6, 3);
    ctx.fill();
  }
  if (hovered) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5;
    roundRect(ctx, x - 1, y - 1, w + 2, h + 2, 9);
    ctx.stroke();
  }
}

/** A watering can drawn at the cursor when that tool is in hand. */
function drawWateringCan(ctx, mx, my) {
  ctx.save();
  ctx.translate(mx, my);
  ctx.fillStyle = '#5b8dd9';
  roundRect(ctx, -14, -10, 26, 18, 5);
  ctx.fill();
  ctx.strokeStyle = '#3d6cb0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(12, -4);
  ctx.lineTo(26, 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-14, -6);
  ctx.quadraticCurveTo(-26, -8, -24, 4);
  ctx.stroke();
  ctx.fillStyle = '#7fb3e8';
  ctx.beginPath();
  ctx.arc(27, 5, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5aa9e6';
  for (const [dx, dy] of [[24, 12], [29, 14], [27, 18]]) {
    ctx.beginPath();
    ctx.ellipse(dx, dy, 2, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Paint the whole garden. mouse: {x, y} in canvas pixels, or null. */
export function drawGarden(ctx, state, layout, mouse, particles, dt, t) {
  const { width, height } = ctx.canvas;
  // Sky-to-grass backdrop.
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  if (state.weather === 'Rainy') {
    sky.addColorStop(0, '#8fa8b8');
    sky.addColorStop(0.5, '#7d9a6a');
    sky.addColorStop(1, '#6b8f57');
  } else if (state.weather === 'Overcast') {
    sky.addColorStop(0, '#b8c4c9');
    sky.addColorStop(0.5, '#8aa578');
    sky.addColorStop(1, '#7ba365');
  } else {
    sky.addColorStop(0, '#bfe3f2');
    sky.addColorStop(0.45, '#a8d08a');
    sky.addColorStop(1, '#8fbf6e');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  // Sun or cloud.
  if (state.weather === 'Sunny') {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(width - 60, 34, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,77,0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(width - 60, 34, 30, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [cx, cy, r] of [[70, 30, 18], [95, 26, 22], [120, 32, 16], [width - 110, 28, 20], [width - 80, 24, 24]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Rain streaks.
  if (state.weather === 'Rainy') {
    ctx.strokeStyle = 'rgba(180,210,235,0.7)';
    ctx.lineWidth = 1.5;
    const off = (t * 240) % 26;
    for (let x = -20; x < width; x += 26) {
      for (let y = -26; y < height; y += 52) {
        ctx.beginPath();
        ctx.moveTo(x + ((y + off) % 52) * 0.2, y + off);
        ctx.lineTo(x + ((y + off) % 52) * 0.2 - 4, y + off + 12);
        ctx.stroke();
      }
    }
  }
  // Garden title on the canvas.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText('🌱 Meadow & Furrow — your garden', 26, 30);
  ctx.font = '13px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  const weatherTip = state.weather === 'Rainy'
    ? 'Rain waters every bed for free today!'
    : state.weather === 'Overcast'
      ? 'Overcast — soil dries a little slower.'
      : 'Sunny — keep the soil watered.';
  ctx.fillText(weatherTip, 26, 50);

  const hovered = mouse ? bedFromPoint(layout, mouse.x, mouse.y) : -1;
  for (let i = 0; i < COLS * ROWS; i++) {
    drawBed(ctx, state.beds[i], bedAt(layout, i), t, i === hovered);
  }
  drawParticles(ctx, particles, dt);
  if (mouse && state.selectedTool === 'water' && state.screen === 'play') {
    drawWateringCan(ctx, mouse.x, mouse.y);
  }
}
