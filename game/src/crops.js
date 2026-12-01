// The six crops: what a seed costs, what the harvest sells for, how many watered days it
// takes to grow up, and which seasons it loves. A crop grows at full speed in a season it
// loves and at half speed anywhere else, and sells for half as much again in its season.

export const CROPS = [
  {
    id: 'radish', name: 'Radish', seedCost: 5, sellPrice: 12, days: 2,
    seasons: ['spring', 'autumn'],
    blurb: 'Quick and cheerful',
    leaf: '#58b368', fruit: '#e85d75', stem: '#3f9e4d',
  },
  {
    id: 'carrot', name: 'Carrot', seedCost: 10, sellPrice: 25, days: 3,
    seasons: ['spring', 'autumn'],
    blurb: 'Sweet in cool soil',
    leaf: '#4da85c', fruit: '#f08a24', stem: '#3f9e4d',
  },
  {
    id: 'sunflower', name: 'Sunflower', seedCost: 12, sellPrice: 30, days: 3,
    seasons: ['summer'],
    blurb: 'Turns to the sun',
    leaf: '#4da85c', fruit: '#f2c94c', stem: '#5b8c3e',
  },
  {
    id: 'tomato', name: 'Tomato', seedCost: 15, sellPrice: 40, days: 4,
    seasons: ['summer'],
    blurb: 'Summer in a fruit',
    leaf: '#3f8f46', fruit: '#e5484d', stem: '#3f7a37',
  },
  {
    id: 'strawberry', name: 'Strawberry', seedCost: 20, sellPrice: 60, days: 5,
    seasons: ['spring'],
    blurb: 'Spring’s sweetest',
    leaf: '#3f8f46', fruit: '#ef476f', stem: '#3f7a37',
  },
  {
    id: 'pumpkin', name: 'Pumpkin', seedCost: 25, sellPrice: 80, days: 6,
    seasons: ['autumn'],
    blurb: 'Slow, big, golden',
    leaf: '#4a7d3a', fruit: '#f08a24', stem: '#6b8e23',
  },
];

export function cropById(id) {
  for (const crop of CROPS) if (crop.id === id) return crop;
  return null;
}

/** Growth per watered day, as a fraction of the whole plant (3 is grown up). */
export function growthPerDay(crop, seasonId) {
  const loved = crop.seasons.includes(seasonId);
  return (3 / crop.days) * (loved ? 1 : 0.5);
}

/** What one harvested crop sells for on `seasonId` (season bonus included). */
export function sellPrice(crop, seasonId) {
  return crop.seasons.includes(seasonId)
    ? Math.round(crop.sellPrice * 1.5)
    : crop.sellPrice;
}
