# 🌱 Sprout Haven

[![Make the best gardening game](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![Rank](https://make.fun/badge/best-gardening-game-20261201-2200/hellolucyheart/sprout-haven/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![Reward](https://make.fun/badge/best-gardening-game-20261201-2200/hellolucyheart/sprout-haven/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)

A cozy gardening game, built for the [Make the best gardening game](https://make.fun/bounty/best-gardening-game-20261201-2200) bounty on make.fun.

## Play

Open `game/index.html` in a desktop browser — no server, no network, no build step.

Plant seeds in twelve beds, water them with the can (refill at the pond), and harvest the
crops. Six crops, each with its own seed cost, sell price, grow time and favourite season.
Rain waters the beds for you; weeds move in overnight and stop a crop growing until you
clear them. Each season brings a harvest goal and a reward; a year is four seasons of
seven days.

- **Move:** WASD or arrow keys, or click where the gardener should walk.
- **Work a bed:** click it — plant the selected seed, water, harvest, or clear a weed.
- **Seeds:** click a row in the panel to select it, `+` to buy more, keys 1–6.
- **Sell:** the panel's *Sell all* button sells the whole harvest.
- **Sleep:** `N` or the Sleep button ends the day (crops grow, the can dries, weeds may appear).
- **Pause:** `P`. **Sound:** `M` or the Sound button.

## Files

- `game/src/world.js` — the rules: planting, watering, growing, seasons, goals.
- `game/src/render.js` — all drawing: sky, beds, crops, gardener, HUD and screens.
- `game/src/crops.js`, `seasons.js`, `soil.js` — crop data, the four seasons, bed state.
- `game/src/input.js`, `audio.js`, `save.js`, `ui.js` — input, synthesized sound, best score, layout.
- `game/src/shots.js` — the staged screenshot scenes (`?shot=start|play|harvest|end&seed=1`).
- `game/src/main.js` — boot and the fixed-step loop.
- `main.ts` — the hand-in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.

## License

0BSD — see [LICENSE](LICENSE).
