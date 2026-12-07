// EMBER REACH — tuning, places and palette in one place.
// The playfield is a fixed 1280x720 star chart; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** A mission lasts at most this many seconds before the window closes. */
export const MISSION_SECONDS = 240;

/**
 * Four levels, difficulty rising: the window gets shorter, more asteroids
 * drift across the chart, fuel burns faster, scans cost more and reach less
 * far, and fewer salvage pods are out there. Level 2 is the standard survey.
 */
export const LEVELS = [
  {
    tag: 'LEVEL 1', name: 'FIRST LIGHT', stars: 1,
    desc1: 'Window 5:00 · 4 asteroids', desc2: 'Fuel burns slow · 6 pods',
    missionSeconds: 300, asteroids: 4, pods: 6,
    fuelPerSecond: 3, scanFuel: 6, scanRange: 140, startFuel: 100,
  },
  {
    tag: 'LEVEL 2', name: 'STAR CHART', stars: 2,
    desc1: 'Window 4:00 · 7 asteroids', desc2: 'The standard survey · 5 pods',
    missionSeconds: 240, asteroids: 7, pods: 5,
    fuelPerSecond: 4, scanFuel: 8, scanRange: 118, startFuel: 100,
  },
  {
    tag: 'LEVEL 3', name: 'METEOR STORM', stars: 3,
    desc1: 'Window 3:20 · 10 asteroids', desc2: 'Fuel burns fast · 4 pods',
    missionSeconds: 200, asteroids: 10, pods: 4,
    fuelPerSecond: 5, scanFuel: 10, scanRange: 112, startFuel: 100,
  },
  {
    tag: 'LEVEL 4', name: 'EMBER LIMIT', stars: 4,
    desc1: 'Window 3:00 · 13 asteroids', desc2: 'Scans cost more · 3 pods',
    missionSeconds: 180, asteroids: 13, pods: 3,
    fuelPerSecond: 5, scanFuel: 12, scanRange: 108, startFuel: 100,
  },
];

/** Levels cleared, kept between visits, this browser only. */
export const LEVEL_KEY = 'ember-reach.levels-cleared';

export const SHIP = {
  radius: 15,
  thrust: 150,
  maxSpeed: 140,
  drag: 0.35,
  turn: 5.2,
  fuelPerSecond: 4,
  scanFuel: 8,
  scanSeconds: 2.5,
  scanRange: 118,
  hull: 100,
  asteroidDamage: 12,
};

export const FUEL = { start: 100, max: 100, dockRefuelPerSecond: 34 };

/** How many of each resource a first scan of a place pays out. */
export const YIELD = { helium: 24, alloy: 18, data: 12, salvage: 15 };

/** The eight places worth reaching, in chart order. Colour, size and yield differ
 *  per place so each one reads as a different destination in one frame. */
export const PLACES = [
  { id: 'helios', name: 'HELIOS GATE', kind: 'station', x: 150, y: 380, radius: 34, colour: '#ffd166', ring: false, resource: 'fuel', blurb: 'Home station — dock here to refuel.' },
  { id: 'aurelia', name: 'AURELIA', kind: 'desert', x: 320, y: 180, radius: 42, colour: '#e8a94e', ring: false, resource: 'helium', blurb: 'Golden dunes hide a helium-3 vein.' },
  { id: 'vesk', name: 'VESK PRIME', kind: 'rocky', x: 520, y: 175, radius: 36, colour: '#b08968', ring: false, resource: 'alloy', blurb: 'Iron ridges, old impact scars.' },
  { id: 'mirell', name: 'MIRELL', kind: 'ocean', x: 700, y: 170, radius: 46, colour: '#4cc9f0', ring: false, resource: 'data', blurb: 'A blue ocean world — biosigns below the ice.' },
  { id: 'kethra', name: 'KETHRA', kind: 'volcanic', x: 880, y: 260, radius: 40, colour: '#ef476f', ring: false, resource: 'alloy', blurb: 'Volcanic vents vent hot alloy ore.' },
  { id: 'solenne', name: 'SOLENNE', kind: 'ringed', x: 890, y: 490, radius: 54, colour: '#c9a7eb', ring: true, resource: 'helium', blurb: 'Ringed giant — gas scoops in its rings.' },
  { id: 'nyx', name: 'NYX HOLLOW', kind: 'anomaly', x: 700, y: 600, radius: 38, colour: '#7b2fbe', ring: false, resource: 'data', blurb: 'A dark anomaly hums with old signals.' },
  { id: 'ivos', name: "IVO'S REST", kind: 'derelict', x: 360, y: 610, radius: 32, colour: '#90a4ae', ring: false, resource: 'salvage', blurb: 'A derelict station, lights still on.' },
  { id: 'beacon', name: 'EMBER BEACON', kind: 'beacon', x: 540, y: 360, radius: 30, colour: '#ff6d3d', ring: false, resource: 'data', blurb: 'The lost beacon — chart it last.' },
];

export const ASTEROIDS = { count: 7, minRadius: 9, maxRadius: 20, maxSpeed: 26 };
export const PODS = { count: 5, radius: 10, fuel: 12, alloy: 8 };

export const PALETTE = {
  backdrop: '#05070f',
  deep: '#0a1024',
  nebulaA: '#1b2a5e',
  nebulaB: '#3d1a4d',
  nebulaC: '#0e3a3a',
  text: '#eef3fa',
  muted: '#9aa7bd',
  dim: '#5f6c84',
  panel: 'rgba(10, 16, 34, 0.82)',
  panelEdge: '#2a3a5e',
  gold: '#ffd166',
  cyan: '#4cc9f0',
  green: '#7ee081',
  red: '#ef476f',
  orange: '#ff6d3d',
  ship: '#f4f6f8',
  flame: '#ffb703',
  route: '#4cc9f0',
  scan: '#7ee081',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Best chart (most places found) kept between visits, this browser only. */
export const BEST_KEY = 'ember-reach.best-chart';
