// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Everything is drawn with canvas paths — no images, no fonts to load — so the game
// never waits on the network.

import { CAN, DAYS_PER_SEASON, FIELD, FONT, PALETTE } from './config.js';
import { CROPS, cropById, sellPrice } from './crops.js';
import { SEASONS, dayInSeason, seasonOf } from './seasons.js';
import { isMature, stageOf } from './soil.js';
import {
  BUTTONS, CALENDAR, GOAL_BOX, HARVEST_BOX, PANEL, POND, SELL_BUTTON, TOP_BAR, plotRect,
  seedBuyRect, seedRowRect,
} from './ui.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_SEASON = 'season';
export const SCREEN_OVER = 'over';

function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const toasts = [];
  const particles = [];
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

  function text(value, x, y, size, color, align, bold) {
    const key = size + (bold ? 'b' : '');
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align ?? 'left';
    ctx.fillText(value, x, y);
  }

  /** A toast floating up from a spot in the field. */
  function addToast(message, x, y) {
    toasts.push({ message, x, y, ttl: 1.6 });
  }

  /** A burst of sparks or droplets at a spot in the field. */
  function burst(x, y, kind) {
    const colors = kind === 'water' ? ['#4fc3f7', '#8fd0f2', '#bfe9ff']
      : kind === 'harvest' ? ['#f2c94c', '#ffe08a', '#fff3d6']
      : ['#8fd694', '#c9f2c9', '#ffffff'];
    for (let i = 0; i < 14; i += 1) {
      const angle = (i / 14) * Math.PI * 2 + hash2(i, 7);
      const speed = 40 + hash2(i, 3) * 90;
      particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        ttl: 0.7 + hash2(i, 11) * 0.4,
        max: 1.1,
        color: colors[i % colors.length],
        size: 3 + hash2(i, 5) * 4,
      });
    }
  }

  function drawSky(season, weather, time) {
    const grad = ctx.createLinearGradient(0, 0, 0, 300);
    grad.addColorStop(0, season.sky);
    grad.addColorStop(1, '#fff8e7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(1180, 62, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 77, 0.35)';
    ctx.beginPath();
    ctx.arc(1180, 62, 44, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const [baseX, y, s] of [[180, 66, 1], [620, 40, 0.7], [980, 96, 0.85]]) {
      const x = ((baseX + time * 9) % 1500) - 110;
      ctx.beginPath();
      ctx.ellipse(x, y, 52 * s, 18 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 34 * s, y + 6, 36 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (weather === 'rain') {
      ctx.strokeStyle = season.id === 'winter' ? 'rgba(255,255,255,0.8)' : 'rgba(120,180,230,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 42; i += 1) {
        const x = (i * 97 + time * 260) % 1320 - 20;
        const y = (i * 53 + time * 620) % 760 - 20;
        if (season.id === 'winter') {
          ctx.moveTo(x, y);
          ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        } else {
          ctx.moveTo(x, y);
          ctx.lineTo(x - 6, y + 16);
        }
      }
      ctx.stroke();
    }
  }

  function drawGround(season, time) {
    ctx.fillStyle = season.grass;
    ctx.fillRect(0, 58, FIELD.width, FIELD.height - 58);
    // Grass speckles, placed by a hash so they never jump between frames.
    for (let gx = 0; gx < 48; gx += 1) {
      for (let gy = 0; gy < 26; gy += 1) {
        const h = hash2(gx, gy);
        if (h < 0.22) {
          ctx.fillStyle = h < 0.11 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.10)';
          ctx.beginPath();
          ctx.arc(14 + gx * 27, 66 + gy * 26, 3 + h * 22, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // A dirt path the gardener walks.
    ctx.fillStyle = '#d9b380';
    roundRect(ctx, 30, 452, 700, 196, 18);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let i = 0; i < 24; i += 1) {
      ctx.beginPath();
      ctx.arc(60 + hash2(i, 2) * 640, 470 + hash2(i, 9) * 160, 4 + hash2(i, 4) * 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // The pond, where the can is refilled.
    ctx.fillStyle = '#3f8fd2';
    ctx.beginPath();
    ctx.ellipse(POND.x + POND.width / 2, POND.y + POND.height / 2, POND.width / 2, POND.height / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7cc0ee';
    ctx.beginPath();
    ctx.ellipse(POND.x + POND.width / 2, POND.y + POND.height / 2 - 8, POND.width / 2 - 22, POND.height / 2 - 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const r = 26 + i * 18 + ((time * 14) % 18);
      ctx.beginPath();
      ctx.ellipse(POND.x + POND.width / 2, POND.y + POND.height / 2, r, r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    text('Pond — click to refill the can', POND.x + POND.width / 2, POND.y + POND.height + 18, 15, '#2c5a7c', 'center');
    // A flower border along the bottom.
    for (let fx = 24; fx < 1240; fx += 52) {
      const h = hash2(fx, 1);
      const colors = ['#ef476f', '#f2c94c', '#ffffff', '#b388ff'];
      ctx.fillStyle = colors[Math.floor(h * colors.length)];
      ctx.beginPath();
      ctx.arc(fx, 700, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f9e4d';
      ctx.fillRect(fx - 1, 700, 2, 12);
    }
  }

  /** One crop plant, centred at (cx, cy), drawn at `scale` for its stage. */
  function drawCrop(crop, stage, cx, cy, scale) {
    const s = scale ?? 1;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    if (stage === 0) {
      ctx.fillStyle = '#8a5a33';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = crop.stem;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -2);
      ctx.quadraticCurveTo(-7, -12, -10, -14);
      ctx.moveTo(4, -2);
      ctx.quadraticCurveTo(7, -12, 10, -14);
      ctx.stroke();
      ctx.fillStyle = crop.leaf;
      ctx.beginPath();
      ctx.ellipse(-10, -14, 5, 3, -0.6, 0, Math.PI * 2);
      ctx.ellipse(10, -14, 5, 3, 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    // Stem and leaves, taller with the stage.
    const height = stage === 1 ? 22 : stage === 2 ? 38 : 48;
    ctx.strokeStyle = crop.stem;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(3, -height / 2, 0, -height);
    ctx.stroke();
    ctx.fillStyle = crop.leaf;
    const leaves = stage === 1 ? 2 : stage === 2 ? 4 : 6;
    for (let i = 0; i < leaves; i += 1) {
      const angle = -Math.PI / 2 + (i - (leaves - 1) / 2) * 0.55;
      const lx = Math.cos(angle) * 16;
      const ly = -height * 0.55 + Math.sin(angle) * 14;
      ctx.beginPath();
      ctx.ellipse(lx, ly, 11, 5, angle, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage === 3) {
      ctx.fillStyle = crop.fruit;
      if (crop.id === 'sunflower') {
        for (let p = 0; p < 10; p += 1) {
          const a = (p / 10) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * 16, -height - 2 + Math.sin(a) * 16, 7, 4, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#8a5a33';
        ctx.beginPath();
        ctx.arc(0, -height - 2, 11, 0, Math.PI * 2);
        ctx.fill();
      } else if (crop.id === 'pumpkin') {
        ctx.beginPath();
        ctx.ellipse(0, -6, 22, 15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 2;
        for (const off of [-9, 0, 9]) {
          ctx.beginPath();
          ctx.ellipse(off, -6, 6, 15, 0, -Math.PI / 2, Math.PI / 2);
          ctx.stroke();
        }
      } else if (crop.id === 'carrot') {
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 16);
        ctx.closePath();
        ctx.fill();
      } else if (crop.id === 'radish') {
        ctx.beginPath();
        ctx.arc(0, 2, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 8, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Tomato and strawberry: a cluster of round fruit.
        for (const [fx, fy, r] of [[-12, -14, 7], [10, -20, 7], [2, -30, 6]]) {
          ctx.beginPath();
          ctx.arc(fx, fy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawPlots(state) {
    for (let index = 0; index < state.plots.length; index += 1) {
      const plot = state.plots[index];
      const rect = plotRect(index);
      ctx.fillStyle = plot.moisture >= 40 ? PALETTE.soilWet : PALETTE.soilDry;
      roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 14);
      ctx.fill();
      ctx.strokeStyle = PALETTE.soilEdge;
      ctx.lineWidth = 3;
      roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 14);
      ctx.stroke();
      // Furrows.
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 2;
      for (let f = 1; f < 4; f += 1) {
        const y = rect.y + (rect.height / 4) * f;
        ctx.beginPath();
        ctx.moveTo(rect.x + 10, y);
        ctx.lineTo(rect.x + rect.width - 10, y);
        ctx.stroke();
      }
      if (plot.crop !== null) {
        const crop = cropById(plot.crop.id);
        drawCrop(crop, stageOf(plot.crop), rect.x + rect.width / 2, rect.y + rect.height - 22, 1);
        if (isMature(plot.crop)) {
          // A golden ring says "ready to pick".
          ctx.strokeStyle = '#ffd94d';
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 6]);
          roundRect(ctx, rect.x + 4, rect.y + 4, rect.width - 8, rect.height - 8, 10);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (plot.moisture < 40 && !plot.weed) {
          // A thirsty crop asks for water.
          text('💧', rect.x + rect.width - 16, rect.y + 24, 20, '#ffffff', 'center');
        }
      }
      if (plot.weed) {
        ctx.strokeStyle = '#2f7d32';
        ctx.lineWidth = 3;
        ctx.beginPath();
        const wx = rect.x + rect.width / 2;
        const wy = rect.y + rect.height - 20;
        for (const [dx, h] of [[-14, 26], [-5, 34], [5, 30], [14, 24]]) {
          ctx.moveTo(wx + dx, wy);
          ctx.quadraticCurveTo(wx + dx + 4, wy - h / 2, wx + dx - 2, wy - h);
        }
        ctx.stroke();
        text('weed — click to clear', rect.x + rect.width / 2, rect.y + 18, 13, '#ffffff', 'center');
      }
    }
  }

  function drawGardener(state, time) {
    const g = state.gardener;
    const bob = g.moving ? Math.sin(time * 14) * 2 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(g.x, g.y + 24, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    const step = g.moving ? Math.sin(time * 14) * 4 : 0;
    ctx.fillStyle = '#5b4a68';
    ctx.fillRect(g.x - 10, g.y + 8 + step * 0.4, 8, 14);
    ctx.fillRect(g.x + 2, g.y + 8 - step * 0.4, 8, 14);
    // Body: shirt and green apron.
    ctx.fillStyle = '#e8b4b8';
    roundRect(ctx, g.x - 14, g.y - 12 + bob, 28, 24, 9);
    ctx.fill();
    ctx.fillStyle = '#3f9e4d';
    roundRect(ctx, g.x - 11, g.y - 4 + bob, 22, 16, 6);
    ctx.fill();
    // Head and straw hat.
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath();
    ctx.arc(g.x, g.y - 20 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c84a';
    ctx.beginPath();
    ctx.ellipse(g.x, g.y - 26 + bob, 18, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(g.x, g.y - 28 + bob, 9, Math.PI, 0);
    ctx.fill();
    // The watering can, in hand on the facing side.
    const canX = g.x + g.dir * 18;
    const canY = g.y - 4 + bob;
    const tilt = g.watering > 0 ? -0.6 : -0.15;
    ctx.save();
    ctx.translate(canX, canY);
    ctx.rotate(tilt * g.dir);
    ctx.fillStyle = '#7fa8c9';
    roundRect(ctx, -9, -7, 18, 13, 4);
    ctx.fill();
    ctx.strokeStyle = '#5d7f9e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(9 * g.dir, -2);
    ctx.lineTo(20 * g.dir, 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-9, -1, 5, Math.PI / 2, Math.PI * 1.5);
    ctx.stroke();
    ctx.restore();
    // Droplets while watering.
    if (g.watering > 0) {
      ctx.fillStyle = '#4fc3f7';
      for (let i = 0; i < 5; i += 1) {
        const t = ((time * 2.2 + i * 0.2) % 1);
        const dx = canX + g.dir * (20 + t * 26);
        const dy = canY + 4 + t * t * 46;
        ctx.beginPath();
        ctx.arc(dx, dy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawCalendar(day) {
    const season = seasonOf(day);
    const inSeason = dayInSeason(day);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    roundRect(ctx, CALENDAR.x, CALENDAR.y, CALENDAR.width, CALENDAR.height, 9);
    ctx.fill();
    const segW = CALENDAR.width / 4;
    for (let s = 0; s < 4; s += 1) {
      const x = CALENDAR.x + s * segW;
      const isCurrent = SEASONS[s].id === season.id;
      ctx.fillStyle = SEASONS[s].accent;
      roundRect(ctx, x + 2, CALENDAR.y + 2, segW - 4, CALENDAR.height - 4, 7);
      ctx.fill();
      if (isCurrent) {
        ctx.strokeStyle = '#3a2c1c';
        ctx.lineWidth = 2;
        roundRect(ctx, x + 2, CALENDAR.y + 2, segW - 4, CALENDAR.height - 4, 7);
        ctx.stroke();
      }
      text(SEASONS[s].name, x + segW / 2, CALENDAR.y + 15, 11, '#ffffff', 'center', true);
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const dx = x + 12 + d * 9.6;
        const dy = CALENDAR.y + 31;
        const done = isCurrent && d < inSeason;
        ctx.fillStyle = done ? '#3a2c1c' : 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(dx, dy, done && d === inSeason - 1 ? 4.5 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawTopBar(state, muted) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(TOP_BAR.x, TOP_BAR.y, TOP_BAR.width, TOP_BAR.height);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, TOP_BAR.height - 3, TOP_BAR.width, 3);
    text('🌱 Sprout Haven', 16, 36, 26, PALETTE.ink, 'left', true);
    // Coins.
    ctx.fillStyle = PALETTE.coin;
    ctx.beginPath();
    ctx.arc(286, 29, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9a227';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(286, 29, 13, 0, Math.PI * 2);
    ctx.stroke();
    text('¢', 286, 34, 16, '#7a5c00', 'center', true);
    text(`${state.coins}`, 306, 37, 24, PALETTE.ink, 'left', true);
    // Water can meter.
    const canX = 386;
    text('💧', canX, 37, 20, PALETTE.ink, 'left');
    ctx.fillStyle = '#d9d2c4';
    roundRect(ctx, canX + 26, 18, 56, 20, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.water;
    const fillW = 56 * (state.water / CAN.capacity);
    if (fillW > 0) {
      roundRect(ctx, canX + 26, 18, fillW, 20, 6);
      ctx.fill();
    }
    text(`${state.water}/${CAN.capacity}`, canX + 88, 34, 14, PALETTE.muted, 'left');
    drawCalendar(state.day);
    // Weather and day.
    const season = seasonOf(state.day);
    text(state.weather === 'rain' ? (season.id === 'winter' ? '❄️ Snow' : '🌧️ Rain') : '☀️ Sunny', 836, 36, 18, PALETTE.ink, 'left');
    text(`Day ${state.day}/28`, 836, 54, 13, PALETTE.muted, 'left');
    // Buttons.
    for (const [kind, rect] of Object.entries(BUTTONS)) {
      ctx.fillStyle = '#3a2c1c';
      roundRect(ctx, rect.x, rect.y, rect.width, rect.height, 9);
      ctx.fill();
      const label = kind === 'sleep' ? '🌙 Sleep' : kind === 'pause' ? '⏸ Pause' : muted ? '🔇 Muted' : '🔊 Sound';
      text(label, rect.x + rect.width / 2, rect.y + 25, 15, '#fff3d6', 'center', true);
    }
  }

  function drawPanel(state) {
    const x = PANEL.x;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, PANEL.y, PANEL.width, PANEL.height, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    roundRect(ctx, x, PANEL.y, PANEL.width, PANEL.height, 16);
    ctx.stroke();
    // Seeds.
    text('Seeds — click to select · + to buy', x + 16, PANEL.y + 28, 19, PALETTE.ink, 'left', true);
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const row = seedRowRect(i);
      const selected = state.selectedSeed === crop.id;
      ctx.fillStyle = selected ? '#ffe9b8' : '#ffffff';
      roundRect(ctx, row.x, row.y, row.width, row.height, 10);
      ctx.fill();
      if (selected) {
        ctx.strokeStyle = '#e8823a';
        ctx.lineWidth = 3;
        roundRect(ctx, row.x, row.y, row.width, row.height, 10);
        ctx.stroke();
      }
      drawCrop(crop, 3, row.x + 30, row.y + 40, 0.55);
      const season = seasonOf(state.day);
      const loved = crop.seasons.includes(season.id);
      text(`${crop.name}  ·  ${crop.days}d  ·  ${loved ? '★ in season' : crop.seasons.join('/')}`, row.x + 56, row.y + 22, 15, PALETTE.ink, 'left', true);
      text(`${crop.blurb} — sells ${sellPrice(crop, season.id)}¢`, row.x + 56, row.y + 42, 13, PALETTE.muted, 'left');
      text(`×${state.seeds[crop.id] ?? 0}`, row.x + row.width - 112, row.y + 34, 18, PALETTE.ink, 'right', true);
      const buy = seedBuyRect(i);
      ctx.fillStyle = state.coins >= crop.seedCost ? '#3f9e4d' : '#b9b2a4';
      roundRect(ctx, buy.x, buy.y, buy.width, buy.height, 8);
      ctx.fill();
      text(`+ ${crop.seedCost}¢`, buy.x + buy.width / 2, buy.y + 23, 14, '#ffffff', 'center', true);
    }
    // Harvest.
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, HARVEST_BOX.x, HARVEST_BOX.y, HARVEST_BOX.width, HARVEST_BOX.height, 10);
    ctx.fill();
    text('Harvest', HARVEST_BOX.x + 14, HARVEST_BOX.y + 18, 15, PALETTE.ink, 'left', true);
    let totalValue = 0;
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const count = state.harvest[crop.id] ?? 0;
      const cx = HARVEST_BOX.x + 30 + i * 52;
      drawCrop(crop, 3, cx, HARVEST_BOX.y + 52, 0.5);
      text(`×${count}`, cx, HARVEST_BOX.y + 82, 15, PALETTE.ink, 'center', true);
      totalValue += count * sellPrice(crop, seasonOf(state.day).id);
    }
    ctx.fillStyle = totalValue > 0 ? '#3f9e4d' : '#b9b2a4';
    roundRect(ctx, SELL_BUTTON.x, SELL_BUTTON.y, SELL_BUTTON.width, SELL_BUTTON.height, 8);
    ctx.fill();
    text(`Sell all · ${totalValue}¢`, SELL_BUTTON.x + SELL_BUTTON.width / 2, SELL_BUTTON.y + 23, 14, '#ffffff', 'center', true);
    // Season goal.
    const goal = state.goal;
    ctx.fillStyle = '#fff3d6';
    roundRect(ctx, GOAL_BOX.x, GOAL_BOX.y, GOAL_BOX.width, GOAL_BOX.height, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, GOAL_BOX.x, GOAL_BOX.y, GOAL_BOX.width, GOAL_BOX.height, 10);
    ctx.stroke();
    text(`🎯 ${seasonOf(state.day).name} goal: ${goal.text} — ${Math.min(goal.count, goal.target)}/${goal.target} · ${goal.reward}¢${goal.done ? ' ✓' : ''}`, GOAL_BOX.x + 14, GOAL_BOX.y + 26, 16, PALETTE.ink, 'left', true);
    ctx.fillStyle = '#d9d2c4';
    roundRect(ctx, GOAL_BOX.x + 14, GOAL_BOX.y + 44, GOAL_BOX.width - 28, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#58b368';
    const gw = (GOAL_BOX.width - 28) * Math.min(1, goal.count / goal.target);
    if (gw > 0) {
      roundRect(ctx, GOAL_BOX.x + 14, GOAL_BOX.y + 44, gw, 14, 7);
      ctx.fill();
    }
    text('WASD / arrows move · click a bed · 1–6 pick a seed · N sleep · P pause', PANEL.x + 16, PANEL.y + PANEL.height - 8, 13, PALETTE.muted, 'left');
  }

  function drawScreenPanel(title, lines, prompt, best) {
    ctx.fillStyle = 'rgba(20, 24, 32, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const width = 640;
    const height = 150 + lines.length * 34 + (best !== undefined ? 34 : 0);
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, width, height, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    roundRect(ctx, x, y, width, height, 18);
    ctx.stroke();
    text(title, FIELD.width / 2, y + 62, 44, PALETTE.ink, 'center', true);
    ctx.textBaseline = 'alphabetic';
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 118 + i * 34, 20, PALETTE.muted, 'center');
    }
    if (best !== undefined) text(`Best score: ${best}`, FIELD.width / 2, y + height - 74, 18, PALETTE.ink, 'center', true);
    text(prompt, FIELD.width / 2, y + height - 36, 22, '#c96a1e', 'center', true);
  }

  function updateTransients(dt) {
    for (let i = toasts.length - 1; i >= 0; i -= 1) {
      toasts[i].ttl -= dt;
      toasts[i].y -= 26 * dt;
      if (toasts[i].ttl <= 0) toasts.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.ttl -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
      if (p.ttl <= 0) particles.splice(i, 1);
    }
  }

  function drawToastsAndParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.ttl / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const t of toasts) {
      ctx.globalAlpha = Math.min(1, t.ttl);
      text(t.message, t.x, t.y, 20, '#ffffff', 'center', true);
      ctx.globalAlpha = 1;
    }
  }

  /** Paint one frame: the field, the HUD, then a panel for the screen the game is on. */
  function draw(state, screen, viewState, dt) {
    const time = viewState.time;
    const season = seasonOf(state.day);
    updateTransients(dt);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(season, state.weather, time);
    drawGround(season, time);
    drawPlots(state);
    drawGardener(state, time);
    drawToastsAndParticles();
    drawTopBar(state, viewState.muted);
    drawPanel(state);
    if (screen === SCREEN_TITLE) {
      drawScreenPanel('🌱 Sprout Haven', [
        'Plant seeds, water them, and harvest the crops.',
        'Sell the harvest, buy new seeds, and mind the seasons —',
        'each crop loves one season best.',
        'Click a bed to plant, water or harvest. Refill at the pond.',
      ], 'Press Space or click to start', viewState.best);
    } else if (screen === SCREEN_PAUSED) {
      drawScreenPanel('Paused', ['The garden waits for you.'], 'Press P to keep playing');
    } else if (screen === SCREEN_SEASON) {
      drawScreenPanel(`${season.name} has arrived!`, [
        `Day ${state.day} of 28 — a new season, a new goal: ${state.goal.text}.`,
        'Crops that love this season grow fast and sell for more.',
      ], 'Press Space to keep gardening');
    } else if (screen === SCREEN_OVER) {
      const s = viewState.score;
      drawScreenPanel('A year in the garden!', [
        `Coins: ${state.coins}   ·   Harvests: ${state.harvests}   ·   Goals done: ${state.goalsDone}`,
        `Final score: ${s}`,
      ], 'Press Space to play again', viewState.best);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, addToast, burst, view: () => view };
}
