// shots.js — deterministic setups for the game's own screenshots.
// ?shot=start shows the title over a fresh Spring garden; ?shot=play a busy
// mid-summer garden with crops at every stage and the watering can in hand;
// ?shot=end the year-end summary. &seed=N keeps the layout reproducible.

import { CROPS } from './crops.js';
import { newGame } from './state.js';

/** Plant a crop in a bed with a given growth, moisture and compost. */
function setBed(state, index, cropId, grown, moisture, compost) {
  const bed = state.beds[index];
  bed.crop = cropId;
  bed.grown = grown;
  bed.moisture = moisture;
  bed.compost = compost;
  bed.weed = false;
}

/** Build the state a screenshot mode wants. Returns null for normal play. */
export function applyShot(state, params) {
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number(params.get('seed') || 7);
  if (shot === 'start') {
    state.screen = 'title';
    state.day = 1;
    state.weather = 'Sunny';
    // One sprout already in, so the title shows a living bed.
    setBed(state, 5, 'radish', 0, 2, 0);
    return 'start';
  }
  if (shot === 'play') {
    state.screen = 'play';
    state.day = 10; // Summer, day 3 — leeks and reeds earn their bonus.
    state.weather = 'Sunny';
    state.coins = 214;
    state.energy = 7;
    state.compost = 2;
    state.seeds = { radish: 3, leek: 1, bean: 2, squash: 1, turnip: 0, reed: 1 };
    state.harvest = { radish: 6, leek: 2, bean: 3 };
    state.harvestedTotal = 11;
    state.earnedSeason = 132;
    state.earnedTotal = 246;
    state.selectedTool = 'water';
    state.selectedSeed = 'bean';
    // Beds at every growth stage, plus one ripe and one weedy bed.
    setBed(state, 0, 'radish', 0, 3, 0); // sprout, freshly watered
    setBed(state, 1, 'radish', 2, 1, 0); // ripe radish
    setBed(state, 2, 'leek', 2, 2, 1); // growing leek, composted
    setBed(state, 3, 'leek', 4, 0, 0); // ripe leek, thirsty
    setBed(state, 4, 'bean', 1, 3, 0); // young copperbean
    setBed(state, 5, 'bean', 3, 2, 2); // ripe copperbean, rich soil
    setBed(state, 6, 'squash', 3, 1, 0); // budding squash
    setBed(state, 7, 'squash', 5, 3, 1); // almost ripe squash
    setBed(state, 8, 'reed', 2, 2, 0); // growing honeyreed
    setBed(state, 9, 'reed', 5, 3, 0); // ripe honeyreed
    setBed(state, 10, 'turnip', 1, 1, 0); // young turnip
    state.beds[11].weed = true; // one weedy bed to clear
    state.log = [
      'Harvested Copperbean — sold for 33 coins (season bonus!).',
      'Planted Honeyreed. Water it to help it grow.',
      'A weed sprouted overnight.',
    ];
    return 'play';
  }
  if (shot === 'end') {
    state.screen = 'year';
    state.day = 29;
    state.coins = 486;
    state.earnedTotal = 1240;
    state.harvestedTotal = 58;
    state.harvest = { radish: 14, leek: 9, bean: 12, squash: 8, turnip: 7, reed: 8 };
    state.yearResult = {
      earned: 1240, harvested: 58, coins: 486,
      rating: 'S — Master Gardener',
    };
    // A full, ripe garden behind the summary.
    const stages = [2, 3, 3, 2, 3, 2, 3, 3, 2, 3, 3, 2];
    CROPS.forEach((crop, i) => {
      for (let k = 0; k < 2; k++) {
        const idx = i * 2 + k;
        setBed(state, idx, crop.id, crop.days, 2, 0);
      }
    });
    void stages;
    return 'end';
  }
  return null;
}

/** A fresh state already placed in a screenshot mode. */
export function shotState(params) {
  const state = newGame(Number(params.get('seed') || 7));
  applyShot(state, params);
  return state;
}
