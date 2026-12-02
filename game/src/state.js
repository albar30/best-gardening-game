// state.js — the garden's state and every rule that changes it.
// No drawing here, no DOM here: pure game logic the UI calls into.

import { CROPS, SEASONS, SEASON_DAYS, SEASON_GOALS, cropById, seasonOf, sellPrice } from './crops.js';
import { makeRng, pick } from './random.js';

export const COLS = 4;
export const ROWS = 3;
export const BED_COUNT = COLS * ROWS;
export const MAX_ENERGY = 12;
export const START_COINS = 60;
export const WEATHERS = ['Sunny', 'Overcast', 'Rainy'];

/** A bed: crop id or null, watered days grown, moisture 0-3, compost 0-2, weed? */
export function emptyBed() {
  return { crop: null, grown: 0, moisture: 0, compost: 0, weed: false };
}

/** A fresh game: Spring day 1, a few starter seeds, one compost token. */
export function newGame(seed = 20261201) {
  const seeds = {};
  for (const crop of CROPS) seeds[crop.id] = 0;
  seeds.radish = 2;
  seeds.leek = 2;
  return {
    seed,
    screen: 'title', // title | play | season | year
    day: 1,
    weather: 'Sunny',
    energy: MAX_ENERGY,
    coins: START_COINS,
    compost: 1,
    seeds,
    harvest: {}, // crop id -> count harvested this game
    earnedSeason: 0,
    earnedTotal: 0,
    harvestedTotal: 0,
    beds: Array.from({ length: BED_COUNT }, () => emptyBed()),
    selectedTool: 'water',
    selectedSeed: 'radish',
    log: [],
    seasonResult: null,
    yearResult: null,
    muted: false,
  };
}

export function seasonGoal(state) {
  return SEASON_GOALS[seasonOf(state.day)];
}

export function seasonName(state) {
  return seasonOf(state.day);
}

/** Push a short message into the game's log (newest first, capped). */
export function say(state, text) {
  state.log.unshift(text);
  if (state.log.length > 6) state.log.length = 6;
}

function spendEnergy(state, cost) {
  if (state.energy < cost) {
    say(state, 'Out of energy — sleep to start a fresh day.');
    return false;
  }
  state.energy -= cost;
  return true;
}

/** Plant the selected seed in a bed. Returns true when it worked. */
export function plantSeed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed) return false;
  if (bed.crop) { say(state, 'That bed is already planted.'); return false; }
  if (bed.weed) { say(state, 'Clear the weed first.'); return false; }
  const crop = cropById(state.selectedSeed);
  if (state.seeds[crop.id] <= 0) { say(state, `No ${crop.name} seeds — buy some first.`); return false; }
  if (!spendEnergy(state, 1)) return false;
  state.seeds[crop.id] -= 1;
  bed.crop = crop.id;
  bed.grown = 0;
  bed.moisture = 0;
  say(state, `Planted ${crop.name}. Water it to help it grow.`);
  return true;
}

/** Water a bed: moisture to full. */
export function waterBed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed) return false;
  if (bed.moisture >= 3) { say(state, 'That soil is already soaked.'); return false; }
  if (!spendEnergy(state, 1)) return false;
  bed.moisture = 3;
  say(state, 'Watered. The soil drinks it in.');
  return true;
}

/** Add one compost token to a bed: less thirst, faster growth. */
export function compostBed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed) return false;
  if (!bed.crop) { say(state, 'Compost goes on a planted bed.'); return false; }
  if (bed.compost >= 2) { say(state, 'That bed is already rich.'); return false; }
  if (state.compost <= 0) { say(state, 'Out of compost — buy more at the stand.'); return false; }
  if (!spendEnergy(state, 1)) return false;
  state.compost -= 1;
  bed.compost += 1;
  say(state, bed.compost === 2 ? 'Rich soil! This crop grows an extra step each watered day.' : 'Compost added — this crop needs less water now.');
  return true;
}

/** Pull a weed out of a bed. */
export function clearWeed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed || !bed.weed) return false;
  if (!spendEnergy(state, 1)) return false;
  bed.weed = false;
  say(state, 'Weed pulled. The bed is clear again.');
  return true;
}

/** Harvest a ripe bed: coins at once, regrowing crops stay in the ground. */
export function harvestBed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed || !bed.crop) return false;
  const crop = cropById(bed.crop);
  if (bed.grown < crop.days) { say(state, `${crop.name} is not ripe yet.`); return false; }
  if (!spendEnergy(state, 1)) return false;
  const price = sellPrice(crop, state.day);
  state.coins += price;
  state.earnedSeason += price;
  state.earnedTotal += price;
  state.harvestedTotal += 1;
  state.harvest[crop.id] = (state.harvest[crop.id] || 0) + 1;
  const bonus = crop.bonus.includes(seasonOf(state.day)) ? ' (season bonus!)' : '';
  say(state, `Harvested ${crop.name} — sold for ${price} coins${bonus}.`);
  if (crop.regrowDays > 0) {
    bed.grown = 0;
    bed.compost = 0;
    say(state, `${crop.name} stays in the ground and fruits again in ${crop.regrowDays} watered days.`);
  } else {
    bed.crop = null;
    bed.grown = 0;
    bed.compost = 0;
  }
  return true;
}

/** Buy one seed of a crop, if the coins are there. */
export function buySeed(state, cropId) {
  const crop = cropById(cropId);
  if (!crop) return false;
  if (state.coins < crop.seedCost) { say(state, `Not enough coins for ${crop.name} seeds.`); return false; }
  state.coins -= crop.seedCost;
  state.seeds[cropId] += 1;
  say(state, `Bought 1 ${crop.name} seed for ${crop.seedCost} coins.`);
  return true;
}

/** Buy one compost token for 8 coins. */
export function buyCompost(state) {
  if (state.coins < 8) { say(state, 'Compost costs 8 coins.'); return false; }
  state.coins -= 8;
  state.compost += 1;
  say(state, 'Bought 1 compost.');
  return true;
}

/** Roll tomorrow's weather with the game's rng. */
function rollWeather(rng) {
  const roll = rng();
  if (roll < 0.15) return 'Rainy';
  if (roll < 0.4) return 'Overcast';
  return 'Sunny';
}

/**
 * End the day: crops grow on watered beds, soil dries, weeds may sprout,
 * winter frost bites the unprepared, and the season (or the year) may turn.
 */
export function sleep(state) {
  const rng = makeRng(state.seed + state.day * 7919);
  const nextDay = state.day + 1;
  const nextSeason = seasonOf(nextDay);
  const seasonTurns = nextSeason !== seasonOf(state.day);
  const yearEnds = nextDay > SEASONS.length * SEASON_DAYS;
  const weather = yearEnds ? state.weather : rollWeather(rng);

  for (const bed of state.beds) {
    if (!bed.crop) continue;
    const crop = cropById(bed.crop);
    if (weather === 'Rainy') bed.moisture = 3;
    const need = Math.max(1, crop.water - (bed.compost >= 1 ? 1 : 0));
    if (bed.moisture >= need) {
      bed.grown += 1;
      if (bed.compost >= 2) bed.grown += 1;
      if (bed.grown > crop.days) bed.grown = crop.days;
    }
    bed.moisture = Math.max(0, bed.moisture - 1);
  }

  // Winter frost: every growing crop that is not frostproof loses a step.
  if (seasonTurns && nextSeason === 'Winter') {
    for (const bed of state.beds) {
      if (!bed.crop) continue;
      const crop = cropById(bed.crop);
      if (!crop.frostproof && bed.grown > 0) {
        bed.grown -= 1;
        bed.moisture = 0;
      }
    }
    say(state, 'Winter frost nips the garden — only Frostbell Turnips shrug it off.');
  }

  // Weeds: one may sprout on a random empty bed.
  if (!yearEnds && rng() < 0.25) {
    const empty = state.beds.map((b, i) => (b.crop === null && !b.weed ? i : -1)).filter((i) => i >= 0);
    if (empty.length > 0) {
      const at = pick(rng, empty);
      state.beds[at].weed = true;
      say(state, 'A weed sprouted overnight.');
    }
  }

  state.day = nextDay;
  state.weather = weather;
  state.energy = MAX_ENERGY;

  if (yearEnds) {
    state.yearResult = yearSummary(state);
    state.screen = 'year';
    return;
  }
  if (seasonTurns) {
    const goal = SEASON_GOALS[seasonOf(state.day - 1)];
    const met = state.earnedSeason >= goal;
    state.seasonResult = { season: seasonOf(state.day - 1), goal, earned: state.earnedSeason, met };
    state.earnedSeason = 0;
    state.screen = 'season';
  }
}

function yearSummary(state) {
  const earned = state.earnedTotal;
  const rating = earned >= 1200 ? 'S — Master Gardener'
    : earned >= 800 ? 'A — Fine Harvest'
    : earned >= 450 ? 'B — Steady Hands'
    : earned >= 200 ? 'C — Sprouting Talent'
    : 'D — The soil is patient. Try again!';
  return { earned, harvested: state.harvestedTotal, coins: state.coins, rating };
}

/** The contextual action for a bed under the current tool. */
export function useToolOnBed(state, bedIndex) {
  const bed = state.beds[bedIndex];
  if (!bed) return false;
  if (bed.weed && state.selectedTool !== 'water') return clearWeed(state, bedIndex);
  switch (state.selectedTool) {
    case 'plant': return plantSeed(state, bedIndex);
    case 'water': return waterBed(state, bedIndex);
    case 'compost': return compostBed(state, bedIndex);
    case 'harvest': return harvestBed(state, bedIndex);
    default: return false;
  }
}
