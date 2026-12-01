[![Verdant Hollow on make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![Play Verdant Hollow](https://make.fun/badge/best-gardening-game-20261201-2200/play.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/qsc985/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/qsc985/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

# Verdant Hollow

An original gardening game for the make.fun best-gardening-game bounty. Plant, water,
harvest, and sell through a full year of four seasons in a little hollow garden.

## The garden

- **5×4 beds** of soil. Plant one of 7 original crops — Sunpetal, Moonmint, Dewberry,
  Ember Pepper, Glowmelon, Star Carrot, Frost Turnip — each with its own growth stages
  (seed → sprout → growing → mature → ripe), grow time, price, and favourite season.
- **Watering matters:** soil moisture carries between days and gates growth. Dry beds
  stall; watered beds thrive. In-season crops grow 1.5× faster and sell for 1.5×.
- **Weeds sprout overnight** — clear them with the trowel or they choke the bed.
- **Daily market orders** pay bonus coins for the right harvest; sell from the basket
  at market on day-end or on demand.

## How to play

- **Plant:** keys 1–7 pick a seed, click a bed (or move with arrows/WASD and press Space).
- **Tools:** W watering can, H harvest basket, T trowel. The gardener walks to the bed
  under your pointer, always holding the current tool.
- **Day:** N ends the day (day-summary card, new market order, weeds sprout). C sells
  the basket now. P pauses, M mutes.
- **Goal:** finish the year with the best harvest — the year summary shows your stats
  and best score. Restart instantly from the summary screen.

All art is drawn on canvas and all sound is WebAudio — the game runs fully offline
from static files, no network requests, no external assets.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

`main.ts` (Node 22) is the make.fun hand-in program: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json`.
