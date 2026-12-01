// The screenshot scenes behind ?shot=start|play|harvest|end. Each one sets the world to a
// fixed, hand-planted state — the same seed always gives the same frame — so every shot
// shows what a real game looks like: beds at several growth stages, the watering can in
// hand, the seed shelf and harvest basket, and the season calendar on screen.
import { CROPS, DAYS_PER_SEASON } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Plant a crop in a bed at a fixed growth stage, freshly watered or dry as asked. */
function plant(state, index, cropId, progress, moisture) {
  const plot = state.plots[index];
  plot.crop = cropId;
  plot.progress = progress;
  plot.moisture = moisture;
  plot.weed = false;
}

/** Put the gardener beside a bed, holding the watering can. */
function gardenerAt(state, index) {
  const col = index % 5;
  const row = Math.floor(index / 5);
  const x = 28 + col * 170 + 77;
  const y = 92 + row * 132 + 116 + 26;
  state.gardener.x = x;
  state.gardener.y = y;
  state.gardener.targetX = x;
  state.gardener.targetY = y;
  state.tool = 'water';
}

/** A few water drops frozen mid-air over a bed, so the can reads as in use. */
function drops(state, index) {
  const col = index % 5;
  const row = Math.floor(index / 5);
  const baseX = 28 + col * 170;
  const baseY = 92 + row * 132;
  for (let drop = 0; drop < 10; drop += 1) {
    state.particles.push({
      x: baseX + 30 + drop * 9,
      y: baseY + 14 + (drop % 3) * 12,
      vx: 0,
      vy: 0,
      life: 10,
      kind: 'drop',
    });
  }
}

function seedPouch(state, counts) {
  for (const crop of CROPS) state.seeds[crop.id] = counts[crop.id] ?? 0;
}

/**
 * Set `world` to the named scene (start, play, harvest or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  state.daySummary = null;
  if (name === 'play' || name === 'harvest') {
    // A garden mid-season: every growth stage on show at once.
    state.seasonIndex = name === 'play' ? 1 : 2;
    state.day = name === 'play' ? 3 : 5;
    state.dayTime = 0.45;
    state.coins = name === 'play' ? 84 : 156;
    state.earned = name === 'play' ? 96 : 240;
    state.harvested = name === 'play' ? 11 : 29;
    state.planted = name === 'play' ? 14 : 34;
    state.watered = name === 'play' ? 22 : 58;
    seedPouch(state, { sunpetal: 3, moonmint: 2, dewberry: 4, emberpepper: 2, glowmelon: 1, starcarrot: 3, frostturnip: 2 });
    if (name === 'play') {
      plant(state, 0, 'sunpetal', 0.08, 0.9);
      plant(state, 1, 'moonmint', 0.35, 0.7);
      plant(state, 2, 'dewberry', 0.55, 0.9);
      plant(state, 3, 'emberpepper', 0.78, 0.4);
      plant(state, 4, 'glowmelon', 1, 0.9);
      plant(state, 5, 'sunpetal', 0.6, 0.3);
      plant(state, 6, 'dewberry', 1, 0.6);
      plant(state, 7, 'emberpepper', 0.3, 0.9);
      plant(state, 8, 'moonmint', 0.85, 0.5);
      plant(state, 9, 'glowmelon', 0.45, 0.9);
      plant(state, 10, 'sunpetal', 1, 0.9);
      plant(state, 11, 'dewberry', 0.15, 0.6);
      plant(state, 12, 'emberpepper', 1, 0.9);
      plant(state, 14, 'moonmint', 0.6, 0.4);
      state.plots[13].weed = true;
      state.plots[13].moisture = 0.3;
      state.basket.dewberry = 2;
      state.basket.sunpetal = 3;
      state.order = { cropId: 'dewberry', need: 3, have: 2, reward: 47, done: false };
      gardenerAt(state, 2);
      drops(state, 2);
      state.selectedSeed = 'dewberry';
      return { screen: SCREEN_PLAY, best: 120 };
    }
    // Harvest: autumn, beds full of ripe crops and a full basket.
    plant(state, 0, 'starcarrot', 1, 0.8);
    plant(state, 1, 'frostturnip', 1, 0.9);
    plant(state, 2, 'starcarrot', 0.9, 0.6);
    plant(state, 3, 'dewberry', 1, 0.9);
    plant(state, 4, 'glowmelon', 0.95, 0.5);
    plant(state, 5, 'starcarrot', 1, 0.9);
    plant(state, 6, 'frostturnip', 0.7, 0.7);
    plant(state, 7, 'starcarrot', 0.55, 0.9);
    plant(state, 8, 'moonmint', 1, 0.6);
    plant(state, 9, 'frostturnip', 1, 0.9);
    plant(state, 10, 'starcarrot', 0.3, 0.4);
    plant(state, 11, 'moonmint', 0.8, 0.9);
    plant(state, 12, 'dewberry', 1, 0.8);
    plant(state, 14, 'starcarrot', 1, 0.9);
    state.plots[13].weed = true;
    state.basket.starcarrot = 4;
    state.basket.frostturnip = 2;
    state.basket.dewberry = 3;
    state.order = { cropId: 'starcarrot', need: 4, have: 4, reward: 84, done: true };
    gardenerAt(state, 0);
    state.tool = 'harvest';
    state.selectedSeed = 'starcarrot';
    return { screen: SCREEN_PLAY, best: 260 };
  }
  if (name === 'end') {
    // The year's end: a full year of gardening behind the summary.
    state.seasonIndex = 3;
    state.day = DAYS_PER_SEASON;
    state.dayTime = 0.9;
    state.coins = 312;
    state.earned = 486;
    state.harvested = 47;
    state.planted = 52;
    state.watered = 96;
    state.yearOver = true;
    seedPouch(state, { sunpetal: 1, moonmint: 2, dewberry: 0, emberpepper: 1, glowmelon: 0, starcarrot: 2, frostturnip: 3 });
    plant(state, 0, 'frostturnip', 1, 0.5);
    plant(state, 1, 'moonmint', 0.8, 0.6);
    plant(state, 3, 'frostturnip', 0.6, 0.4);
    plant(state, 5, 'moonmint', 1, 0.5);
    plant(state, 6, 'frostturnip', 0.4, 0.7);
    state.basket.frostturnip = 1;
    state.order = { cropId: 'frostturnip', need: 3, have: 2, reward: 59, done: false };
    gardenerAt(state, 1);
    return { screen: SCREEN_OVER, best: 486 };
  }
  // Start: the title over a young spring garden, the can already in hand.
  state.seasonIndex = 0;
  state.day = 2;
  state.dayTime = 0.3;
  state.coins = 34;
  state.earned = 12;
  seedPouch(state, { sunpetal: 4, moonmint: 3, dewberry: 3, emberpepper: 0, glowmelon: 0, starcarrot: 0, frostturnip: 0 });
  plant(state, 0, 'sunpetal', 0.3, 0.9);
  plant(state, 1, 'moonmint', 0.55, 0.7);
  plant(state, 2, 'sunpetal', 0.8, 0.9);
  plant(state, 5, 'dewberry', 0.4, 0.6);
  plant(state, 6, 'sunpetal', 0.15, 0.9);
  plant(state, 7, 'moonmint', 1, 0.8);
  plant(state, 10, 'dewberry', 0.65, 0.5);
  gardenerAt(state, 2);
  drops(state, 2);
  state.selectedSeed = 'sunpetal';
  return { screen: SCREEN_TITLE, best: 0 };
}
