// The year's four seasons: their names, colours, how often it rains, and the goal each one
// sets the gardener. Day numbers run 1..28 across the year; season = floor((day - 1) / 7).

import { DAYS_PER_SEASON } from './config.js';

export const SEASONS = [
  {
    id: 'spring', name: 'Spring', rainChance: 0.35,
    sky: '#aee3f5', grass: '#7cc46a', accent: '#58b368',
    goal: { target: 6, reward: 40, text: 'Harvest 6 crops' },
  },
  {
    id: 'summer', name: 'Summer', rainChance: 0.15,
    sky: '#8fd0f2', grass: '#69b455', accent: '#f2c94c',
    goal: { target: 8, reward: 60, text: 'Harvest 8 crops' },
  },
  {
    id: 'autumn', name: 'Autumn', rainChance: 0.3,
    sky: '#f2c98a', grass: '#a8a05c', accent: '#e8823a',
    goal: { target: 8, reward: 60, text: 'Harvest 8 crops' },
  },
  {
    id: 'winter', name: 'Winter', rainChance: 0.2,
    sky: '#c9d8e8', grass: '#b9c4b2', accent: '#7fa8c9',
    goal: { target: 4, reward: 50, text: 'Harvest 4 crops' },
  },
];

/** The season a day number (1..28) falls in. */
export function seasonOf(day) {
  return SEASONS[Math.min(3, Math.floor((day - 1) / DAYS_PER_SEASON))];
}

/** The day number inside its season (1..7). */
export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** True when `day` is the last day of its season. */
export function isSeasonEnd(day) {
  return day % DAYS_PER_SEASON === 0;
}
