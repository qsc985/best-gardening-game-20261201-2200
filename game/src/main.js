// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and the year's summary,
// with a day-summary card inside play.
//
// ?seed=N fixes the garden's weeds and orders. ?shot=start|play|harvest|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CROPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_DAY, EVENT_ERROR, EVENT_HARVEST, EVENT_ORDER, EVENT_PLANT, EVENT_SEASON, EVENT_SELL, EVENT_WATER, EVENT_WEED, EVENT_YEAR, plotAt } from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, ACTION_SELL, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { time: 1.2, hover: -1, muted: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, renderer.toLogical);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let time = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant seeds, water them, harvest when they sparkle.');
  }

  function endYear() {
    screen = SCREEN_OVER;
    if (world.state.earned > best) {
      best = world.state.earned;
      saveBest(best);
    }
    announce(`The year is done. You earned ${world.state.earned} coins. Best ${best}.`);
  }

  /** Play the sound for what the world just did, and say it out loud. */
  function react(events) {
    if (events & EVENT_YEAR) { audio.season(); endYear(); return; }
    if (events & EVENT_SEASON) audio.season();
    if (events & EVENT_PLANT) audio.plant();
    if (events & EVENT_WATER) audio.water();
    if (events & EVENT_HARVEST) audio.harvest();
    if (events & EVENT_WEED) audio.weed();
    if (events & EVENT_SELL) audio.coin();
    if (events & EVENT_ORDER) audio.orderDone();
    if (events & EVENT_ERROR) audio.error();
    if (events & EVENT_DAY) announce(`Day ${world.state.day} of ${world.state.seasonIndex + 1}. The basket sold; a new order is up.`);
  }

  /** A click: a bed, a panel zone, or a screen's prompt. Returns true when it was used. */
  function handleClick(point) {
    // The day-summary card eats one click anywhere.
    if (world.state.daySummary !== null) {
      world.state.daySummary = null;
      audio.click();
      return true;
    }
    // Panel zones first: seed rows, buy buttons, toolbelt, sell, end day.
    const zones = renderer.panelZones();
    for (const zone of zones) {
      if (point.x >= zone.x && point.x < zone.x + zone.width && point.y >= zone.y && point.y < zone.y + zone.height) {
        if (zone.kind === 'seed') {
          world.state.selectedSeed = zone.id;
          world.state.tool = 'plant';
          audio.click();
        } else if (zone.kind === 'buy') {
          if (world.buySeed(zone.id)) audio.coin();
          else audio.error();
        } else if (zone.kind === 'tool') {
          world.state.tool = zone.id;
          audio.click();
        } else if (zone.kind === 'sell') {
          const sold = world.sellBasket();
          if (sold.earned > 0) {
            audio.coin();
            announce(`Sold ${sold.count} crops for ${sold.earned} coins.`);
          } else audio.error();
        } else if (zone.kind === 'endday') {
          react(world.endDay());
        }
        return true;
      }
    }
    // Otherwise a bed: use the selected tool on it.
    const bed = plotAt(point.x, point.y);
    if (bed >= 0) {
      const rect = world.plotRect(bed);
      world.state.gardener.targetX = rect.x + rect.width / 2;
      world.state.gardener.targetY = rect.y + rect.height + 26;
      react(world.useTool(bed));
      return true;
    }
    return false;
  }

  function handleKeys() {
    for (const code of input.takeKeys()) {
      if (code.startsWith('Digit')) {
        const index = Number(code.slice(5)) - 1;
        if (index >= 0 && index < CROPS.length) {
          world.state.selectedSeed = CROPS[index].id;
          world.state.tool = 'plant';
          audio.click();
        }
      } else if (code === 'KeyW') { world.state.tool = 'water'; audio.click(); }
      else if (code === 'KeyH') { world.state.tool = 'harvest'; audio.click(); }
      else if (code === 'KeyT') { world.state.tool = 'trowel'; audio.click(); }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) {
        audio.unlock();
        startGame();
      } else if (input.takeClick() !== null) {
        audio.unlock();
        startGame();
      }
      return;
    }
    if (actions & ACTION_PAUSE) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
      input.takeClick();
      return;
    }
    if (screen !== SCREEN_PLAY) {
      input.takeClick();
      return;
    }
    // The day-summary card eats one click or Space, then play resumes.
    if (world.state.daySummary !== null) {
      if ((actions & ACTION_CONFIRM) || input.takeClick() !== null) {
        world.state.daySummary = null;
        audio.click();
      }
      return;
    }
    if (actions & ACTION_END_DAY) react(world.endDay());
    else if (actions & ACTION_SELL) {
      const sold = world.sellBasket();
      if (sold.earned > 0) { audio.coin(); announce(`Sold ${sold.count} crops for ${sold.earned} coins.`); }
      else audio.error();
    }
    handleKeys();
    const click = input.takeClick();
    if (click !== null) {
      audio.unlock();
      handleClick(click);
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const hover = input.mouse.inside ? plotAt(input.mouse.x, input.mouse.y) : -1;
    const events = world.step(STEP, input.moveDirection(), hover);
    react(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += dt;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const hover = screen === SCREEN_PLAY && input.mouse.inside ? plotAt(input.mouse.x, input.mouse.y) : -1;
    renderer.draw(world.state, screen, best, { time, hover, muted: audio.isMuted() });
  }

  // Leaving the tab pauses a running game rather than letting the day run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Verdant Hollow. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
