// The screenshot scenes behind ?shot=start|play|harvest|end. Each one stages a garden state
// a real game reaches — beds planted, watered and grown — then the renderer paints it, so
// the frame is what the game really looks like and the same seed always gives the same frame.

import { SCREEN_PLAY, SCREEN_SEASON, SCREEN_TITLE } from './render.js';
import { plotStand } from './ui.js';

/** Clear every bed, then plant `pattern`: [{ plot, crop, growth, moisture, weed }]. */
function stageGarden(state, pattern) {
  for (const plot of state.plots) {
    plot.crop = null;
    plot.moisture = 50;
    plot.weed = false;
  }
  for (const item of pattern) {
    const plot = state.plots[item.plot];
    plot.crop = { id: item.crop, growth: item.growth };
    plot.moisture = item.moisture ?? 85;
    plot.weed = item.weed ?? false;
  }
}

function setGardener(state, plotIndex, watering) {
  const stand = plotStand(plotIndex);
  state.gardener.x = stand.x;
  state.gardener.y = stand.y;
  state.gardener.dir = 1;
  state.gardener.target = null;
  state.gardener.pending = null;
  state.gardener.watering = watering ? 0.55 : 0;
  state.gardener.moving = false;
}

function setDay(state, day, weather) {
  state.day = day;
  state.weather = weather ?? 'sun';
}

/**
 * Set `world` to the named scene (start, play, harvest or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  if (name === 'play') {
    stageGarden(state, [
      { plot: 0, crop: 'radish', growth: 3, moisture: 90 },
      { plot: 1, crop: 'carrot', growth: 2.1, moisture: 85 },
      { plot: 2, crop: 'tomato', growth: 2.4, moisture: 88 },
      { plot: 3, crop: 'sunflower', growth: 3, moisture: 92 },
      { plot: 4, crop: 'strawberry', growth: 1.2, moisture: 35 },
      { plot: 5, crop: 'pumpkin', growth: 1.8, moisture: 80 },
      { plot: 6, crop: 'carrot', growth: 2.9, moisture: 86 },
      { plot: 7, crop: 'radish', growth: 0.7, moisture: 78 },
      { plot: 8, crop: 'tomato', growth: 3, moisture: 90 },
      { plot: 9, crop: 'sunflower', growth: 2.2, moisture: 82 },
      { plot: 10, crop: 'strawberry', growth: 2.7, moisture: 84 },
      { plot: 11, crop: 'pumpkin', growth: 0.4, moisture: 30, weed: true },
    ]);
    state.seeds = { radish: 5, carrot: 3, tomato: 2, sunflower: 4, strawberry: 1, pumpkin: 2 };
    state.harvest = { radish: 4, carrot: 2, tomato: 3, sunflower: 0, strawberry: 1, pumpkin: 0 };
    state.coins = 120;
    state.coinsEarned = 145;
    state.harvests = 10;
    state.water = 6;
    state.selectedSeed = 'tomato';
    state.goal = { target: 8, reward: 60, text: 'Harvest 8 crops', count: 5, done: false };
    setDay(state, 10, 'sun');
    setGardener(state, 4, true);
    return { screen: SCREEN_PLAY, best: 210 };
  }
  if (name === 'harvest') {
    stageGarden(state, [
      { plot: 0, crop: 'radish', growth: 3, moisture: 88 },
      { plot: 1, crop: 'carrot', growth: 3, moisture: 90 },
      { plot: 2, crop: 'tomato', growth: 3, moisture: 86 },
      { plot: 3, crop: 'sunflower', growth: 3, moisture: 92 },
      { plot: 4, crop: 'strawberry', growth: 3, moisture: 84 },
      { plot: 5, crop: 'pumpkin', growth: 3, moisture: 80 },
      { plot: 6, crop: 'radish', growth: 3, moisture: 90 },
      { plot: 7, crop: 'carrot', growth: 3, moisture: 88 },
      { plot: 8, crop: 'tomato', growth: 2.9, moisture: 85 },
      { plot: 9, crop: 'sunflower', growth: 3, moisture: 91 },
      { plot: 10, crop: 'strawberry', growth: 3, moisture: 87 },
      { plot: 11, crop: 'pumpkin', growth: 2.6, moisture: 82 },
    ]);
    state.seeds = { radish: 2, carrot: 4, tomato: 1, sunflower: 3, strawberry: 2, pumpkin: 1 };
    state.harvest = { radish: 6, carrot: 4, tomato: 5, sunflower: 3, strawberry: 2, pumpkin: 1 };
    state.coins = 240;
    state.coinsEarned = 310;
    state.harvests = 21;
    state.water = 9;
    state.selectedSeed = 'pumpkin';
    state.goal = { target: 8, reward: 60, text: 'Harvest 8 crops', count: 8, done: true };
    setDay(state, 13, 'sun');
    setGardener(state, 2, false);
    return { screen: SCREEN_PLAY, best: 480 };
  }
  if (name === 'end') {
    stageGarden(state, [
      { plot: 0, crop: 'radish', growth: 3, moisture: 90 },
      { plot: 1, crop: 'carrot', growth: 2.5, moisture: 85 },
      { plot: 2, crop: 'tomato', growth: 3, moisture: 88 },
      { plot: 3, crop: 'sunflower', growth: 2.8, moisture: 92 },
      { plot: 4, crop: 'strawberry', growth: 1.6, moisture: 80 },
      { plot: 5, crop: 'pumpkin', growth: 2.2, moisture: 84 },
      { plot: 6, crop: 'carrot', growth: 3, moisture: 86 },
      { plot: 7, crop: 'radish', growth: 1.1, moisture: 78 },
      { plot: 8, crop: 'tomato', growth: 2.4, moisture: 82 },
      { plot: 9, crop: 'sunflower', growth: 3, moisture: 90 },
      { plot: 10, crop: 'strawberry', growth: 2.9, moisture: 86 },
      { plot: 11, crop: 'pumpkin', growth: 1.4, moisture: 76 },
    ]);
    state.seeds = { radish: 3, carrot: 2, tomato: 2, sunflower: 2, strawberry: 1, pumpkin: 1 };
    state.harvest = { radish: 2, carrot: 1, tomato: 2, sunflower: 1, strawberry: 0, pumpkin: 0 };
    state.coins = 175;
    state.coinsEarned = 220;
    state.harvests = 14;
    state.water = 10;
    state.selectedSeed = 'carrot';
    state.goal = { target: 8, reward: 60, text: 'Harvest 8 crops', count: 0, done: false };
    setDay(state, 15, 'sun');
    setGardener(state, 6, false);
    return { screen: SCREEN_SEASON, best: 320 };
  }
  // start: a young garden under the title panel.
  stageGarden(state, [
    { plot: 0, crop: 'radish', growth: 1.6, moisture: 80 },
    { plot: 1, crop: 'carrot', growth: 0.8, moisture: 80 },
    { plot: 4, crop: 'tomato', growth: 2.2, moisture: 85 },
    { plot: 5, crop: 'sunflower', growth: 2.8, moisture: 88 },
    { plot: 9, crop: 'strawberry', growth: 2.5, moisture: 82 },
    { plot: 10, crop: 'pumpkin', growth: 1.2, moisture: 78 },
  ]);
  state.seeds = { radish: 3, carrot: 2, tomato: 1, sunflower: 2, strawberry: 0, pumpkin: 0 };
  state.harvest = { radish: 0, carrot: 0, tomato: 0, sunflower: 0, strawberry: 0, pumpkin: 0 };
  state.coins = 40;
  state.water = 10;
  state.selectedSeed = 'radish';
  setDay(state, 1, 'sun');
  setGardener(state, 5, false);
  return { screen: SCREEN_TITLE, best: 0 };
}
