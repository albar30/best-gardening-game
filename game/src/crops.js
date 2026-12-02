// crops.js — every crop Meadow & Furrow grows: its cost, schedule, thirst and payoff.
// All names, colours and numbers are original to this game.

/** The four seasons, in year order. Each season lasts SEASON_DAYS days. */
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const SEASON_DAYS = 7;
export const YEAR_DAYS = SEASONS.length * SEASON_DAYS;

/** Coins the season asks you to earn from harvests before it turns. */
export const SEASON_GOALS = { Spring: 100, Summer: 200, Autumn: 300, Winter: 400 };

/**
 * A crop definition.
 * days: watered days from seed to ripe. water: moisture a bed needs at dawn
 * for the crop to grow that day. sell: coins on harvest. bonus: seasons
 * where the harvest sells for 1.5x. regrowDays: if set, harvesting leaves
 * the plant alive and it is ripe again after this many watered days.
 * stages: 0 sprout, 1 growing, 2 budding, 3 ripe — drawn from leaf/fruit colours.
 */
export const CROPS = [
  {
    id: 'radish', name: 'Pebble Radish', seedCost: 4, days: 2, water: 1, sell: 10,
    bonus: ['Spring'], regrowDays: 0,
    blurb: 'Fast cash. In the ground today, on the stand the day after.',
    leaf: '#4da34d', fruit: '#d94f4f', shape: 'root',
  },
  {
    id: 'leek', name: 'Sunfurl Leek', seedCost: 10, days: 4, water: 2, sell: 34,
    bonus: ['Spring', 'Summer'], regrowDays: 0,
    blurb: 'Thirsty and tall. Rewards a well-watered bed.',
    leaf: '#57a85a', fruit: '#e8f2d8', shape: 'stalk',
  },
  {
    id: 'bean', name: 'Copperbean', seedCost: 14, days: 3, water: 1, sell: 22,
    bonus: ['Summer'], regrowDays: 3,
    blurb: 'Keeps giving: harvest, and it fruits again in 3 watered days.',
    leaf: '#3f8f4f', fruit: '#c47b33', shape: 'pods',
  },
  {
    id: 'squash', name: 'Moonmeld Squash', seedCost: 22, days: 6, water: 1, sell: 78,
    bonus: ['Autumn'], regrowDays: 0,
    blurb: 'Slow and heavy. The autumn showpiece.',
    leaf: '#2f7d3d', fruit: '#e8912d', shape: 'round',
  },
  {
    id: 'turnip', name: 'Frostbell Turnip', seedCost: 16, days: 4, water: 1, sell: 40,
    bonus: ['Winter'], regrowDays: 0, frostproof: true,
    blurb: 'The only crop that shrugs off the winter frost.',
    leaf: '#6fae6f', fruit: '#b9a7e6', shape: 'root',
  },
  {
    id: 'reed', name: 'Honeyreed', seedCost: 30, days: 5, water: 2, sell: 96,
    bonus: ['Summer', 'Autumn'], regrowDays: 0,
    blurb: 'Dear and thirsty, but the richest single sale in the valley.',
    leaf: '#c9a13b', fruit: '#f2c230', shape: 'reed',
  },
];

export function cropById(id) {
  return CROPS.find((c) => c.id === id);
}

/** Season of a 1-based day number. */
export function seasonOf(day) {
  return SEASONS[Math.floor((day - 1) / SEASON_DAYS) % SEASONS.length];
}

/** Day within its season, 1-based. */
export function dayInSeason(day) {
  return ((day - 1) % SEASON_DAYS) + 1;
}

/** Sell price of a crop on a given day (1.5x, rounded, in its bonus seasons). */
export function sellPrice(crop, day) {
  const season = seasonOf(day);
  return crop.bonus.includes(season) ? Math.round(crop.sell * 1.5) : crop.sell;
}

/** Growth stage 0..3 from watered days grown so far. */
export function growthStage(crop, grown) {
  if (grown >= crop.days) return 3;
  if (grown >= Math.ceil(crop.days * 0.66)) return 2;
  if (grown >= Math.ceil(crop.days * 0.33)) return 1;
  return 0;
}
