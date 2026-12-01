// Verdant Hollow's rules and state, with no drawing and no browser in it: the beds, the
// crops and their growth, water and soil, weeds, the market order, the seasons and the year.
// step() advances one fixed step and returns what happened as bit flags, so the caller can
// react (and play the right sound) without the world knowing about screens. Nothing here
// allocates after createWorld returns, except the short-lived particle list.

import {
  CROPS, DAY_SECONDS, DAYS_PER_SEASON, DRY_GROWTH, GARDEN, MOIST_THRESHOLD,
  OFF_SEASON_GROWTH, SEASON_GROWTH, SEASON_SELL_BONUS, SEASONS, START_COINS,
  START_SEEDS, WEED_CHANCE, WINTER_GROWTH,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_ERROR = 8;
export const EVENT_DAY = 16;
export const EVENT_SEASON = 32;
export const EVENT_YEAR = 64;
export const EVENT_ORDER = 128;
export const EVENT_SELL = 256;
export const EVENT_WEED = 512;

/** Growth stage from progress: 0 seed, 1 sprout, 2 growing, 3 mature, 4 ready to pick. */
export function stageOf(plot) {
  if (plot.crop === null) return -1;
  if (plot.progress >= 1) return 4;
  return Math.min(3, Math.floor(plot.progress * 4));
}

export function cropById(id) {
  for (const crop of CROPS) if (crop.id === id) return crop;
  return null;
}

/** The bed rectangle for plot `index`, in playfield coordinates. */
export function plotRect(index) {
  const col = index % GARDEN.cols;
  const row = Math.floor(index / GARDEN.cols);
  return {
    x: GARDEN.x + col * (GARDEN.bedW + GARDEN.gapX),
    y: GARDEN.y + row * (GARDEN.bedH + GARDEN.gapY),
    width: GARDEN.bedW,
    height: GARDEN.bedH,
  };
}

/** Which bed a playfield point is over, or -1. */
export function plotAt(x, y) {
  for (let index = 0; index < GARDEN.cols * GARDEN.rows; index += 1) {
    const rect = plotRect(index);
    if (x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height) return index;
  }
  return -1;
}

/** A crop's sell price today: its favourite season pays half as much again. */
export function sellPrice(crop, seasonIndex) {
  return crop.seasons.includes(seasonIndex) ? Math.round(crop.sell * SEASON_SELL_BONUS) : crop.sell;
}

export function createWorld(random) {
  const plots = [];
  for (let index = 0; index < GARDEN.cols * GARDEN.rows; index += 1) {
    plots.push({ crop: null, progress: 0, moisture: 0.4, weed: false });
  }
  const state = {
    seasonIndex: 0,
    day: 1,
    dayTime: 0.25,
    coins: START_COINS,
    earned: 0,
    harvested: 0,
    planted: 0,
    watered: 0,
    plots,
    seeds: {},
    basket: {},
    selectedSeed: 'sunpetal',
    tool: 'plant',
    order: null,
    gardener: { x: 0, y: 0, targetX: 0, targetY: 0, moving: false },
    particles: [],
    daySummary: null,
    toast: '',
    toastTime: 0,
    yearOver: false,
  };

  function freshSeeds() {
    const seeds = {};
    for (const crop of CROPS) seeds[crop.id] = 0;
    for (const id of Object.keys(START_SEEDS)) seeds[id] = START_SEEDS[id];
    return seeds;
  }

  function freshBasket() {
    const basket = {};
    for (const crop of CROPS) basket[crop.id] = 0;
    return basket;
  }

  function newOrder() {
    // An order for a crop that likes the current season, so it is always plantable now.
    const loved = CROPS.filter((crop) => crop.seasons.includes(state.seasonIndex));
    const crop = loved[Math.floor(random() * loved.length)];
    const need = 2 + Math.floor(random() * 3);
    state.order = { cropId: crop.id, need, have: 0, reward: crop.sell * need + 8, done: false };
  }

  function reset() {
    state.seasonIndex = 0;
    state.day = 1;
    state.dayTime = 0.25;
    state.coins = START_COINS;
    state.earned = 0;
    state.harvested = 0;
    state.planted = 0;
    state.watered = 0;
    for (const plot of plots) {
      plot.crop = null;
      plot.progress = 0;
      plot.moisture = 0.4;
      plot.weed = false;
    }
    state.seeds = freshSeeds();
    state.basket = freshBasket();
    state.selectedSeed = 'sunpetal';
    state.tool = 'plant';
    state.particles.length = 0;
    state.daySummary = null;
    state.toast = '';
    state.toastTime = 0;
    state.yearOver = false;
    const first = plotRect(2);
    state.gardener.x = first.x + first.width / 2;
    state.gardener.y = first.y + first.height + 26;
    state.gardener.targetX = state.gardener.x;
    state.gardener.targetY = state.gardener.y;
    newOrder();
  }

  function say(message) {
    state.toast = message;
    state.toastTime = 2.5;
  }

  function spawnDrops(rect) {
    for (let index = 0; index < 14; index += 1) {
      state.particles.push({
        x: rect.x + 20 + random() * (rect.width - 40),
        y: rect.y + 6 + random() * 18,
        vx: (random() - 0.5) * 30,
        vy: 90 + random() * 90,
        life: 0.5 + random() * 0.3,
        kind: 'drop',
      });
    }
  }

  function spawnSparkles(rect) {
    for (let index = 0; index < 8; index += 1) {
      state.particles.push({
        x: rect.x + 14 + random() * (rect.width - 28),
        y: rect.y + 10 + random() * (rect.height - 30),
        vx: (random() - 0.5) * 16,
        vy: -14 - random() * 18,
        life: 0.6 + random() * 0.4,
        kind: 'sparkle',
      });
    }
  }

  /** Growth per second for a planted plot, as a fraction of the whole crop. */
  function growthRate(plot) {
    const crop = cropById(plot.crop);
    const perDay = 1 / (crop.growDays * DAY_SECONDS);
    const moist = plot.moisture >= MOIST_THRESHOLD ? 1 : DRY_GROWTH;
    let season = OFF_SEASON_GROWTH;
    if (crop.seasons.includes(state.seasonIndex)) season = SEASON_GROWTH;
    else if (state.seasonIndex === 3 && !crop.seasons.includes(3)) season = WINTER_GROWTH;
    return perDay * moist * season;
  }

  function plantAt(index) {
    const plot = plots[index];
    const crop = cropById(state.selectedSeed);
    if (plot.crop !== null) { say('That bed is already planted.'); return EVENT_ERROR; }
    if (plot.weed) { say('Clear the weeds first — use the trowel.'); return EVENT_ERROR; }
    if (state.seeds[crop.id] <= 0) { say(`No ${crop.name} seeds left — buy more at the seed shelf.`); return EVENT_ERROR; }
    state.seeds[crop.id] -= 1;
    plot.crop = crop.id;
    plot.progress = 0;
    state.planted += 1;
    const rect = plotRect(index);
    state.gardener.targetX = rect.x + rect.width / 2;
    state.gardener.targetY = rect.y + rect.height + 26;
    return EVENT_PLANT;
  }

  function waterAt(index) {
    const plot = plots[index];
    if (plot.crop === null && !plot.weed) { say('Nothing to water here — plant a seed first.'); return EVENT_ERROR; }
    plot.moisture = 1;
    state.watered += 1;
    spawnDrops(plotRect(index));
    return EVENT_WATER;
  }

  function harvestAt(index) {
    const plot = plots[index];
    if (plot.crop === null) { say('Nothing growing in this bed.'); return EVENT_ERROR; }
    if (plot.progress < 1) { say('Not ripe yet — give it sun and water.'); return EVENT_ERROR; }
    const crop = cropById(plot.crop);
    state.basket[crop.id] += 1;
    state.harvested += 1;
    plot.crop = null;
    plot.progress = 0;
    plot.moisture = Math.max(plot.moisture, 0.4);
    spawnSparkles(plotRect(index));
    if (state.order !== null && !state.order.done && state.order.cropId === crop.id) {
      state.order.have += 1;
      if (state.order.have >= state.order.need) {
        state.order.done = true;
        state.coins += state.order.reward;
        state.earned += state.order.reward;
        say(`Market order complete! +${state.order.reward} coins.`);
        return EVENT_HARVEST | EVENT_ORDER;
      }
    }
    return EVENT_HARVEST;
  }

  function clearWeedAt(index) {
    const plot = plots[index];
    if (!plot.weed) { say('No weeds in this bed.'); return EVENT_ERROR; }
    plot.weed = false;
    return EVENT_WEED;
  }

  /** Use the selected tool on a bed; returns what happened as bit flags. */
  function useTool(index) {
    if (index < 0) return 0;
    if (state.tool === 'plant') return plantAt(index);
    if (state.tool === 'water') return waterAt(index);
    if (state.tool === 'harvest') return harvestAt(index);
    return clearWeedAt(index);
  }

  /** Sell the whole harvest basket at today's prices; returns the coins earned. */
  function sellBasket() {
    let earned = 0;
    let count = 0;
    for (const crop of CROPS) {
      const amount = state.basket[crop.id];
      if (amount > 0) {
        earned += amount * sellPrice(crop, state.seasonIndex);
        count += amount;
        state.basket[crop.id] = 0;
      }
    }
    if (earned > 0) {
      state.coins += earned;
      state.earned += earned;
    }
    return { earned, count };
  }

  /**
   * The day ends: the basket sells at the market, the calendar moves on, weeds may sprout,
   * and a fresh order arrives. Returns EVENT_DAY, plus EVENT_SEASON on a season change and
   * EVENT_YEAR when the last day of Winter ends the year.
   */
  function endDay() {
    const sold = sellBasket();
    let events = EVENT_DAY;
    const summary = { sold: sold.count, earned: sold.earned, season: SEASONS[state.seasonIndex].name, day: state.day };
    state.day += 1;
    if (state.day > DAYS_PER_SEASON) {
      state.day = 1;
      state.seasonIndex += 1;
      if (state.seasonIndex >= SEASONS.length) {
        state.seasonIndex = SEASONS.length - 1;
        state.yearOver = true;
        state.daySummary = summary;
        return events | EVENT_YEAR;
      }
      events |= EVENT_SEASON;
      summary.season = SEASONS[state.seasonIndex].name;
    }
    state.dayTime = 0.2;
    // Weeds creep onto empty beds overnight.
    for (let index = 0; index < plots.length; index += 1) {
      const plot = plots[index];
      if (plot.crop === null && !plot.weed && random() < WEED_CHANCE) plot.weed = true;
    }
    newOrder();
    state.daySummary = summary;
    return events;
  }

  /** Buy one seed of a crop with coins; returns true when the sale went through. */
  function buySeed(cropId) {
    const crop = cropById(cropId);
    if (state.coins < crop.seedCost) {
      say(`Not enough coins for ${crop.name} seeds (${crop.seedCost}c).`);
      return false;
    }
    state.coins -= crop.seedCost;
    state.seeds[cropId] += 1;
    return true;
  }

  /**
   * One fixed step. `move` is the gardener's keyboard steering (-1/0/1 on each axis);
   * `hover` is the bed the pointer is over, or -1, and the gardener walks toward it.
   */
  function step(dt, move, hover) {
    let events = 0;
    if (state.yearOver) return events;

    // The day passes; at dusk the day ends by itself.
    state.dayTime += dt / DAY_SECONDS;
    if (state.dayTime >= 1) {
      state.dayTime = 0;
      events |= endDay();
      if (state.yearOver) return events | EVENT_YEAR;
    }

    // Crops grow, faster when watered and in season; soil dries slowly through the day.
    for (const plot of plots) {
      if (plot.crop !== null && plot.progress < 1) plot.progress = Math.min(1, plot.progress + growthRate(plot) * dt);
      plot.moisture = Math.max(0, plot.moisture - (dt / DAY_SECONDS) * 0.45);
    }

    // The gardener walks: keys steer, otherwise toward the bed under the pointer.
    const gardener = state.gardener;
    if (move.x !== 0 || move.y !== 0) {
      gardener.targetX = Math.min(GARDEN.x + GARDEN.cols * (GARDEN.bedW + GARDEN.gapX), Math.max(GARDEN.x, gardener.targetX + move.x * 260 * dt));
      gardener.targetY = Math.min(700, Math.max(110, gardener.targetY + move.y * 260 * dt));
    } else if (hover >= 0) {
      const rect = plotRect(hover);
      gardener.targetX = rect.x + rect.width / 2;
      gardener.targetY = rect.y + rect.height + 26;
    }
    const dx = gardener.targetX - gardener.x;
    const dy = gardener.targetY - gardener.y;
    const distance = Math.hypot(dx, dy);
    gardener.moving = distance > 2;
    if (gardener.moving) {
      const speed = Math.min(distance, 300 * dt);
      gardener.x += (dx / distance) * speed;
      gardener.y += (dy / distance) * speed;
    }

    // Particles fall and fade.
    for (let index = state.particles.length - 1; index >= 0; index -= 1) {
      const particle = state.particles[index];
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      if (particle.life <= 0) state.particles.splice(index, 1);
    }
    if (state.toastTime > 0) state.toastTime -= dt;
    if (state.daySummary !== null) {
      // The day summary card fades on its own after a while.
      state.daySummary.age = (state.daySummary.age ?? 0) + dt;
      if (state.daySummary.age > 6) state.daySummary = null;
    }
    return events;
  }

  reset();
  return {
    state, reset, step, useTool, endDay, buySeed, sellBasket,
    plotRect, plotAt, stageOf, cropById, sellPrice, say,
  };
}
