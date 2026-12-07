// The game's rules and state, with no drawing and no browser in it: the ship's
// thrust-and-drift flight, the nine charted places, scanning and discoveries,
// fuel and the mission clock, asteroids, salvage pods, and the discovery log.
// step() advances one fixed step and returns what happened as bit flags, so the
// caller can react (sound, banners) without the world knowing about screens.
import { ASTEROIDS, FIELD, FUEL, LEVELS, PLACES, PODS, SHIP, YIELD } from './config.js';

export const EVENT_SCAN_START = 1;
export const EVENT_DISCOVERED = 2;
export const EVENT_POD = 4;
export const EVENT_HIT = 8;
export const EVENT_STRANDED = 16;
export const EVENT_WRECKED = 32;
export const EVENT_CHARTED = 64;
export const EVENT_DOCKED = 128;

const TAU = Math.PI * 2;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** `levelIndex` 0–3 picks one of LEVELS; 1 (the standard survey) is the default. */
export function createWorld(random, levelIndex = 1) {
  const level = LEVELS[Math.max(0, Math.min(LEVELS.length - 1, levelIndex))];
  const stars = [];
  for (let i = 0; i < 170; i += 1) {
    stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, r: 0.6 + random() * 1.5, twinkle: random() * TAU });
  }
  const nebulae = [];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({ x: random() * FIELD.width, y: random() * FIELD.height, r: 130 + random() * 160, hue: i % 3 });
  }
  const asteroids = [];
  for (let i = 0; i < level.asteroids; i += 1) {
    const angle = random() * TAU;
    asteroids.push({
      x: 90 + random() * (FIELD.width - 300),
      y: 100 + random() * (FIELD.height - 220),
      radius: ASTEROIDS.minRadius + random() * (ASTEROIDS.maxRadius - ASTEROIDS.minRadius),
      vx: Math.cos(angle) * (6 + random() * ASTEROIDS.maxSpeed),
      vy: Math.sin(angle) * (6 + random() * ASTEROIDS.maxSpeed),
      spin: (random() - 0.5) * 1.2,
      rotation: random() * TAU,
    });
  }
  const pods = [];
  for (let i = 0; i < level.pods; i += 1) {
    pods.push({
      x: 120 + random() * 780,
      y: 120 + random() * (FIELD.height - 260),
      active: true,
      bob: random() * TAU,
    });
  }

  const ship = { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false, invulnerable: 0 };
  const places = PLACES.map((p) => ({ ...p, charted: false }));
  const log = [];
  const state = {
    ship, places, stars, nebulae, asteroids, pods, log,
    level, levelIndex,
    fuel: level.startFuel, hull: SHIP.hull,
    helium: 0, alloy: 0, data: 0, salvage: 0, credits: 0,
    charted: 0, elapsed: 0, sol: 1,
    scanning: null, scanProgress: 0,
    target: null, docked: false,
    banner: null, bannerTimer: 0,
    over: false, won: false, overReason: '',
  };

  function addLog(text) {
    const sol = Math.max(1, Math.floor(state.elapsed / 60) + 1);
    state.log.unshift({ sol, text });
    if (state.log.length > 6) state.log.length = 6;
  }

  function nearestPlace() {
    let best = null;
    let bestD = Infinity;
    for (const p of places) {
      const d = distance(ship.x, ship.y, p.x, p.y) - p.radius;
      if (d < bestD) { bestD = d; best = p; }
    }
    return { place: best, gap: bestD };
  }

  function reset() {
    ship.x = PLACES[0].x + 70;
    ship.y = PLACES[0].y;
    ship.vx = 0; ship.vy = 0; ship.angle = -Math.PI / 2; ship.thrusting = false; ship.invulnerable = 0;
    for (const p of places) p.charted = false;
    // Home is already charted: the survey starts from known ground.
    places[0].charted = true;
    for (const pod of pods) pod.active = true;
    state.fuel = level.startFuel; state.hull = SHIP.hull;
    state.helium = 0; state.alloy = 0; state.data = 0; state.salvage = 0; state.credits = 0;
    state.charted = 1; state.elapsed = 0; state.sol = 1;
    state.scanning = null; state.scanProgress = 0;
    state.target = null; state.docked = false;
    state.banner = null; state.bannerTimer = 0;
    state.over = false; state.won = false; state.overReason = '';
    state.log.length = 0;
    addLog('Launched from HELIOS GATE. Chart all 9 places before the window closes.');
    addLog('Tip: fly close to a place and press E — or click it — to scan.');
  }

  function finishDiscovery(place) {
    place.charted = true;
    state.charted += 1;
    let gain = '';
    if (place.resource === 'helium') { state.helium += YIELD.helium; gain = `+${YIELD.helium} HELIUM-3`; }
    else if (place.resource === 'alloy') { state.alloy += YIELD.alloy; gain = `+${YIELD.alloy} ALLOY`; }
    else if (place.resource === 'salvage') { state.salvage += YIELD.salvage; gain = `+${YIELD.salvage} SALVAGE`; }
    else { state.data += YIELD.data; gain = `+${YIELD.data} DATA`; }
    state.credits += 120 + state.charted * 40;
    state.banner = `DISCOVERED: ${place.name} — ${gain}`;
    state.bannerTimer = 3.2;
    addLog(`${place.name}: ${place.blurb} ${gain}.`);
    if (state.charted >= places.length) {
      state.won = true;
      state.over = true;
      state.overReason = 'chart';
      state.banner = 'CHART COMPLETE — THE EMBER REACH IS MAPPED';
      state.bannerTimer = 5;
      return EVENT_DISCOVERED | EVENT_CHARTED;
    }
    return EVENT_DISCOVERED;
  }

  /**
   * One fixed step. `thrust` is -1/0/1 for reverse/brake/forward along the ship's
   * nose, `turn` is -1/0/1, `scan` requests a scan this step. The mouse target
   * steers the ship toward it when set. Returns event flags.
   */
  function step(dt, thrust, turn, scan) {
    if (state.over) return 0;
    let events = 0;
    state.elapsed += dt;
    state.sol = Math.max(1, Math.floor(state.elapsed / 60) + 1);
    if (state.bannerTimer > 0) state.bannerTimer -= dt;
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    // Mouse waypoint: turn toward it and thrust while far away.
    let autoThrust = thrust;
    if (state.target) {
      const dx = state.target.x - ship.x;
      const dy = state.target.y - ship.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 26) state.target = null;
      else {
        const want = Math.atan2(dy, dx);
        let diff = want - ship.angle;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        ship.angle += Math.max(-SHIP.turn * dt, Math.min(SHIP.turn * dt, diff));
        autoThrust = 1;
      }
    } else if (turn !== 0) {
      ship.angle += turn * SHIP.turn * dt;
    }

    ship.thrusting = autoThrust !== 0 && state.fuel > 0;
    if (ship.thrusting) {
      const accel = SHIP.thrust * autoThrust;
      ship.vx += Math.cos(ship.angle) * accel * dt;
      ship.vy += Math.sin(ship.angle) * accel * dt;
      state.fuel = Math.max(0, state.fuel - level.fuelPerSecond * dt);
    }
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) {
      ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
      ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // Soft bounce off the chart edge.
    if (ship.x < 16) { ship.x = 16; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > FIELD.width - 16) { ship.x = FIELD.width - 16; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 16) { ship.y = 16; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > FIELD.height - 16) { ship.y = FIELD.height - 16; ship.vy = -Math.abs(ship.vy) * 0.5; }

    // Docking at Helios Gate refuels.
    const home = places[0];
    const homeGap = distance(ship.x, ship.y, home.x, home.y) - home.radius;
    if (homeGap < 26 && speed < 60) {
      state.docked = true;
      if (state.fuel < FUEL.max) {
        state.fuel = Math.min(FUEL.max, state.fuel + FUEL.dockRefuelPerSecond * dt);
        if (state.fuel >= FUEL.max) events |= EVENT_DOCKED;
      }
    } else state.docked = false;

    // Scanning: hold in range, press E (or click the place) to start.
    const near = nearestPlace();
    if (scan && !state.scanning && near.place && !near.place.charted && near.gap < level.scanRange && state.fuel >= level.scanFuel) {
      state.scanning = near.place;
      state.scanProgress = 0;
      state.fuel -= level.scanFuel;
      events |= EVENT_SCAN_START;
    }
    if (state.scanning) {
      const gap = distance(ship.x, ship.y, state.scanning.x, state.scanning.y) - state.scanning.radius;
      if (gap > level.scanRange + 40) {
        const lost = state.scanning;
        state.scanning = null;
        state.scanProgress = 0;
        addLog(`Scan of ${lost.name} lost — moved out of range.`);
      } else {
        // Hold position while scanning: brake hard so the ship does not drift
        // out of range (or behind a banner) mid-scan.
        ship.vx *= Math.max(0, 1 - 1.6 * dt);
        ship.vy *= Math.max(0, 1 - 1.6 * dt);
        state.scanProgress += dt / SHIP.scanSeconds;
        if (state.scanProgress >= 1) {
          const done = state.scanning;
          state.scanning = null;
          state.scanProgress = 0;
          events |= finishDiscovery(done);
        }
      }
    }

    // Salvage pods: fly through one to pick it up.
    for (const pod of pods) {
      if (!pod.active) continue;
      pod.bob += dt;
      if (distance(ship.x, ship.y, pod.x, pod.y) < SHIP.radius + PODS.radius + 6) {
        pod.active = false;
        state.fuel = Math.min(FUEL.max, state.fuel + PODS.fuel);
        state.alloy += PODS.alloy;
        state.credits += 40;
        addLog(`Salvage pod recovered: +${PODS.fuel} FUEL, +${PODS.alloy} ALLOY.`);
        events |= EVENT_POD;
      }
    }

    // Asteroids drift, wrap, and hurt on impact.
    for (const a of asteroids) {
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.rotation += a.spin * dt;
      if (a.x < -30) a.x = FIELD.width + 30;
      if (a.x > FIELD.width + 30) a.x = -30;
      if (a.y < -30) a.y = FIELD.height + 30;
      if (a.y > FIELD.height + 30) a.y = -30;
      if (ship.invulnerable === 0 && distance(ship.x, ship.y, a.x, a.y) < SHIP.radius + a.radius - 2) {
        state.hull -= SHIP.asteroidDamage;
        ship.invulnerable = 1.4;
        ship.vx = -ship.vx * 0.4;
        ship.vy = -ship.vy * 0.4;
        addLog(`Asteroid strike! Hull −${SHIP.asteroidDamage}%.`);
        events |= EVENT_HIT;
        if (state.hull <= 0) {
          state.hull = 0;
          state.over = true;
          state.won = false;
          state.overReason = 'wrecked';
          return events | EVENT_WRECKED;
        }
      }
    }

    // Out of fuel while adrift, far from home: stranded.
    if (state.fuel <= 0 && speed < 12 && homeGap > 60) {
      state.over = true;
      state.won = false;
      state.overReason = 'stranded';
      addLog('Fuel empty, adrift in the dark. Mission over.');
      return events | EVENT_STRANDED;
    }
    // Mission window closes.
    if (state.elapsed >= level.missionSeconds) {
      state.over = true;
      state.won = false;
      state.overReason = 'time';
      addLog('The survey window closed. The Reach stays half-charted.');
    }
    return events;
  }

  reset();
  return { state, reset, step, nearestPlace };
}
