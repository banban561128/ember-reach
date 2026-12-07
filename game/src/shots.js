// The screenshot scenes behind ?shot=start|survey|discovery|victory. Each one
// plays the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (turn toward the next uncharted place, thrust,
// scan in range, dodge nothing — the chart is the point), so every frame is
// what a real game looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_DISCOVERED } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 6;
const SURVEY_SECONDS = 55;
const DISCOVERY_SECONDS = 150;
const VICTORY_SECONDS = 900;

function steerTo(world, place) {
  const ship = world.state.ship;
  // Stand off a planet's edge instead of flying into its middle, so the ship
  // stays visible beside the world it is scanning. Home station is the
  // exception: docking needs the ship close to its centre.
  let aimX = place.x;
  let aimY = place.y;
  if (place.kind !== 'station') {
    const dx = ship.x - place.x;
    const dy = ship.y - place.y;
    const len = Math.hypot(dx, dy) || 1;
    aimX = place.x + (dx / len) * (place.radius + 46);
    aimY = place.y + (dy / len) * (place.radius + 46);
  }
  const dx = aimX - ship.x;
  const dy = aimY - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 26) return { thrust: 0, turn: 0, scan: false };
  const want = Math.atan2(dy, dx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  // Coast in close: arrive slow enough to scan or dock instead of overshooting.
  const speed = Math.hypot(ship.vx, ship.vy);
  const thrust = dist < 130 && speed > 55 ? 0 : 1;
  return { thrust, turn: diff > 0.08 ? 1 : diff < -0.08 ? -1 : 0, scan: false };
}

/** Fly the ship to each uncharted place in turn and scan it, stopping once
 *  `maxCharted` places are charted (or the seconds run out). Returns events seen. */
function autopilot(world, seconds, maxCharted) {
  let events = 0;
  let returning = false;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const state = world.state;
    if (state.over) break;
    if (state.charted >= maxCharted) break;
    // Low fuel: fly home and dock until the tanks are nearly full, then resume.
    if (state.fuel < 40) returning = true;
    if (returning) {
      if (state.fuel > 85) returning = false;
      else {
        events |= world.step(STEP, ...Object.values(steerTo(world, state.places[0])));
        continue;
      }
    }
    const next = state.places.find((p) => !p.charted);
    if (!next) break;
    const gap = Math.hypot(next.x - state.ship.x, next.y - state.ship.y) - next.radius;
    let command;
    if (gap < state.level.scanRange - 12 && !state.scanning) {
      // Brake into scan range, then scan.
      command = { thrust: 0, turn: 0, scan: true };
    } else if (state.scanning) {
      command = { thrust: 0, turn: 0, scan: false };
    } else {
      command = steerTo(world, next);
    }
    events |= world.step(STEP, command.thrust, command.turn, command.scan);
    if (events & EVENT_DISCOVERED) {
      // Keep the discovery banner visible for the shot: freeze the timer.
      state.bannerTimer = 99;
    }
  }
  return events;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best chart to show. Unknown names stage the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'survey') {
    autopilot(world, SURVEY_SECONDS, 3);
    return { screen: SCREEN_PLAY, best: 2 };
  }
  if (name === 'discovery') {
    autopilot(world, DISCOVERY_SECONDS, 6);
    return { screen: SCREEN_PLAY, best: 5 };
  }
  if (name === 'victory') {
    autopilot(world, VICTORY_SECONDS, 9);
    return { screen: world.state.won ? SCREEN_WIN : SCREEN_PLAY, best: 9 };
  }
  for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, 0, 0, false);
  return { screen: SCREEN_TITLE, best: 0 };
}
