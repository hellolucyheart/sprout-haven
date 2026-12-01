// The game's rules and state, with no drawing and no browser in it: the beds, the gardener,
// the seed and harvest inventories, coins, days and seasons. step() advances one fixed step
// and answers with the events the caller should show or sound, so the world never knows
// about screens or speakers.

import {
  CAN, DAYS_PER_SEASON, GARDENER, START_COINS, START_SEEDS,
} from './config.js';
import { cropById, growthPerDay, sellPrice, CROPS } from './crops.js';
import { isSeasonEnd, seasonOf, SEASONS } from './seasons.js';
import { isMature, makePlots, overnight, waterPlot } from './soil.js';
import { chance, pick } from './random.js';
import { plotStand } from './ui.js';

export const EVENT_NONE = 0;

export function createWorld(random) {
  const state = {
    plots: makePlots(),
    gardener: { x: 380, y: 560, dir: 1, target: null, pending: null, watering: 0, moving: false },
    seeds: { ...START_SEEDS },
    harvest: {},
    coins: START_COINS,
    coinsEarned: 0,
    harvests: 0,
    goalsDone: 0,
    water: CAN.capacity,
    day: 1,
    weather: 'sun',
    selectedSeed: 'radish',
    goal: { ...SEASONS[0].goal, count: 0, done: false },
    over: false,
    seasonDone: false,
  };
  for (const crop of CROPS) state.harvest[crop.id] = 0;

  // The garden the player inherits: a radish already growing and a carrot just sprouted.
  state.plots[0].crop = { id: 'radish', growth: 1.6 };
  state.plots[0].moisture = 80;
  state.plots[1].crop = { id: 'carrot', growth: 0.8 };
  state.plots[1].moisture = 80;
  state.weather = chance(random, SEASONS[0].rainChance) ? 'rain' : 'sun';
  if (state.weather === 'rain') for (const plot of state.plots) plot.moisture = 100;

  let events = [];
  function emit(kind, data) {
    events.push({ kind, ...data });
  }

  function takeEvents() {
    const taken = events;
    events = [];
    return taken;
  }

  function season() {
    return seasonOf(state.day);
  }

  function score() {
    return state.coins + state.harvests * 10 + state.goalsDone * 50;
  }

  function checkGoal() {
    if (state.goal.done || state.goal.count < state.goal.target) return;
    state.goal.done = true;
    state.goalsDone += 1;
    state.coins += state.goal.reward;
    state.coinsEarned += state.goal.reward;
    emit('goal', { reward: state.goal.reward, text: state.goal.text });
  }

  /** The one action a click on a plot means, from the plot's state. */
  function plotAction(index) {
    const plot = state.plots[index];
    if (plot.weed) return 'weed';
    if (plot.crop === null) return 'plant';
    if (isMature(plot.crop)) return 'harvest';
    return 'water';
  }

  function doPlotAction(index) {
    const plot = state.plots[index];
    const action = plotAction(index);
    if (action === 'weed') {
      plot.weed = false;
      emit('weed', { plot: index });
      return;
    }
    if (action === 'plant') {
      const crop = cropById(state.selectedSeed);
      if ((state.seeds[crop.id] ?? 0) <= 0) {
        emit('error', { text: `No ${crop.name} seeds — buy more!` });
        return;
      }
      state.seeds[crop.id] -= 1;
      plot.crop = { id: crop.id, growth: 0 };
      plot.moisture = Math.max(plot.moisture, 30);
      emit('plant', { crop: crop.id, plot: index });
      return;
    }
    if (action === 'harvest') {
      const crop = cropById(plot.crop.id);
      state.harvest[crop.id] += 1;
      state.harvests += 1;
      state.goal.count += 1;
      plot.crop = null;
      emit('harvest', { crop: crop.id, plot: index });
      checkGoal();
      return;
    }
    // Watering a growing crop: only a bed that is already soaked refuses more.
    if (plot.moisture >= 100) {
      emit('error', { text: 'This bed is wet enough already.' });
      return;
    }
    if (state.water < CAN.perWatering) {
      emit('error', { text: 'The can is empty — refill at the pond!' });
      return;
    }
    state.water -= CAN.perWatering;
    waterPlot(plot);
    state.gardener.watering = 0.55;
    emit('water', { plot: index });
  }

  /** Click a plot: walk over to it, then do what it needs. */
  function clickPlot(index) {
    state.gardener.target = plotStand(index);
    state.gardener.pending = { kind: 'plot', index };
  }

  function buySeed(id) {
    const crop = cropById(id);
    if (crop === null) return;
    if (state.coins < crop.seedCost) {
      emit('error', { text: `Not enough coins for ${crop.name} seeds.` });
      return;
    }
    state.coins -= crop.seedCost;
    state.seeds[id] = (state.seeds[id] ?? 0) + 1;
    emit('buy', { crop: id });
  }

  function sellHarvest() {
    let total = 0;
    for (const crop of CROPS) {
      const count = state.harvest[crop.id] ?? 0;
      if (count > 0) total += count * sellPrice(crop, season().id);
    }
    if (total === 0) {
      emit('error', { text: 'Nothing harvested to sell yet.' });
      return;
    }
    for (const crop of CROPS) state.harvest[crop.id] = 0;
    state.coins += total;
    state.coinsEarned += total;
    emit('sell', { coins: total });
  }

  function refillCan() {
    if (state.water === CAN.capacity) {
      emit('error', { text: 'The can is already full.' });
      return;
    }
    state.water = CAN.capacity;
    emit('refill', {});
  }

  function selectSeed(id) {
    if (cropById(id) !== null) state.selectedSeed = id;
  }

  /** End the day: crops grow, soil dries, weeds may appear, a new day dawns. */
  function sleep() {
    const oldSeason = season();
    const rainy = state.weather === 'rain';
    for (const plot of state.plots) {
      const rate = plot.crop === null ? 0 : growthPerDay(cropById(plot.crop.id), oldSeason.id);
      overnight(plot, rate, rainy);
    }
    // Weeds: one may move into a random bed, at most three at once.
    const weeds = state.plots.filter((p) => p.weed).length;
    if (weeds < 3 && chance(random, 0.3)) {
      const candidates = state.plots.map((p, i) => i).filter((i) => !state.plots[i].weed);
      const at = pick(random, candidates);
      state.plots[at].weed = true;
      emit('weed-grows', { plot: at });
    }
    state.day += 1;
    if (state.day > DAYS_PER_SEASON * SEASONS.length) {
      state.over = true;
      emit('over', { score: score() });
      return;
    }
    const next = season();
    state.weather = chance(random, next.rainChance) ? 'rain' : 'sun';
    if (state.weather === 'rain') {
      for (const plot of state.plots) plot.moisture = 100;
      state.water = CAN.capacity;
    }
    if (isSeasonEnd(state.day - 1)) {
      state.goal = { ...next.goal, count: 0, done: false };
      state.seasonDone = true;
      emit('season', { season: next.id, day: state.day });
    }
    emit('sleep', { day: state.day, weather: state.weather, season: next.id });
  }

  /** One fixed step: walk the gardener (keys steer, a click target walks itself). */
  function step(dt, keys) {
    const g = state.gardener;
    if (g.watering > 0) g.watering = Math.max(0, g.watering - dt);
    let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (mx !== 0 || my !== 0) {
      g.target = null;
      g.pending = null;
    } else if (g.target !== null && g.watering === 0) {
      const dx = g.target.x - g.x;
      const dy = g.target.y - g.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 12) {
        g.target = null;
        const pending = g.pending;
        g.pending = null;
        if (pending !== null && pending.kind === 'plot') doPlotAction(pending.index);
      } else {
        mx = dx / dist;
        my = dy / dist;
      }
    }
    if (mx !== 0 || my !== 0) {
      const len = Math.hypot(mx, my) || 1;
      const speed = g.target !== null ? GARDENER.walkSpeed : GARDENER.speed;
      // The gardener may walk up to the beds (their stands sit just below each row) but
      // never into the top bar, the pond's far edge or the right panel.
      g.x = Math.min(730, Math.max(36, g.x + (mx / len) * speed * dt));
      g.y = Math.min(648, Math.max(100, g.y + (my / len) * speed * dt));
      if (mx !== 0) g.dir = mx > 0 ? 1 : -1;
      g.moving = true;
    } else {
      g.moving = false;
    }
  }

  return {
    state, step, takeEvents, clickPlot, buySeed, sellHarvest, refillCan, selectSeed,
    sleep, plotAction, score, season,
  };
}
