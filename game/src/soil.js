// One garden bed: its crop (or none), how wet its soil is, and whether a weed has moved in.
// A plot is plain data; the world owns the rules that change it.

import { PLOTS } from './ui.js';

/** Twelve empty beds, soil half damp from the morning dew. */
export function makePlots() {
  const plots = [];
  for (let index = 0; index < PLOTS.cols * PLOTS.rows; index += 1) {
    plots.push({ crop: null, moisture: 50, weed: false });
  }
  return plots;
}

/** The growth stage a crop's growth amount shows as: 0 seed, 1 sprout, 2 growing, 3 grown. */
export function stageOf(crop) {
  if (crop === null) return -1;
  return Math.min(3, Math.floor(crop.growth));
}

/** True when a crop is ready to pick. */
export function isMature(crop) {
  return crop !== null && crop.growth >= 3;
}

/** Water a plot to the brim. Returns false when the plot holds no crop to water. */
export function waterPlot(plot) {
  if (plot.crop === null) return false;
  plot.moisture = 100;
  return true;
}

/**
 * What the night does to a plot: a watered crop grows, dry soil dries further, and a weed
 * holds whatever grows there back. `rate` is the day's growth for the crop's kind and season.
 */
export function overnight(plot, rate, rainy) {
  if (rainy) plot.moisture = 100;
  if (plot.crop !== null && !plot.weed) {
    if (plot.moisture >= 40) plot.crop.growth = Math.min(3, plot.crop.growth + rate);
    else plot.crop.growth = Math.min(3, plot.crop.growth + rate * 0.25);
  }
  if (!rainy) plot.moisture = Math.max(0, plot.moisture - 50);
}
