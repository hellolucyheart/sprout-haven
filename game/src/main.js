// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, season summary and
// year over. Clicks are turned into playfield coordinates with the renderer's view, then
// the layout's hit test says what they mean.
//
// ?seed=N fixes the weather and weeds. ?shot=start|play|harvest|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady for
// a screenshot.

import { STEP } from './config.js';
import { CROPS } from './crops.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import {
  ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_SLEEP, createInput,
} from './input.js';
import { createAudio } from './audio.js';
import { readBest, saveBest } from './save.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_SEASON, SCREEN_TITLE, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';
import { hitTest, plotRect } from './ui.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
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

/** Turn a pointer's client coordinates into playfield coordinates. */
function toField(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const bx = (clientX - rect.left) * (canvas.width / rect.width);
  const by = (clientY - rect.top) * (canvas.height / rect.height);
  const v = renderer.view();
  return { x: (bx - v.x) / v.scale, y: (by - v.y) / v.scale };
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { best: scene.best, time: 1.2, muted: false }, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (point) => handleClick(toField(point.clientX, point.clientY)));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let time = 0;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function refreshBest() {
    const score = world.score();
    if (score > best) {
      best = score;
      saveBest(best);
    }
  }

  function toastFor(event) {
    const state = world.state;
    const plotCentre = (plot) => {
      const rect = plotRect(plot);
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    };
    switch (event.kind) {
      case 'plant': {
        const at = plotCentre(event.plot);
        renderer.addToast(`Planted ${event.crop}!`, at.x, at.y - 40);
        renderer.burst(at.x, at.y, 'plant');
        audio.plant();
        break;
      }
      case 'water': {
        const at = plotCentre(event.plot);
        renderer.burst(at.x, at.y, 'water');
        audio.water();
        break;
      }
      case 'harvest': {
        const at = plotCentre(event.plot);
        renderer.addToast(`Harvested ${event.crop}!`, at.x, at.y - 40);
        renderer.burst(at.x, at.y, 'harvest');
        audio.harvest();
        break;
      }
      case 'weed':
        renderer.addToast('Weed cleared!', 380, 300);
        audio.click();
        break;
      case 'buy':
        audio.click();
        renderer.addToast(`Bought ${event.crop} seeds`, 1000, 200);
        break;
      case 'sell':
        renderer.addToast(`Sold the harvest for ${event.coins}¢!`, 1000, 520);
        audio.coin();
        break;
      case 'refill':
        renderer.addToast('Can refilled!', 180, 560);
        audio.water();
        break;
      case 'goal':
        renderer.addToast(`Season goal done! +${event.reward}¢`, 640, 120);
        audio.coin();
        break;
      case 'sleep':
        audio.sleep();
        if (event.weather === 'rain') renderer.addToast('Rain! The beds are watered.', 640, 120);
        break;
      case 'season':
        screen = SCREEN_SEASON;
        announce(`${event.season} has arrived.`);
        break;
      case 'over':
        screen = SCREEN_OVER;
        refreshBest();
        announce(`A year in the garden! Final score ${event.score}.`);
        break;
      case 'error':
        renderer.addToast(event.text, 640, 120);
        audio.error();
        break;
      default:
        break;
    }
  }

  function drainEvents() {
    for (const event of world.takeEvents()) toastFor(event);
  }

  function startGame() {
    screen = SCREEN_PLAY;
    announce('Playing. Click a bed to plant, water or harvest.');
  }

  function handleClick(point) {
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (screen === SCREEN_OVER) {
        // A fresh year: a new world from the same seed's next chapter.
        const fresh = createWorld(createRandom(seed + world.state.day));
        Object.assign(world, fresh);
      }
      startGame();
      return;
    }
    if (screen === SCREEN_SEASON) {
      screen = SCREEN_PLAY;
      return;
    }
    if (screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      return;
    }
    const hit = hitTest(point);
    if (hit === null) return;
    if (hit.kind === 'plot') {
      world.clickPlot(hit.index);
    } else if (hit.kind === 'seed') {
      world.selectSeed(CROPS[hit.index].id);
      audio.click();
    } else if (hit.kind === 'buy') {
      world.buySeed(CROPS[hit.index].id);
    } else if (hit.kind === 'sell') {
      world.sellHarvest();
    } else if (hit.kind === 'pond') {
      world.refillCan();
    } else if (hit.kind === 'sleep') {
      world.sleep();
      drainEvents();
    } else if (hit.kind === 'pause') {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (hit.kind === 'sound') {
      audio.toggleMute();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.toggleMute();
      return;
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) {
        if (screen === SCREEN_OVER) {
          const fresh = createWorld(createRandom(seed + world.state.day));
          Object.assign(world, fresh);
        }
        startGame();
      }
      return;
    }
    if (screen === SCREEN_SEASON) {
      if (actions & ACTION_CONFIRM) screen = SCREEN_PLAY;
      return;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_SLEEP) {
      world.sleep();
      drainEvents();
    }
    const pick = input.takeSeedPick();
    if (pick >= 0 && pick < CROPS.length) world.selectSeed(CROPS[pick].id);
    if (actions & ACTION_CONFIRM) {
      // Space works the bed the gardener stands nearest.
      let nearest = -1;
      let nearestDist = Infinity;
      for (let i = 0; i < world.state.plots.length; i += 1) {
        const rect = plotRect(i);
        const cx = rect.x + rect.width / 2;
        const cy = rect.y + rect.height / 2;
        const d = Math.hypot(world.state.gardener.x - cx, world.state.gardener.y - cy);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = i;
        }
      }
      if (nearest >= 0) world.clickPlot(nearest);
    }
  }

  function step() {
    if (screen === SCREEN_PLAY) {
      world.step(STEP, input.keys);
      drainEvents();
    } else if (screen === SCREEN_TITLE) {
      world.step(STEP, { left: false, right: false, up: false, down: false });
      drainEvents();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    time += Math.min((now - last) / 1000, MAX_FRAME);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY || screen === SCREEN_TITLE) {
      while (accumulator >= STEP && (screen === SCREEN_PLAY || screen === SCREEN_TITLE)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, { best, time, muted: audio.isMuted() }, STEP);
  }

  // Leaving the tab pauses a running game rather than letting the day run on unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A handle for automated play-tests: the world and the screen, nothing secret.
  window.__sprout = { world, getScreen: () => screen };
  announce('Sprout Haven. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
