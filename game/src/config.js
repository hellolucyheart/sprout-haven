// Sprout Haven — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Days in each season; a year is four seasons. */
export const DAYS_PER_SEASON = 7;

/** How much water the can holds, and what one watering costs. */
export const CAN = { capacity: 10, perWatering: 1 };

/** Moisture a plot needs at day's end for its crop to grow that day. */
export const GROW_MOISTURE = 40;
/** Moisture a plot loses overnight on a dry day. */
export const DRY_LOSS = 50;

/** Coins the gardener starts with. */
export const START_COINS = 40;
/** Seeds of each kind the gardener starts with. */
export const START_SEEDS = { radish: 3, carrot: 2, tomato: 1, sunflower: 2, strawberry: 0, pumpkin: 0 };

export const GARDENER = {
  radius: 20,
  speed: 340,
  walkSpeed: 380,
};

export const PALETTE = {
  backdrop: '#20242e',
  skySpring: '#aee3f5',
  skySummer: '#8fd0f2',
  skyAutumn: '#f2c98a',
  skyWinter: '#c9d8e8',
  grassSpring: '#7cc46a',
  grassSummer: '#69b455',
  grassAutumn: '#a8a05c',
  grassWinter: '#b9c4b2',
  soilDry: '#b98a5e',
  soilWet: '#6e4a2f',
  soilEdge: '#5d3d24',
  panel: '#fff8e7',
  panelEdge: '#d9b380',
  ink: '#3a2c1c',
  muted: '#7a6a55',
  coin: '#f2c94c',
  water: '#4fc3f7',
  leaf: '#3f9e4d',
  title: '#fff3d6',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sprout-haven.best';
