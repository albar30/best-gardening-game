# Meadow & Furrow — a gardening game

[![make.fun bounty](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/albar30/best-gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/albar30/best-gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

**Meadow & Furrow** is a cozy gardening game built for the
[make.fun "Make the best gardening game" bounty](https://make.fun/bounty/best-gardening-game-20261201-2200).
You have twelve beds, a watering can and a year of four seasons — 28 days —
to grow the best harvest in the valley.

## How to play

- **Plant** seeds from your satchel (keys 1–4 switch tools; click a bed to use the tool).
- **Water** beds to keep the soil moist — a crop grows one step each dawn its
  soil is wet enough. Rain waters everything for free.
- **Compost** a planted bed to lower its thirst; a second helping grows it an
  extra step each watered day.
- **Harvest** ripe crops for coins. Crops sell for 1.5× in their favourite
  season, and only Frostbell Turnips survive the winter frost.
- Meet each season's coin goal, then sleep (Space) to start the next day.
  After day 28 the year ends with your rating.

Six original crops: Pebble Radish, Sunfurl Leek, Copperbean (regrows),
Moonmeld Squash, Frostbell Turnip and Honeyreed — each on its own schedule,
with its own thirst and payoff.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

The game is plain static files under `game/` — no build step, no network
request, no library. All art is drawn on canvas and all sounds are
synthesised with Web Audio.

## Layout

- `game/index.html` — page, HUD panels and overlays
- `game/src/main.js` — boot, input, game loop, HUD wiring
- `game/src/state.js` — game state and rules (plant, water, compost, harvest, sleep)
- `game/src/crops.js` — the six crops, seasons and prices
- `game/src/render.js` — canvas drawing: beds, plants, weather, particles
- `game/src/audio.js` — synthesised sound effects
- `game/src/shots.js` — deterministic setups for the screenshots
- `game/src/random.js` — seeded RNG
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` and writes `dossier.json`

## License

MIT — see [LICENSE](LICENSE).
