// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. Every plant, the gardener, the
// watering can, the calendar and the panels are drawn with canvas shapes — no images,
// no fonts loaded, nothing over the network.
import {
  CROPS, DAYS_PER_SEASON, FIELD, FONT, GARDEN, PANEL, PALETTE, SEASONS,
} from './config.js';
import { cropById, plotRect, sellPrice, stageOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Panel sections, in playfield coordinates; panelZones() below shares them with input. */
const CALENDAR = { x: PANEL.x, y: PANEL.y, width: PANEL.width, height: 118 };
const SEEDS = { x: PANEL.x, y: 202, width: PANEL.width, height: 218 };
const BASKET = { x: PANEL.x, y: 432, width: PANEL.width, height: 92 };
const ORDER = { x: PANEL.x, y: 536, width: PANEL.width, height: 66 };
const TOOLBELT = { x: PANEL.x, y: 614, width: PANEL.width, height: 34 };
const END_DAY = { x: GARDEN.x, y: 664, width: 150, height: 40 };

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Playfield coordinates for a pointer position in client pixels. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - view.x / (window.devicePixelRatio || 1)) / (view.scale / (window.devicePixelRatio || 1)),
      y: (clientY - rect.top - view.y / (window.devicePixelRatio || 1)) / (view.scale / (window.devicePixelRatio || 1)),
    };
  }

  function text(value, x, y, size, color, align = 'left', weight = '') {
    const key = `${weight}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function circle(x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function ellipse(x, y, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function leaf(x, y, length, angle, color) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(length / 2, 0, length / 2, length / 4.5, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  // ---- scenery ----

  function drawSky(state) {
    const season = SEASONS[state.seasonIndex];
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, season.sky);
    gradient.addColorStop(0.55, season.skyLow);
    gradient.addColorStop(0.551, season.ground);
    gradient.addColorStop(1, season.ground);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // The sun arcs across the day; at dusk it sinks and the sky warms.
    const sunX = 120 + state.dayTime * 1040;
    const sunY = 150 - Math.sin(state.dayTime * Math.PI) * 90;
    const glow = context.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
    glow.addColorStop(0, 'rgba(255, 244, 180, 0.95)');
    glow.addColorStop(1, 'rgba(255, 244, 180, 0)');
    context.fillStyle = glow;
    context.fillRect(sunX - 90, sunY - 90, 180, 180);
    circle(sunX, sunY, 26, '#ffdf6b');
    circle(sunX, sunY, 20, '#ffe98a');
    // Rolling hills and a picket fence behind the beds.
    context.fillStyle = season.hill;
    context.beginPath();
    context.moveTo(0, 400);
    context.quadraticCurveTo(320, 330, 640, 392);
    context.quadraticCurveTo(960, 448, 1280, 372);
    context.lineTo(1280, 720);
    context.lineTo(0, 720);
    context.closePath();
    context.fill();
    context.fillStyle = season.ground;
    context.fillRect(0, 430, FIELD.width, FIELD.height - 430);
    context.fillStyle = '#e8dcc0';
    for (let x = 40; x < FIELD.width; x += 64) context.fillRect(x, 396, 10, 44);
    context.fillRect(0, 402, FIELD.width, 6);
    context.fillRect(0, 424, FIELD.width, 6);
    if (state.seasonIndex === 3) {
      // Winter dusts the hills white.
      context.fillStyle = 'rgba(255, 255, 255, 0.75)';
      context.fillRect(0, 430, FIELD.width, 26);
      for (let index = 0; index < 24; index += 1) {
        const flakeX = (index * 173) % FIELD.width;
        const flakeY = 60 + ((index * 97) % 320);
        circle(flakeX, flakeY, 2.5, 'rgba(255,255,255,0.9)');
      }
    }
  }

  // ---- crops ----

  /** One crop at one growth stage, rooted at (x, y) — the soil line under its stem. */
  function drawCrop(crop, stage, x, y, time) {
    const leafColor = crop.leaf;
    const sway = Math.sin(time * 1.4 + x * 0.05) * 2;
    if (stage === 0) {
      // Just sown: two tiny leaves breaking the soil.
      leaf(x - 4, y - 4, 12, -0.6, leafColor);
      leaf(x + 4, y - 4, 12, -2.5, leafColor);
      return;
    }
    const stemH = stage === 1 ? 14 : stage === 2 ? 26 : stage === 3 ? 38 : 44;
    context.strokeStyle = leafColor;
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(x, y);
    context.quadraticCurveTo(x + sway, y - stemH * 0.6, x + sway * 1.4, y - stemH);
    context.stroke();
    if (stage === 1) {
      leaf(x - 5, y - 10, 14, -0.7, leafColor);
      leaf(x + 5, y - 10, 14, -2.4, leafColor);
      return;
    }
    if (stage === 2) {
      leaf(x - 10, y - 16, 20, -0.8, leafColor);
      leaf(x + 10, y - 16, 20, -2.3, leafColor);
      leaf(x, y - 24, 18, -1.57, leafColor);
      return;
    }
    // Mature and ready plants: a leafy body, then the crop's own fruit.
    leaf(x - 16, y - 22, 26, -0.9, leafColor);
    leaf(x + 16, y - 22, 26, -2.2, leafColor);
    leaf(x - 8, y - 34, 24, -1.2, leafColor);
    leaf(x + 8, y - 34, 24, -1.9, leafColor);
    const topX = x + sway * 1.4;
    const topY = y - stemH;
    if (crop.kind === 'flower') {
      for (let petal = 0; petal < 8; petal += 1) {
        const angle = (petal / 8) * Math.PI * 2;
        ellipse(topX + Math.cos(angle) * 10, topY + Math.sin(angle) * 10, 7, 5, crop.fruit);
      }
      circle(topX, topY, 7, crop.accent);
    } else if (crop.kind === 'mint') {
      for (let sprig = 0; sprig < 5; sprig += 1) {
        leaf(topX - 12 + sprig * 6, topY - 4 - (sprig % 2) * 6, 14, -1.57 + (sprig - 2) * 0.3, crop.fruit);
      }
      circle(topX, topY - 8, 3, '#ffffff');
    } else if (crop.kind === 'berry') {
      circle(topX - 10, topY - 2, 6, crop.fruit);
      circle(topX + 9, topY - 6, 6, crop.fruit);
      circle(topX, topY - 12, 6, crop.fruit);
      circle(topX - 10, topY - 2, 2, crop.accent);
      circle(topX + 9, topY - 6, 2, crop.accent);
    } else if (crop.kind === 'pepper') {
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.moveTo(topX - 12, topY - 4);
      context.quadraticCurveTo(topX - 16, topY + 14, topX - 9, topY + 18);
      context.quadraticCurveTo(topX - 4, topY + 8, topX - 12, topY - 4);
      context.fill();
      context.beginPath();
      context.moveTo(topX + 12, topY - 2);
      context.quadraticCurveTo(topX + 17, topY + 16, topX + 9, topY + 20);
      context.quadraticCurveTo(topX + 4, topY + 9, topX + 12, topY - 2);
      context.fill();
    } else if (crop.kind === 'melon') {
      ellipse(topX, y - 8, 22, 17, crop.fruit);
      context.strokeStyle = crop.accent;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(topX, y - 8, 15, -0.6, 0.6);
      context.stroke();
      context.beginPath();
      context.arc(topX, y - 8, 15, Math.PI - 0.6, Math.PI + 0.6);
      context.stroke();
    } else if (crop.kind === 'carrot') {
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.moveTo(topX - 8, y - 4);
      context.lineTo(topX + 8, y - 4);
      context.lineTo(topX, y + 14);
      context.closePath();
      context.fill();
      // A little star on the leafy top, so it reads at a glance.
      context.fillStyle = crop.accent;
      context.beginPath();
      for (let point = 0; point < 10; point += 1) {
        const angle = (point / 10) * Math.PI * 2 - Math.PI / 2;
        const radius = point % 2 === 0 ? 9 : 4;
        const px = topX + Math.cos(angle) * radius;
        const py = topY - 6 + Math.sin(angle) * radius;
        if (point === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
    } else if (crop.kind === 'turnip') {
      ellipse(topX, y - 6, 15, 12, crop.fruit);
      ellipse(topX, y - 10, 10, 6, crop.accent);
    }
    if (stage === 4) {
      // Ripe crops sparkle so the eye finds them.
      for (let spark = 0; spark < 3; spark += 1) {
        const angle = time * 2 + spark * 2.1;
        const sx = x + Math.cos(angle) * 22;
        const sy = y - 24 + Math.sin(angle * 1.3) * 16;
        const size = 2 + Math.sin(time * 4 + spark) * 1;
        circle(sx, sy, Math.max(1, size), '#fff8b0');
      }
    }
  }

  function drawWeed(x, y, time) {
    const sway = Math.sin(time * 2 + x) * 2;
    context.strokeStyle = '#5a7a3a';
    context.lineWidth = 3;
    for (let blade = -1; blade <= 1; blade += 1) {
      context.beginPath();
      context.moveTo(x + blade * 8, y);
      context.quadraticCurveTo(x + blade * 10 + sway, y - 14, x + blade * 14 + sway, y - 26);
      context.stroke();
    }
    circle(x + 14 + sway, y - 26, 3, '#8a9a4a');
  }

  function drawBeds(state, time, hover) {
    for (let index = 0; index < state.plots.length; index += 1) {
      const plot = state.plots[index];
      const rect = plotRect(index);
      const moist = plot.moisture >= 0.35;
      context.fillStyle = '#8a6a45';
      roundRect(context, rect.x - 3, rect.y - 3, rect.width + 6, rect.height + 6, 10);
      context.fill();
      context.fillStyle = moist ? '#5a3a22' : '#7a5236';
      roundRect(context, rect.x, rect.y, rect.width, rect.height, 8);
      context.fill();
      // Furrows.
      context.strokeStyle = 'rgba(0,0,0,0.18)';
      context.lineWidth = 2;
      for (let furrow = 1; furrow <= 3; furrow += 1) {
        const fy = rect.y + (furrow * rect.height) / 4;
        context.beginPath();
        context.moveTo(rect.x + 8, fy);
        context.lineTo(rect.x + rect.width - 8, fy);
        context.stroke();
      }
      if (plot.moisture >= 0.85) {
        // Freshly watered soil glistens.
        context.fillStyle = 'rgba(120, 180, 255, 0.25)';
        roundRect(context, rect.x, rect.y, rect.width, rect.height, 8);
        context.fill();
      }
      const centreX = rect.x + rect.width / 2;
      const soilY = rect.y + rect.height - 14;
      if (plot.crop !== null) {
        drawCrop(cropById(plot.crop), stageOf(plot), centreX, soilY, time);
      } else if (plot.weed) {
        drawWeed(centreX - 10, soilY, time);
        drawWeed(centreX + 16, soilY - 4, time + 1);
      }
      if (hover === index) {
        context.strokeStyle = '#fff8b0';
        context.lineWidth = 3;
        roundRect(context, rect.x - 2, rect.y - 2, rect.width + 4, rect.height + 4, 10);
        context.stroke();
      }
    }
  }

  // ---- the gardener ----

  function drawWateringCan(x, y, tilt) {
    context.save();
    context.translate(x, y);
    context.rotate(tilt);
    context.fillStyle = '#3a7bd5';
    roundRect(context, -14, -12, 26, 18, 5);
    context.fill();
    context.fillStyle = '#2a5da8';
    context.beginPath();
    context.moveTo(12, -8);
    context.lineTo(26, -16);
    context.lineTo(28, -11);
    context.lineTo(12, -2);
    context.closePath();
    context.fill();
    circle(28, -14, 4, '#7fb8f0');
    context.strokeStyle = '#2a5da8';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(-14, -4, 8, Math.PI * 0.5, Math.PI * 1.5);
    context.stroke();
    context.restore();
  }

  function drawGardener(state, time) {
    const gardener = state.gardener;
    const bob = gardener.moving ? Math.abs(Math.sin(time * 9)) * 3 : Math.sin(time * 1.6) * 1;
    const x = gardener.x;
    const y = gardener.y - bob;
    // Shadow.
    ellipse(x, gardener.y + 2, 20, 6, 'rgba(0,0,0,0.25)');
    // Legs and overalls.
    context.fillStyle = '#3a5a8a';
    context.fillRect(x - 11, y - 26, 9, 26);
    context.fillRect(x + 2, y - 26, 9, 26);
    context.fillStyle = '#4a6ea8';
    roundRect(context, x - 13, y - 48, 26, 26, 6);
    context.fill();
    // Shirt sleeves and arms.
    context.fillStyle = '#e8e0c8';
    context.fillRect(x - 18, y - 46, 7, 20);
    context.fillRect(x + 11, y - 46, 7, 20);
    // Head and straw hat.
    circle(x, y - 56, 11, '#f0c8a0');
    context.fillStyle = '#e8c860';
    ellipse(x, y - 62, 17, 5, '#e8c860');
    context.fillStyle = '#d8b040';
    context.beginPath();
    context.arc(x, y - 63, 10, Math.PI, 0);
    context.fill();
    // The tool in hand, always visible: the can when watering, a basket for harvest,
    // a trowel for weeds, a seed pouch for planting.
    if (state.tool === 'water') drawWateringCan(x + 20, y - 30, -0.35);
    else if (state.tool === 'harvest') {
      context.fillStyle = '#8a6a3a';
      context.beginPath();
      context.moveTo(x + 12, y - 34);
      context.lineTo(x + 34, y - 34);
      context.lineTo(x + 30, y - 16);
      context.lineTo(x + 16, y - 16);
      context.closePath();
      context.fill();
      context.strokeStyle = '#6a4a2a';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(x + 23, y - 34, 8, Math.PI, 0);
      context.stroke();
    } else if (state.tool === 'trowel') {
      context.save();
      context.translate(x + 20, y - 30);
      context.rotate(-0.6);
      context.fillStyle = '#c8c8c8';
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(10, -12);
      context.lineTo(16, 0);
      context.closePath();
      context.fill();
      context.fillStyle = '#8a5a2a';
      context.fillRect(-2, 0, 5, 10);
      context.restore();
    } else {
      context.fillStyle = '#c8a860';
      context.beginPath();
      context.moveTo(x + 12, y - 36);
      context.lineTo(x + 30, y - 36);
      context.lineTo(x + 27, y - 18);
      context.lineTo(x + 15, y - 18);
      context.closePath();
      context.fill();
      context.strokeStyle = '#8a6a3a';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x + 12, y - 36);
      context.lineTo(x + 30, y - 36);
      context.stroke();
    }
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      const alpha = Math.max(0, Math.min(1, particle.life * 2));
      if (particle.kind === 'drop') {
        context.fillStyle = `rgba(120, 180, 255, ${alpha})`;
        context.beginPath();
        context.ellipse(particle.x, particle.y, 3, 5, 0, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillStyle = `rgba(255, 248, 176, ${alpha})`;
        context.beginPath();
        context.moveTo(particle.x, particle.y - 4);
        context.lineTo(particle.x + 2, particle.y);
        context.lineTo(particle.x, particle.y + 4);
        context.lineTo(particle.x - 2, particle.y);
        context.closePath();
        context.fill();
      }
    }
  }

  // ---- top bar and hint bar ----

  function drawTopBar(state, muted) {
    context.fillStyle = PALETTE.topbar;
    context.fillRect(0, 0, FIELD.width, 64);
    text('Verdant Hollow', 24, 42, 30, PALETTE.topbarText, 'left', 'bold');
    const season = SEASONS[state.seasonIndex];
    text(`${season.name}  ·  Day ${state.day} of ${DAYS_PER_SEASON}`, 330, 40, 22, '#c8e8b8');
    // The day's sun bar.
    context.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(context, 560, 26, 180, 12, 6);
    context.fill();
    context.fillStyle = '#ffdf6b';
    roundRect(context, 560, 26, 180 * state.dayTime, 12, 6);
    context.fill();
    circle(560 + 180 * state.dayTime, 32, 9, '#ffe98a');
    circle(800, 32, 11, '#f2c94c');
    text('c', 800, 36, 13, '#7a5a00', 'center', 'bold');
    text(String(state.coins), 818, 41, 24, PALETTE.topbarText, 'left', 'bold');
    text(`Score ${state.earned}`, 950, 40, 20, '#c8e8b8');
    text(muted ? 'M · muted' : 'M · sound', 1180, 40, 18, '#9ab89a', 'right');
  }

  function drawHintBar(state) {
    context.fillStyle = 'rgba(46, 74, 46, 0.92)';
    context.fillRect(0, 664, FIELD.width, 56);
    const tool = state.tool === 'plant' ? `Plant ${cropById(state.selectedSeed).name} (1-7 pick a seed)` : state.tool === 'water' ? 'Watering can' : state.tool === 'harvest' ? 'Harvest' : 'Trowel';
    text(`Click a bed to ${tool.toLowerCase()}  ·  1-7 seeds · W water · H harvest · T trowel · N end day · C sell basket · P pause`, 24, 700, 19, '#e8f5d8');
  }

  // ---- side panel ----

  function drawPanelBox(box, title) {
    context.fillStyle = PALETTE.panel;
    roundRect(context, box.x, box.y, box.width, box.height, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, box.x, box.y, box.width, box.height, 10);
    context.stroke();
    text(title, box.x + 14, box.y + 24, 17, PALETTE.ink, 'left', 'bold');
  }

  function drawCalendar(state) {
    drawPanelBox(CALENDAR, 'Season Calendar');
    // Four season chips; the current one is filled.
    const chipW = 76;
    for (let index = 0; index < SEASONS.length; index += 1) {
      const cx = CALENDAR.x + 12 + index * (chipW + 6);
      const cy = CALENDAR.y + 34;
      const current = index === state.seasonIndex;
      context.fillStyle = current ? SEASONS[index].accent : '#e8e0c8';
      roundRect(context, cx, cy, chipW, 26, 13);
      context.fill();
      text(SEASONS[index].name, cx + chipW / 2, cy + 18, 14, current ? '#ffffff' : PALETTE.muted, 'center', current ? 'bold' : '');
    }
    // The week's seven days: past days filled, today ringed.
    for (let day = 1; day <= DAYS_PER_SEASON; day += 1) {
      const dx = CALENDAR.x + 30 + (day - 1) * 44;
      const dy = CALENDAR.y + 86;
      if (day < state.day) circle(dx, dy, 11, SEASONS[state.seasonIndex].accent);
      else if (day === state.day) {
        circle(dx, dy, 13, '#ffffff');
        context.strokeStyle = SEASONS[state.seasonIndex].accent;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(dx, dy, 12, 0, Math.PI * 2);
        context.stroke();
      } else circle(dx, dy, 11, '#e8e0c8');
      text(String(day), dx, dy + 5, 13, day <= state.day ? '#ffffff' : PALETTE.muted, 'center', day === state.day ? 'bold' : '');
    }
  }

  /** A pocket-sized portrait of a crop for the seed shelf: leaves plus its fruit. */
  function drawSeedIcon(crop, x, y) {
    leaf(x - 4, y + 2, 10, -0.7, crop.leaf);
    leaf(x + 4, y + 2, 10, -2.4, crop.leaf);
    if (crop.kind === 'flower') {
      for (let petal = 0; petal < 6; petal += 1) {
        const angle = (petal / 6) * Math.PI * 2;
        ellipse(x + Math.cos(angle) * 5, y - 6 + Math.sin(angle) * 5, 3.5, 2.5, crop.fruit);
      }
      circle(x, y - 6, 3, crop.accent);
    } else if (crop.kind === 'mint') {
      circle(x - 3, y - 6, 3, crop.fruit);
      circle(x + 3, y - 6, 3, crop.fruit);
      circle(x, y - 9, 3, crop.fruit);
    } else if (crop.kind === 'berry') {
      circle(x - 3, y - 6, 3.5, crop.fruit);
      circle(x + 3, y - 6, 3.5, crop.fruit);
    } else if (crop.kind === 'pepper') {
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.moveTo(x - 3, y - 10);
      context.quadraticCurveTo(x - 5, y - 1, x - 2, y + 1);
      context.quadraticCurveTo(x + 1, y - 3, x - 3, y - 10);
      context.fill();
      context.beginPath();
      context.moveTo(x + 3, y - 10);
      context.quadraticCurveTo(x + 5, y - 1, x + 2, y + 1);
      context.quadraticCurveTo(x - 1, y - 3, x + 3, y - 10);
      context.fill();
    } else if (crop.kind === 'melon') {
      circle(x, y - 4, 7, crop.fruit);
      context.strokeStyle = crop.accent;
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(x, y - 4, 4, -0.6, 0.6);
      context.stroke();
    } else if (crop.kind === 'carrot') {
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.moveTo(x - 4, y - 2);
      context.lineTo(x + 4, y - 2);
      context.lineTo(x, y + 7);
      context.closePath();
      context.fill();
      circle(x, y - 7, 3, crop.accent);
    } else if (crop.kind === 'turnip') {
      circle(x, y - 4, 7, crop.fruit);
      circle(x, y - 6, 4, crop.accent);
    }
  }

  /** The seed shelf: one row per crop, with its count, price and a buy button. */
  function drawSeeds(state) {
    drawPanelBox(SEEDS, 'Seed Shelf — click a row, + buys');
    for (let index = 0; index < CROPS.length; index += 1) {
      const crop = CROPS[index];
      const rowY = SEEDS.y + 34 + index * 26;
      const selected = state.selectedSeed === crop.id;
      if (selected) {
        context.fillStyle = '#e8f5d8';
        roundRect(context, SEEDS.x + 6, rowY - 2, SEEDS.width - 12, 24, 6);
        context.fill();
      }
      drawSeedIcon(crop, SEEDS.x + 28, rowY + 12);
      text(crop.name, SEEDS.x + 46, rowY + 16, 15, PALETTE.ink, 'left', selected ? 'bold' : '');
      text(`×${state.seeds[crop.id]}`, SEEDS.x + 190, rowY + 16, 15, state.seeds[crop.id] > 0 ? PALETTE.ink : '#c05030');
      const inSeason = crop.seasons.includes(state.seasonIndex);
      text(inSeason ? 'in season' : 'off season', SEEDS.x + 226, rowY + 16, 13, inSeason ? '#4a8a3a' : PALETTE.muted);
      context.fillStyle = state.coins >= crop.seedCost ? '#5da24a' : '#c8c0a8';
      roundRect(context, SEEDS.x + 300, rowY - 1, 40, 22, 6);
      context.fill();
      text(`+${crop.seedCost}c`, SEEDS.x + 320, rowY + 15, 13, '#ffffff', 'center', 'bold');
    }
  }

  function drawBasket(state) {
    drawPanelBox(BASKET, 'Harvest Basket');
    let total = 0;
    let count = 0;
    const parts = [];
    for (const crop of CROPS) {
      const amount = state.basket[crop.id];
      if (amount > 0) {
        const value = amount * sellPrice(crop, state.seasonIndex);
        total += value;
        count += amount;
        parts.push(`${amount}× ${crop.name}`);
      }
    }
    if (count === 0) text('Nothing picked yet — ripe crops sparkle.', BASKET.x + 14, BASKET.y + 56, 15, PALETTE.muted);
    else {
      text(parts.join('   '), BASKET.x + 14, BASKET.y + 54, 15, PALETTE.ink);
      text(`Worth ${total}c at market`, BASKET.x + 14, BASKET.y + 78, 15, '#4a8a3a', 'left', 'bold');
    }
    context.fillStyle = count > 0 ? '#e8a81e' : '#c8c0a8';
    roundRect(context, BASKET.x + BASKET.width - 108, BASKET.y + BASKET.height - 34, 96, 26, 6);
    context.fill();
    text('Sell (C)', BASKET.x + BASKET.width - 60, BASKET.y + BASKET.height - 16, 14, '#ffffff', 'center', 'bold');
  }

  function drawOrder(state) {
    drawPanelBox(ORDER, "Today's Market Order");
    const order = state.order;
    if (order === null) return;
    const crop = cropById(order.cropId);
    if (order.done) text(`Done! ${order.need}× ${crop.name} — +${order.reward}c earned.`, ORDER.x + 14, ORDER.y + 52, 15, '#4a8a3a', 'left', 'bold');
    else text(`Harvest ${order.need}× ${crop.name}  (${order.have}/${order.need})  — reward ${order.reward}c`, ORDER.x + 14, ORDER.y + 52, 15, PALETTE.ink);
  }

  function drawToolbelt(state) {
    const tools = ['plant', 'water', 'harvest', 'trowel'];
    const labels = { plant: 'Plant', water: 'Water (W)', harvest: 'Harvest (H)', trowel: 'Trowel (T)' };
    const buttonW = 82;
    for (let index = 0; index < tools.length; index += 1) {
      const tool = tools[index];
      const bx = TOOLBELT.x + 6 + index * (buttonW + 6);
      const active = state.tool === tool;
      context.fillStyle = active ? '#5da24a' : '#e8e0c8';
      roundRect(context, bx, TOOLBELT.y, buttonW, TOOLBELT.height, 8);
      context.fill();
      text(labels[tool], bx + buttonW / 2, TOOLBELT.y + 22, 14, active ? '#ffffff' : PALETTE.ink, 'center', active ? 'bold' : '');
    }
  }

  function drawSidePanel(state) {
    drawCalendar(state);
    drawSeeds(state);
    drawBasket(state);
    drawOrder(state);
    drawToolbelt(state);
    // End the day.
    context.fillStyle = '#e8a81e';
    roundRect(context, END_DAY.x, END_DAY.y, END_DAY.width, END_DAY.height, 8);
    context.fill();
    text('End Day (N)', END_DAY.x + END_DAY.width / 2, END_DAY.y + 27, 17, '#ffffff', 'center', 'bold');
  }

  function drawToast(state) {
    if (state.toastTime <= 0 || state.toast === '') return;
    context.font = `16px ${FONT}`;
    const width = context.measureText(state.toast).width + 32;
    context.fillStyle = 'rgba(46, 74, 46, 0.9)';
    roundRect(context, (FIELD.width - width) / 2, 620, width, 34, 17);
    context.fill();
    text(state.toast, FIELD.width / 2, 643, 16, '#fdf6e3', 'center');
  }

  function drawDaySummary(state) {
    const summary = state.daySummary;
    if (summary === null) return;
    context.fillStyle = 'rgba(30, 40, 30, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const width = 460;
    const height = 190;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, width, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, x, y, width, height, 14);
    context.stroke();
    text(`${summary.season} — Day ${summary.day} done`, x + width / 2, y + 44, 26, PALETTE.ink, 'center', 'bold');
    text(`Sold ${summary.sold} crop${summary.sold === 1 ? '' : 's'} at market for ${summary.earned} coins.`, x + width / 2, y + 88, 19, PALETTE.ink, 'center');
    text('A new market order is on the board.', x + width / 2, y + 122, 17, PALETTE.muted, 'center');
    text('Click or press Space to keep gardening', x + width / 2, y + 158, 16, '#4a8a3a', 'center');
  }

  // ---- screens ----

  function drawCentrePanel(title, lines, prompt) {
    const width = 640;
    const height = 130 + lines.length * 36 + 70;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(30, 40, 30, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    roundRect(context, x, y, width, height, 16);
    context.stroke();
    text(title, FIELD.width / 2, y + 74, 46, PALETTE.ink, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 128 + index * 36, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 36, 22, '#4a8a3a', 'center', 'bold');
  }

  const TITLE_LINES = [
    'A year of seeds, seasons and supper in one little garden.',
    'Plant, water, harvest — sell at market, fill the daily order,',
    'and mind the weeds. Crops love their season and pay double in it.',
    'Click a bed to use your tool. Keys: 1-7 seeds · W water · H harvest',
    'T trowel · N end day · C sell basket · P pause · M sound',
  ];

  /** Paint one frame: the garden, then the HUD, panels and the screen's overlay. */
  function draw(state, screen, best, ui) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#2e4a2e';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawBeds(state, ui.time, screen === SCREEN_PLAY ? ui.hover : -1);
    drawGardener(state, ui.time);
    drawParticles(state);
    drawTopBar(state, ui.muted);
    drawSidePanel(state);
    drawHintBar(state);
    drawToast(state);
    if (screen === SCREEN_TITLE) {
      const lines = [...TITLE_LINES];
      if (best > 0) lines.push(`Best year so far: ${best} coins earned.`);
      drawCentrePanel('Verdant Hollow', lines, 'Press Space or click to start');
    } else if (screen === SCREEN_PAUSED) {
      drawCentrePanel('Paused', ['The garden will wait for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const lines = [
        'A full year in Verdant Hollow.',
        `${state.harvested} crops harvested, ${state.planted} planted, ${state.watered} waterings.`,
        `Coins earned all year: ${state.earned}.`,
        best > state.earned ? `Best year: ${best} coins.` : 'A new best year!',
      ];
      drawCentrePanel('The Year in the Garden', lines, 'Press Space or click to plant a new year');
    } else if (state.daySummary !== null) {
      drawDaySummary(state);
    }
  }

  /**
   * The clickable zones of the side panel and the end-day button, in playfield
   * coordinates, so the loop can answer clicks without knowing the layout.
   */
  function panelZones() {
    const zones = [];
    for (let index = 0; index < CROPS.length; index += 1) {
      const crop = CROPS[index];
      const rowY = SEEDS.y + 34 + index * 26;
      zones.push({ kind: 'seed', id: crop.id, x: SEEDS.x + 6, y: rowY - 2, width: 286, height: 24 });
      zones.push({ kind: 'buy', id: crop.id, x: SEEDS.x + 300, y: rowY - 1, width: 40, height: 22 });
    }
    zones.push({ kind: 'sell', x: BASKET.x + BASKET.width - 108, y: BASKET.y + BASKET.height - 34, width: 96, height: 26 });
    const tools = ['plant', 'water', 'harvest', 'trowel'];
    for (let index = 0; index < tools.length; index += 1) {
      zones.push({ kind: 'tool', id: tools[index], x: TOOLBELT.x + 6 + index * 88, y: TOOLBELT.y, width: 82, height: TOOLBELT.height });
    }
    zones.push({ kind: 'endday', x: END_DAY.x, y: END_DAY.y, width: END_DAY.width, height: END_DAY.height });
    return zones;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical, panelZones };
}
