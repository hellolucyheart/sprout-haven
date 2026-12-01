// The playfield's layout: every rectangle the game draws and clicks, in one place, so the
// renderer and the click handling can never disagree about where a thing is.
//
//   Top bar (0..58): title, coins, the season calendar, weather, day, buttons.
//   Garden (36..730, 76..472): 4 x 3 beds. Pond (36..330, 500..640) refills the can.
//   Right panel (760..1264): seeds, harvest, season goal.
//   Bottom strip (660..720): hints and toasts.

export const TOP_BAR = { x: 0, y: 0, width: 1280, height: 58 };
export const CALENDAR = { x: 470, y: 8, width: 340, height: 42 };
export const BUTTONS = {
  sleep: { x: 1022, y: 10, width: 78, height: 38 },
  pause: { x: 1108, y: 10, width: 78, height: 38 },
  sound: { x: 1194, y: 10, width: 70, height: 38 },
};

export const PLOTS = { cols: 4, rows: 3, x: 36, y: 76, width: 160, height: 120, gapX: 18, gapY: 18 };
export const POND = { x: 36, y: 500, width: 294, height: 140 };
export const PANEL = { x: 760, y: 76, width: 504, height: 624 };
export const SEED_ROWS = { x: 776, y: 118, width: 472, height: 54, gap: 6 };
export const HARVEST_BOX = { x: 776, y: 486, width: 472, height: 96 };
export const SELL_BUTTON = { x: 1088, y: 540, width: 160, height: 34 };
export const GOAL_BOX = { x: 776, y: 598, width: 472, height: 78 };

/** The rectangle of plot `index` (0..11, row-major). */
export function plotRect(index) {
  const col = index % PLOTS.cols;
  const row = Math.floor(index / PLOTS.cols);
  return {
    x: PLOTS.x + col * (PLOTS.width + PLOTS.gapX),
    y: PLOTS.y + row * (PLOTS.height + PLOTS.gapY),
    width: PLOTS.width,
    height: PLOTS.height,
  };
}

/** Where the gardener stands to work a plot: just below its centre. */
export function plotStand(index) {
  const rect = plotRect(index);
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height + 26 };
}

/** The rectangle of seed row `index` (0..5) in the right panel. */
export function seedRowRect(index) {
  return {
    x: SEED_ROWS.x,
    y: SEED_ROWS.y + index * (SEED_ROWS.height + SEED_ROWS.gap),
    width: SEED_ROWS.width,
    height: SEED_ROWS.height,
  };
}

/** The buy button inside seed row `index`. */
export function seedBuyRect(index) {
  const row = seedRowRect(index);
  return { x: row.x + row.width - 92, y: row.y + 10, width: 80, height: 34 };
}

function inside(point, rect) {
  return point.x >= rect.x && point.x < rect.x + rect.width
    && point.y >= rect.y && point.y < rect.y + rect.height;
}

/**
 * What a click at `point` (playfield coordinates) means, or null when it means nothing:
 * { kind: 'plot', index }, { kind: 'seed', index }, { kind: 'buy', index },
 * { kind: 'sell' }, { kind: 'pond' }, { kind: 'sleep' }, { kind: 'pause' },
 * { kind: 'sound' }.
 */
export function hitTest(point) {
  for (const [kind, rect] of Object.entries(BUTTONS)) {
    if (inside(point, rect)) return { kind };
  }
  for (let index = 0; index < PLOTS.cols * PLOTS.rows; index += 1) {
    if (inside(point, plotRect(index))) return { kind: 'plot', index };
  }
  if (inside(point, POND)) return { kind: 'pond' };
  for (let index = 0; index < 6; index += 1) {
    if (inside(point, seedBuyRect(index))) return { kind: 'buy', index };
    if (inside(point, seedRowRect(index))) return { kind: 'seed', index };
  }
  if (inside(point, SELL_BUTTON)) return { kind: 'sell' };
  return null;
}
