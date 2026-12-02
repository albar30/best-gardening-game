// main.js — boots Meadow & Furrow: wires the DOM panels to the garden state,
// runs the canvas loop, and handles mouse and keyboard input.

import { CROPS, SEASON_DAYS, cropById, seasonOf, dayInSeason } from './crops.js';
import {
  newGame, seasonGoal, seasonName, plantSeed, waterBed, compostBed,
  harvestBed, buySeed, buyCompost, sleep, useToolOnBed, say,
} from './state.js';
import { bedLayout, bedAt, bedFromPoint, drawGarden, createParticles, spawnWater, spawnSparkle, spawnCoinPop } from './render.js';
import { sfx, setMuted } from './audio.js';
import { shotState } from './shots.js';

const params = new URLSearchParams(location.search);
const state = params.has('shot') ? shotState(params) : newGame();
const particles = createParticles();

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const TOOLS = [
  { id: 'plant', icon: '🌱', name: 'Trowel', hint: 'Plant seed' },
  { id: 'water', icon: '💧', name: 'Watering Can', hint: 'Water a bed' },
  { id: 'harvest', icon: '🧺', name: 'Basket', hint: 'Harvest ripe crops' },
  { id: 'compost', icon: '🟤', name: 'Compost', hint: 'Feed a planted bed' },
];

let mouse = null; // {x, y} in canvas pixels, or null
let layout = bedLayout(800, 600);

/** Resize the canvas to its box (crisp on high-DPI screens). */
function resize() {
  const box = canvas.parentElement.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.max(320, Math.round(box.width * dpr));
  canvas.height = Math.max(320, Math.round(box.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  layout = bedLayout(box.width, box.height);
}
window.addEventListener('resize', resize);
resize();

/** Build the tool buttons once. */
const toolsEl = document.getElementById('tools');
for (const tool of TOOLS) {
  const btn = document.createElement('button');
  btn.className = 'toolBtn';
  btn.dataset.tool = tool.id;
  btn.innerHTML = `<span>${tool.icon}</span> ${tool.name} <span class="key">${TOOLS.indexOf(tool) + 1}</span>`;
  btn.title = tool.hint;
  btn.addEventListener('click', () => selectTool(tool.id));
  toolsEl.appendChild(btn);
}

function selectTool(id) {
  state.selectedTool = id;
  sfx.click();
  syncHud();
}

/** Build the seed cards once; their counts and prices refresh in syncHud. */
const seedsEl = document.getElementById('seeds');
const seedRows = {};
for (const crop of CROPS) {
  const row = document.createElement('div');
  row.className = 'seedCard';
  row.dataset.crop = crop.id;
  row.innerHTML = `<span class="dot" style="background:${crop.fruit}"></span>
    <span class="info"><b>${crop.name}</b><br>
    <small>${crop.days}d · 💧${crop.water} · ${crop.sell}🪙 · ${crop.bonus.join('/')}</small></span>
    <span class="count">0</span>
    <button class="buy">+1 🪙${crop.seedCost}</button>`;
  row.addEventListener('click', (ev) => {
    if (ev.target.classList.contains('buy')) return;
    state.selectedSeed = crop.id;
    state.selectedTool = 'plant';
    sfx.click();
    syncHud();
  });
  row.querySelector('.buy').addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (buySeed(state, crop.id)) sfx.coin();
    else sfx.error();
    syncHud();
  });
  seedsEl.appendChild(row);
  seedRows[crop.id] = row;
}

document.getElementById('compostBtn').addEventListener('click', () => {
  if (buyCompost(state)) sfx.coin();
  else sfx.error();
  syncHud();
});

/** Refresh every HUD number, card and bar from the state. */
function syncHud() {
  document.getElementById('coins').textContent = state.coins;
  document.getElementById('energy').textContent = state.energy;
  const yearDone = state.day > 28;
  document.getElementById('dayLabel').textContent = yearDone
    ? 'Year complete 🎉'
    : `${seasonName(state)} · Day ${dayInSeason(state.day)} of ${SEASON_DAYS} · ${state.weather}`;
  // Calendar strip: 28 cells, seasons in their colours, today ringed.
  const cal = document.getElementById('calendar');
  if (cal.childElementCount === 0) {
    for (let d = 1; d <= 28; d++) {
      const cell = document.createElement('div');
      cell.className = `day ${seasonOf(d)}`;
      cell.textContent = d;
      cell.title = `${seasonOf(d)} ${dayInSeason(d)}`;
      cal.appendChild(cell);
    }
  }
  [...cal.children].forEach((cell, i) => {
    cell.classList.toggle('today', i + 1 === state.day);
    cell.classList.toggle('past', i + 1 < state.day);
  });
  // Season goal.
  const goal = seasonGoal(state);
  document.getElementById('goalLabel').textContent = yearDone
    ? 'Year done — see your rating!'
    : `${seasonName(state)} ${Math.min(state.earnedSeason, goal)}/${goal} 🪙`;
  document.getElementById('goalFill').style.width = `${Math.min(100, (state.earnedSeason / goal) * 100)}%`;
  // Tools.
  for (const btn of toolsEl.children) {
    btn.classList.toggle('selected', btn.dataset.tool === state.selectedTool);
  }
  // Seeds.
  for (const crop of CROPS) {
    const row = seedRows[crop.id];
    row.classList.toggle('selected', state.selectedSeed === crop.id && state.selectedTool === 'plant');
    row.querySelector('.count').textContent = state.seeds[crop.id];
    const buy = row.querySelector('.buy');
    buy.disabled = state.coins < crop.seedCost;
    buy.textContent = `+1 🪙${crop.seedCost}`;
  }
  document.getElementById('compostCount').textContent = `have ${state.compost}`;
  // Basket.
  const basket = document.getElementById('basketList');
  const entries = Object.entries(state.harvest).filter(([, n]) => n > 0);
  document.getElementById('harvestTotal').textContent = `${state.harvestedTotal} picked`;
  if (entries.length === 0) {
    basket.innerHTML = '<div class="empty">Nothing harvested yet — plant something!</div>';
  } else {
    basket.innerHTML = entries.map(([id, n]) => {
      const crop = cropById(id);
      return `<div><span style="color:${crop.fruit}">●</span> ${crop.name} × ${n}</div>`;
    }).join('');
  }
  // Log.
  document.getElementById('log').innerHTML = state.log.map((line) => `<div>${line}</div>`).join('');
  // Hint bar: name the tool in hand so a screenshot always shows it.
  const tool = TOOLS.find((t) => t.id === state.selectedTool);
  const hint = document.getElementById('hint');
  if (tool) hint.textContent = `${tool.icon} ${tool.name} in hand — click a bed · Space sleeps · H shows help`;
  const show = (id, on) => document.getElementById(id).classList.toggle('hidden', !on);
  show('titleOverlay', state.screen === 'title');
  show('seasonOverlay', state.screen === 'season');
  show('yearOverlay', state.screen === 'year');
  if (state.screen === 'season' && state.seasonResult) {
    const r = state.seasonResult;
    document.getElementById('seasonTitle').textContent = `${r.season} is over`;
    document.getElementById('seasonText').textContent = r.met
      ? `You earned ${r.earned} coins — past the ${r.goal} goal! The farm thrives.`
      : `You earned ${r.earned} of the ${r.goal} coins the season asked for. The farm carries on.`;
    document.getElementById('seasonTable').innerHTML =
      `<tr><td>Coins earned</td><td>${r.earned}</td></tr>
       <tr><td>Season goal</td><td>${r.goal}</td></tr>
       <tr><td>Harvests so far</td><td>${state.harvestedTotal}</td></tr>`;
    document.getElementById('seasonBtn').textContent = `Begin ${seasonOf(state.day)}`;
  }
  if (state.screen === 'year' && state.yearResult) {
    const r = state.yearResult;
    document.getElementById('yearText').textContent = `Rating: ${r.rating}`;
    document.getElementById('yearTable').innerHTML =
      `<tr><td>Coins earned all year</td><td>${r.earned}</td></tr>
       <tr><td>Crops harvested</td><td>${r.harvested}</td></tr>
       <tr><td>Coins in hand</td><td>${r.coins}</td></tr>`;
  }
  statusEl.textContent = yearDone
    ? `Year complete. ${state.coins} coins, ${state.harvestedTotal} crops harvested.`
    : `${seasonName(state)} day ${dayInSeason(state.day)}, ${state.coins} coins, ${state.energy} energy.`;
}

/** Canvas point from a pointer event. */
function canvasPoint(ev) {
  const rect = canvas.getBoundingClientRect();
  return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
}

canvas.addEventListener('pointermove', (ev) => { mouse = canvasPoint(ev); });
canvas.addEventListener('pointerleave', () => { mouse = null; });
canvas.addEventListener('pointerdown', (ev) => {
  if (state.screen !== 'play') return;
  const p = canvasPoint(ev);
  const bedIndex = bedFromPoint(layout, p.x, p.y);
  if (bedIndex < 0) return;
  const bed = state.beds[bedIndex];
  const tool = state.selectedTool;
  const ok = useToolOnBed(state, bedIndex);
  if (!ok) { sfx.error(); syncHud(); return; }
  const bedRect = bedAt(layout, bedIndex);
  const cx = bedRect.x + bedRect.w / 2;
  const cy = bedRect.y + bedRect.h / 2;
  if (tool === 'water') { sfx.water(); spawnWater(particles, cx, cy); }
  else if (tool === 'plant') { sfx.plant(); }
  else if (tool === 'harvest') { sfx.harvest(); sfx.coin(); spawnCoinPop(particles, cx, cy); }
  else if (tool === 'compost') { sfx.plant(); spawnSparkle(particles, cx, cy); }
  if (bed.crop && bed.grown >= cropById(bed.crop).days) {
    spawnSparkle(particles, cx, cy);
  }
  syncHud();
});

function doSleep() {
  if (state.screen !== 'play') return;
  sfx.sleep();
  sleep(state);
  if (state.screen === 'play') {
    sfx.dawn();
    say(state, state.weather === 'Rainy'
      ? `Day ${state.day}: rain fell — every bed is watered.`
      : `Day ${state.day} dawns ${state.weather.toLowerCase()}. Energy is full.`);
  }
  syncHud();
}

document.getElementById('sleepBtn').addEventListener('click', doSleep);
document.getElementById('startBtn').addEventListener('click', () => {
  state.screen = 'play';
  sfx.dawn();
  say(state, 'Welcome to your garden! Pick a seed, plant it, and keep it watered.');
  syncHud();
});
document.getElementById('seasonBtn').addEventListener('click', () => {
  state.screen = 'play';
  sfx.dawn();
  say(state, `${seasonName(state)} begins. A fresh goal of ${seasonGoal(state)} coins.`);
  syncHud();
});
document.getElementById('againBtn').addEventListener('click', () => {
  const fresh = newGame(state.seed + 1);
  Object.assign(state, fresh, { screen: 'play' });
  particles.length = 0;
  sfx.dawn();
  syncHud();
});
document.getElementById('helpBtn').addEventListener('click', () => {
  document.getElementById('helpOverlay').classList.remove('hidden');
});
document.getElementById('helpCloseBtn').addEventListener('click', () => {
  document.getElementById('helpOverlay').classList.add('hidden');
});
document.getElementById('soundBtn').addEventListener('click', (ev) => {
  const muted = !state.muted;
  state.muted = muted;
  setMuted(muted);
  ev.currentTarget.textContent = muted ? '🔇' : '🔊';
});

window.addEventListener('keydown', (ev) => {
  if (ev.key >= '1' && ev.key <= '4') {
    selectTool(TOOLS[Number(ev.key) - 1].id);
  } else if (ev.code === 'Space') {
    ev.preventDefault();
    if (state.screen === 'title') document.getElementById('startBtn').click();
    else if (state.screen === 'season') document.getElementById('seasonBtn').click();
    else if (state.screen === 'year') document.getElementById('againBtn').click();
    else doSleep();
  } else if (ev.key === 'h' || ev.key === 'H') {
    document.getElementById('helpOverlay').classList.toggle('hidden');
  } else if (ev.key === 'm' || ev.key === 'M') {
    document.getElementById('soundBtn').click();
  } else if (ev.key === 'r' || ev.key === 'R') {
    if (state.screen === 'year') document.getElementById('againBtn').click();
  }
});

// Shot modes open straight into their scene (no title click needed).
if (params.has('shot')) {
  state.screen = state.screen === 'title' ? 'title' : state.screen;
}
syncHud();

// The animation loop: repaint the garden, tick particles.
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const box = canvas.parentElement.getBoundingClientRect();
  drawGarden(ctx, state, bedLayout(box.width, box.height), mouse, particles, dt, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small hook for automated play-testing (no network, no secrets).
window.MeadowFurrow = { state, sleep, plantSeed, waterBed, harvestBed, buySeed };
