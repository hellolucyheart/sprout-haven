// The best score, kept in this browser only. Storage can be off (private windows): the
// best then lasts this visit only, and nobody is told.

import { BEST_KEY } from './config.js';

export function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage is off: ignore it.
  }
}
