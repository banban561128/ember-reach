// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between five screens: title, play,
// paused, victory and mission over. The title screen offers four levels of
// rising difficulty; the world is rebuilt for the level that is launched.
//
// ?seed=N fixes the starfield and the asteroids. ?shot=start|survey|discovery|
// victory (with &seed=N) stages that scene instead of running the loop, paints
// it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, LEVELS, LEVEL_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CHARTED, EVENT_DISCOVERED, EVENT_DOCKED, EVENT_HIT, EVENT_POD, EVENT_SCAN_START } from './world.js';
import { ACTION_CONFIRM, ACTION_NEXT, ACTION_PAUSE, ACTION_SCAN, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, titleLayout, winLayout } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let world = createWorld(createRandom(seed), 1);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best chart then lasts this visit only.
  }
}

function readCleared() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LEVEL_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((n) => Number.isInteger(n) && n >= 0 && n < LEVELS.length) : [];
  } catch {
    return [];
  }
}

function saveCleared(cleared) {
  try {
    window.localStorage.setItem(LEVEL_KEY, JSON.stringify(cleared));
  } catch {
    // Storage can be off: cleared levels then last this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  // A hit just before the shot must not blink the ship out of the frame.
  world.state.ship.invulnerable = 0;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { selectedLevel: 1, cleared: [] });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toField(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let cleared = readCleared();
  let selectedLevel = 1;
  let accumulator = 0;
  let last = performance.now();
  let scanQueued = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame(levelIndex) {
    // A fresh world for the chosen level: its asteroids, pods, fuel burn,
    // scan cost and window all come from that level.
    world = createWorld(createRandom(seed), levelIndex);
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce(`Playing ${world.state.level.tag} · ${world.state.level.name}. Chart all 9 places before the window closes.`);
  }

  function endGame() {
    screen = world.state.won ? SCREEN_WIN : SCREEN_OVER;
    if (world.state.charted > best) {
      best = world.state.charted;
      saveBest(best);
    }
    if (world.state.won && !cleared.includes(world.state.levelIndex)) {
      cleared = [...cleared, world.state.levelIndex];
      saveCleared(cleared);
    }
    announce(world.state.won
      ? `Chart complete on ${world.state.level.tag}. ${world.state.credits} credits.`
      : `Mission over. Charted ${world.state.charted} of 9 places.`);
  }

  function handleEvents(events) {
    if (events & EVENT_SCAN_START) audio.scanStart();
    if (events & EVENT_DISCOVERED) audio.discovered();
    if (events & EVENT_POD) audio.pickup();
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_CHARTED) audio.charted();
    if (events & EVENT_DOCKED) announce('Refuelled at Helios Gate.');
  }

  function inRect(point, rect) {
    return point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    const levelKey = input.takeLevel();
    if (levelKey >= 0 && screen === SCREEN_TITLE) {
      selectedLevel = levelKey;
      announce(`${LEVELS[selectedLevel].tag} · ${LEVELS[selectedLevel].name} selected. Press Space to launch.`);
    }
    if (click) {
      audio.unlock();
      if (screen === SCREEN_TITLE) {
        // Click a level card to select it, the launch button to start.
        const layout = titleLayout();
        const hit = layout.cards.findIndex((card) => inRect(click, card));
        if (hit >= 0) {
          selectedLevel = hit;
          announce(`${LEVELS[selectedLevel].tag} · ${LEVELS[selectedLevel].name} selected. Press Space to launch.`);
        } else if (inRect(click, layout.launch)) {
          startGame(selectedLevel);
        }
        return;
      }
      if (screen === SCREEN_WIN) {
        const btn = winLayout(world.state);
        if (btn && inRect(click, btn)) startGame(world.state.levelIndex + 1);
        else startGame(world.state.levelIndex);
        return;
      }
      if (screen === SCREEN_OVER) {
        startGame(world.state.levelIndex);
        return;
      }
      if (screen === SCREEN_PLAY) {
        // Clicking a place near the ship scans it; anywhere else sets a waypoint.
        const field = click;
        const near = world.nearestPlace();
        if (near.place && Math.hypot(field.x - near.place.x, field.y - near.place.y) < near.place.radius + 30) {
          world.state.target = { x: near.place.x, y: near.place.y };
        } else {
          world.state.target = { x: Math.min(968, Math.max(16, field.x)), y: Math.min(700, Math.max(80, field.y)) };
        }
      }
    }
    if (actions & ACTION_NEXT && screen === SCREEN_WIN && world.state.levelIndex < LEVELS.length - 1) {
      startGame(world.state.levelIndex + 1);
    } else if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame(screen === SCREEN_TITLE ? selectedLevel : world.state.levelIndex);
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_SCAN && screen === SCREEN_PLAY) scanQueued = true;
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const scan = scanQueued;
    scanQueued = false;
    const events = world.step(STEP, input.thrust(), input.turn(), scan);
    handleEvents(events);
    if (world.state.over) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, { selectedLevel, cleared });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Reach. Pick a level — 1 to 4 — then press Space to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
