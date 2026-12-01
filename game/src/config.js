// Verdant Hollow — every tuning number, crop and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Real seconds in one in-game day; the sun bar across the top bar tracks it. */
export const DAY_SECONDS = 45;

/** Days in each season; a year is four seasons, then the season summary ends the game. */
export const DAYS_PER_SEASON = 7;

/** The garden beds: 5 columns by 4 rows of soil on the left of the screen. */
export const GARDEN = { x: 28, y: 92, cols: 5, rows: 4, bedW: 154, bedH: 116, gapX: 16, gapY: 16 };

/** The right-hand panel: calendar, seed shelf, harvest basket and market order. */
export const PANEL = { x: 900, y: 72, width: 352, height: 576 };

/** A plot's moisture above this counts as watered; below it growth crawls. */
export const MOIST_THRESHOLD = 0.35;

/** Growth multiplier when a plot is dry, and when a crop is out of season. */
export const DRY_GROWTH = 0.35;
export const OFF_SEASON_GROWTH = 0.45;
export const WINTER_GROWTH = 0.3;

/** A crop in its favourite season grows this much faster and sells for this much more. */
export const SEASON_GROWTH = 1.5;
export const SEASON_SELL_BONUS = 1.5;

/** Chance a weed sprouts on an empty bed when a day ends. */
export const WEED_CHANCE = 0.22;

/** Coins the gardener starts with, and seeds in the starting pouch. */
export const START_COINS = 30;
export const START_SEEDS = { sunpetal: 4, dewberry: 3, moonmint: 3 };

/** Crops. `seasons` lists the season indexes a crop loves (0 Spring, 1 Summer, 2 Autumn, 3 Winter).
 * `growDays` is in-game days from seed to ready at full water in a loved season. */
export const CROPS = [
  { id: 'sunpetal', name: 'Sunpetal', key: '1', kind: 'flower', seasons: [0], growDays: 2, seedCost: 2, sell: 7, leaf: '#5da24a', fruit: '#f7c948', accent: '#e8892b' },
  { id: 'moonmint', name: 'Moonmint', key: '2', kind: 'mint', seasons: [0, 1, 2, 3], growDays: 2, seedCost: 3, sell: 9, leaf: '#3f9d8a', fruit: '#7fe0c3', accent: '#c9f5e8' },
  { id: 'dewberry', name: 'Dewberry', key: '3', kind: 'berry', seasons: [0, 1], growDays: 3, seedCost: 4, sell: 13, leaf: '#4a7d3a', fruit: '#5b7fe8', accent: '#9db8f5' },
  { id: 'emberpepper', name: 'Ember Pepper', key: '4', kind: 'pepper', seasons: [1], growDays: 3, seedCost: 5, sell: 16, leaf: '#3e7a34', fruit: '#e84a2f', accent: '#f5a623' },
  { id: 'glowmelon', name: 'Glowmelon', key: '5', kind: 'melon', seasons: [1], growDays: 5, seedCost: 9, sell: 32, leaf: '#2f7a3a', fruit: '#7bc96f', accent: '#d9f99d' },
  { id: 'starcarrot', name: 'Star Carrot', key: '6', kind: 'carrot', seasons: [2], growDays: 4, seedCost: 6, sell: 19, leaf: '#4a9e4a', fruit: '#f08c2e', accent: '#ffd166' },
  { id: 'frostturnip', name: 'Frost Turnip', key: '7', kind: 'turnip', seasons: [2, 3], growDays: 4, seedCost: 5, sell: 17, leaf: '#7fae8e', fruit: '#e8e4f5', accent: '#a78bfa' },
];

/** Seasons, in order, with the palette each one paints the garden in. */
export const SEASONS = [
  { name: 'Spring', sky: '#a8d8ea', skyLow: '#e8f5d8', hill: '#8fbf6f', ground: '#7fae5a', accent: '#7ec850', leaf: '#6fbf4a' },
  { name: 'Summer', sky: '#7ec8f0', skyLow: '#fdf0b8', hill: '#6fae4f', ground: '#6da34a', accent: '#f5b81e', leaf: '#4f9e3a' },
  { name: 'Autumn', sky: '#e8b878', skyLow: '#f5d8a8', hill: '#b8863f', ground: '#9e7a3f', accent: '#e87a2b', leaf: '#c97a2b' },
  { name: 'Winter', sky: '#b8c8e0', skyLow: '#e8eef5', hill: '#d8e2ea', ground: '#c8d4e0', accent: '#7fa8d8', leaf: '#8aa8b8' },
];

/** The four tools: plant (with the selected seed), water, harvest, clear weeds. */
export const TOOLS = {
  plant: { id: 'plant', name: 'Plant', key: '1-7', hint: 'Click a bed to plant the selected seed' },
  water: { id: 'water', name: 'Watering Can', key: 'W', hint: 'Click a bed to water it' },
  harvest: { id: 'harvest', name: 'Harvest', key: 'H', hint: 'Click a ripe crop to pick it' },
  trowel: { id: 'trowel', name: 'Trowel', key: 'T', hint: 'Click a weed to dig it out' },
};

export const PALETTE = {
  soil: '#6b4a2f',
  soilDark: '#54371f',
  soilMoist: '#4a2f1c',
  bedEdge: '#8a6a45',
  grass: '#7fae5a',
  panel: '#fff8e8',
  panelEdge: '#d8c8a0',
  ink: '#3a2e1e',
  muted: '#8a7a5e',
  gold: '#e8a81e',
  topbar: '#2e4a2e',
  topbarText: '#fdf6e3',
  button: '#5da24a',
  buttonText: '#ffffff',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'verdant-hollow.best';
