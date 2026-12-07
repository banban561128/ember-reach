// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 chart is scaled to fit the window and centred. The left three
// quarters are the star map; the right column is the ship's panel — resources,
// the chart list and the discovery log — so every screenshot shows the ship,
// the places, a resource figure and the log in one frame.
import { FIELD, FONT, FUEL, LEVELS, PALETTE, SHIP } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const PANEL_X = 980;
const MAP_RIGHT = 968;
const TOP_BAR = 64;

function planetTexture(context, place, time) {
  const { x, y, radius } = place;
  if (place.kind === 'station' || place.kind === 'derelict' || place.kind === 'beacon') return;
  // A breathing atmosphere halo, so each world glows against the dark.
  const halo = context.createRadialGradient(x, y, radius * 0.9, x, y, radius * 1.45);
  halo.addColorStop(0, place.colour);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  context.globalAlpha = 0.16 + 0.05 * Math.sin(time * 1.2 + place.x);
  context.fillStyle = halo;
  context.fillRect(x - radius * 1.5, y - radius * 1.5, radius * 3, radius * 3);
  context.globalAlpha = 1;
  // Bands and shading make each world read as a place, not a flat disc.
  const grad = context.createRadialGradient(x - radius * 0.35, y - radius * 0.35, radius * 0.1, x, y, radius);
  grad.addColorStop(0, place.colour);
  grad.addColorStop(1, '#0a0f1e');
  context.fillStyle = grad;
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
  context.save();
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.clip();
  if (place.kind === 'ringed' || place.kind === 'ocean') {
    // Cloud bands that drift slowly across the face, like weather.
    const drift = (time * 7) % (radius * 1.2);
    context.globalAlpha = 0.25;
    context.fillStyle = '#ffffff';
    for (let i = -2; i <= 3; i += 1) {
      const bandX = x - radius + ((i * radius * 0.62 + drift) % (radius * 2.4));
      context.fillRect(bandX, y + (i % 3) * radius * 0.32 - radius * 0.3, radius * 0.9, radius * 0.13);
    }
    // One bright storm spot that crawls along a band.
    context.globalAlpha = 0.5;
    context.fillStyle = '#ffffff';
    const stormX = x + Math.sin(time * 0.25 + place.y) * radius * 0.55;
    context.beginPath();
    context.ellipse(stormX, y + radius * 0.28, radius * 0.2, radius * 0.1, 0, 0, Math.PI * 2);
    context.fill();
  } else if (place.kind === 'rocky' || place.kind === 'desert') {
    // Craters that creep as the world turns, plus a slow terminator shadow.
    context.fillStyle = '#000000';
    for (let i = 0; i < 5; i += 1) {
      const cx = x + Math.sin(i * 2.7 + place.x + time * 0.12) * radius * 0.5;
      const cy = y + Math.cos(i * 1.9 + place.y) * radius * 0.45;
      context.globalAlpha = 0.22;
      context.beginPath();
      context.arc(cx, cy, radius * 0.16, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 0.2;
    context.fillStyle = '#000000';
    const shadowX = x + Math.sin(time * 0.15) * radius * 0.4;
    context.beginPath();
    context.arc(shadowX + radius * 0.6, y, radius * 0.9, 0, Math.PI * 2);
    context.fill();
    // Drifting dust clouds over the desert.
    if (place.kind === 'desert') {
      context.globalAlpha = 0.16;
      context.fillStyle = '#fff3d6';
      for (let i = 0; i < 3; i += 1) {
        const cx = x + Math.sin(time * 0.3 + i * 2.1) * radius * 0.6;
        const cy = y + Math.cos(time * 0.22 + i) * radius * 0.4;
        context.beginPath();
        context.ellipse(cx, cy, radius * 0.34, radius * 0.12, 0, 0, Math.PI * 2);
        context.fill();
      }
    }
  } else if (place.kind === 'volcanic') {
    // Lava vents that flare and dim, with embers rising off them.
    for (let i = 0; i < 4; i += 1) {
      const cx = x + Math.sin(i * 3.1) * radius * 0.55;
      const cy = y + Math.cos(i * 2.3) * radius * 0.5;
      const flare = 0.5 + 0.5 * Math.sin(time * 3 + i * 1.7);
      context.globalAlpha = 0.35 + 0.45 * flare;
      context.fillStyle = '#ffd166';
      context.beginPath();
      context.arc(cx, cy, radius * (0.08 + 0.05 * flare), 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 0.5 * flare;
      context.fillStyle = '#ff6d3d';
      context.beginPath();
      context.arc(cx, cy - radius * 0.25 * flare, radius * 0.05, 0, Math.PI * 2);
      context.fill();
    }
  } else if (place.kind === 'anomaly') {
    // A slow spiral that winds around the dark core.
    context.globalAlpha = 0.4;
    context.strokeStyle = '#e0aaff';
    context.lineWidth = 3;
    for (let arm = 0; arm < 3; arm += 1) {
      context.beginPath();
      for (let t = 0; t <= Math.PI * 1.4; t += 0.2) {
        const r = (t / (Math.PI * 1.4)) * radius * 0.85;
        const a = t + time * 0.6 + arm * (Math.PI * 2 / 3);
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * r;
        if (t === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.stroke();
    }
    context.globalAlpha = 0.35 + 0.15 * Math.sin(time * 2 + place.x);
    context.fillStyle = '#e0aaff';
    context.beginPath();
    context.arc(x, y, radius * 0.55, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
  context.globalAlpha = 1;
  if (place.ring) {
    context.strokeStyle = 'rgba(201, 167, 235, 0.85)';
    context.lineWidth = 5;
    context.beginPath();
    context.ellipse(x, y, radius * 1.7, radius * 0.42, -0.35, 0, Math.PI * 2);
    context.stroke();
  }
}

function drawPlaceLabel(context, place) {
  context.font = `600 13px ${FONT}`;
  context.textAlign = 'center';
  context.fillStyle = place.charted ? PALETTE.green : PALETTE.text;
  const label = place.charted ? `✓ ${place.name}` : place.name;
  context.fillText(label, place.x, place.y + place.radius + 20);
  context.font = `11px ${FONT}`;
  context.fillStyle = PALETTE.muted;
  const tag = place.charted ? 'CHARTED' : place.kind === 'station' ? 'DOCK · REFUEL' : `SCAN · ${place.resource.toUpperCase()}`;
  context.fillText(tag, place.x, place.y + place.radius + 36);
}

function drawShip(context, state, time) {
  const ship = state.ship;
  const blink = ship.invulnerable > 0 && Math.floor(time * 10) % 2 === 0;
  context.save();
  context.translate(ship.x, ship.y);
  context.rotate(ship.angle);
  context.strokeStyle = 'rgba(76, 201, 240, 0.5)';
  context.lineWidth = 1.5;
  context.beginPath();
  context.arc(0, 0, SHIP.radius + 9, 0, Math.PI * 2);
  context.stroke();
  if (!blink) {
    // Little survey ship, nose to +x: swept wings, slim fuselage, glass
    // canopy, twin engine pods with a glowing nozzle each.
    const R = SHIP.radius;
    if (ship.thrusting) {
      // Twin flames, flickering, one per engine pod.
      for (const side of [-1, 1]) {
        const len = 14 + Math.random() * 10;
        context.fillStyle = PALETTE.flame;
        context.beginPath();
        context.moveTo(-R - 2, side * 5);
        context.lineTo(-R - 2 - len, side * 5);
        context.lineTo(-R - 2 - len * 0.55, side * 2.5);
        context.closePath();
        context.fill();
      }
    }
    // Swept-back delta wings.
    context.fillStyle = '#8fa8c8';
    context.beginPath();
    context.moveTo(R * 0.1, -3);
    context.lineTo(-R - 1, -R - 4);
    context.lineTo(-R + 2, -3);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(R * 0.1, 3);
    context.lineTo(-R - 1, R + 4);
    context.lineTo(-R + 2, 3);
    context.closePath();
    context.fill();
    // Slim fuselage, pointed nose, wider tail.
    context.fillStyle = PALETTE.ship;
    context.beginPath();
    context.moveTo(R + 9, 0);
    context.quadraticCurveTo(R * 0.4, -5.5, -R - 1, -4.5);
    context.lineTo(-R - 1, 4.5);
    context.quadraticCurveTo(R * 0.4, 5.5, R + 9, 0);
    context.closePath();
    context.fill();
    context.strokeStyle = 'rgba(76, 201, 240, 0.8)';
    context.lineWidth = 1;
    context.stroke();
    // Tail fin on top.
    context.fillStyle = '#8fa8c8';
    context.beginPath();
    context.moveTo(-R + 2, -3);
    context.lineTo(-R - 5, -9);
    context.lineTo(-R + 5, -3);
    context.closePath();
    context.fill();
    // Twin engine pods at the tail.
    for (const side of [-1, 1]) {
      context.fillStyle = '#5d7a9e';
      context.fillRect(-R - 4, side * 5 - 2.5, 5, 5);
      context.fillStyle = ship.thrusting ? PALETTE.flame : '#ffb703';
      context.beginPath();
      context.arc(-R - 4, side * 5, 2, 0, Math.PI * 2);
      context.fill();
    }
    // Glass canopy over the nose.
    context.fillStyle = PALETTE.cyan;
    context.beginPath();
    context.ellipse(R * 0.45, 0, 5, 2.8, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255,255,255,0.85)';
    context.beginPath();
    context.ellipse(R * 0.55, -0.8, 2, 1, 0, 0, Math.PI * 2);
    context.fill();
  }
  context.restore();
  // Route line to the mouse waypoint.
  if (state.target) {
    context.strokeStyle = PALETTE.route;
    context.globalAlpha = 0.6;
    context.setLineDash([6, 6]);
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(ship.x, ship.y);
    context.lineTo(state.target.x, state.target.y);
    context.stroke();
    context.setLineDash([]);
    context.globalAlpha = 1;
    context.strokeStyle = PALETTE.route;
    context.beginPath();
    context.arc(state.target.x, state.target.y, 7, 0, Math.PI * 2);
    context.stroke();
  }
  // Scan ring around the place being scanned.
  if (state.scanning) {
    const p = state.scanning;
    context.strokeStyle = PALETTE.scan;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(p.x, p.y, p.radius + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * state.scanProgress);
    context.stroke();
    context.font = `700 14px ${FONT}`;
    context.textAlign = 'center';
    context.fillStyle = PALETTE.scan;
    context.fillText(`SCANNING… ${Math.floor(state.scanProgress * 100)}%`, p.x, p.y - p.radius - 22);
  }
}

function drawTopBar(context, state) {
  context.fillStyle = 'rgba(5, 8, 18, 0.9)';
  context.fillRect(0, 0, FIELD.width, TOP_BAR);
  context.strokeStyle = PALETTE.panelEdge;
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(0, TOP_BAR + 0.5);
  context.lineTo(FIELD.width, TOP_BAR + 0.5);
  context.stroke();
  context.textBaseline = 'alphabetic';
  context.textAlign = 'left';
  context.font = `800 26px ${FONT}`;
  context.fillStyle = PALETTE.gold;
  context.fillText('EMBER REACH', 20, 40);
  context.font = `13px ${FONT}`;
  context.fillStyle = PALETTE.muted;
  context.fillText('SS AURORAL · survey ship LUMEN-7', 216, 38);
  const remain = Math.max(0, Math.ceil(state.level.missionSeconds - state.elapsed));
  const mm = Math.floor(remain / 60);
  const ss = String(remain % 60).padStart(2, '0');
  context.font = `700 17px ${FONT}`;
  context.fillStyle = PALETTE.text;
  context.fillText(`SOL ${state.sol}   ·   LV${state.levelIndex + 1}   ·   WINDOW ${mm}:${ss}`, 470, 39);
  // Fuel gauge.
  context.font = `700 13px ${FONT}`;
  context.fillStyle = state.fuel < 25 ? PALETTE.red : PALETTE.text;
  context.fillText('FUEL', 790, 26);
  context.fillStyle = '#1a2440';
  context.fillRect(790, 32, 120, 12);
  context.fillStyle = state.fuel < 25 ? PALETTE.red : PALETTE.gold;
  context.fillRect(790, 32, 120 * (state.fuel / FUEL.max), 12);
  context.fillStyle = PALETTE.text;
  context.font = `700 15px ${FONT}`;
  context.fillText(`${Math.floor(state.fuel)}`, 918, 44);
  // Hull + chart count.
  context.font = `700 13px ${FONT}`;
  context.fillStyle = PALETTE.muted;
  context.fillText('HULL', 960, 26);
  context.fillStyle = PALETTE.text;
  context.font = `700 15px ${FONT}`;
  context.fillText(`${Math.floor(state.hull)}%`, 960, 44);
  context.font = `700 15px ${FONT}`;
  context.fillStyle = PALETTE.green;
  context.textAlign = 'right';
  context.fillText(`CHARTED ${state.charted}/9`, FIELD.width - 20, 40);
  context.textAlign = 'left';
}

function drawSidePanel(context, state) {
  context.fillStyle = PALETTE.panel;
  context.fillRect(PANEL_X, TOP_BAR + 8, FIELD.width - PANEL_X - 12, FIELD.height - TOP_BAR - 20);
  context.strokeStyle = PALETTE.panelEdge;
  context.strokeRect(PANEL_X + 0.5, TOP_BAR + 8.5, FIELD.width - PANEL_X - 13, FIELD.height - TOP_BAR - 21);
  let y = TOP_BAR + 34;
  context.font = `800 14px ${FONT}`;
  context.fillStyle = PALETTE.text;
  context.fillText('RESOURCES', PANEL_X + 16, y);
  const rows = [
    ['HELIUM-3', state.helium, PALETTE.gold],
    ['ALLOY', state.alloy, '#c9a27e'],
    ['DATA', state.data, PALETTE.cyan],
    ['SALVAGE', state.salvage, '#90a4ae'],
    ['CREDITS', state.credits, PALETTE.green],
  ];
  y += 8;
  for (const [label, value, colour] of rows) {
    y += 26;
    context.font = `13px ${FONT}`;
    context.fillStyle = PALETTE.muted;
    context.fillText(label, PANEL_X + 16, y);
    context.font = `800 20px ${FONT}`;
    context.fillStyle = colour;
    context.textAlign = 'right';
    context.fillText(String(value), FIELD.width - 28, y);
    context.textAlign = 'left';
  }
  y += 26;
  context.strokeStyle = PALETTE.panelEdge;
  context.beginPath();
  context.moveTo(PANEL_X + 16, y);
  context.lineTo(FIELD.width - 28, y);
  context.stroke();
  y += 28;
  context.font = `800 14px ${FONT}`;
  context.fillStyle = PALETTE.text;
  context.fillText('CHART', PANEL_X + 16, y);
  y += 6;
  for (const place of state.places) {
    y += 22;
    context.font = `13px ${FONT}`;
    context.fillStyle = place.charted ? PALETTE.green : PALETTE.muted;
    context.fillText(`${place.charted ? '✓' : '○'}  ${place.name}`, PANEL_X + 16, y);
    context.textAlign = 'right';
    context.fillStyle = PALETTE.dim;
    context.fillText(place.resource.toUpperCase(), FIELD.width - 28, y);
    context.textAlign = 'left';
  }
  y += 22;
  context.strokeStyle = PALETTE.panelEdge;
  context.beginPath();
  context.moveTo(PANEL_X + 16, y);
  context.lineTo(FIELD.width - 28, y);
  context.stroke();
  y += 28;
  context.font = `800 14px ${FONT}`;
  context.fillStyle = PALETTE.text;
  context.fillText('DISCOVERY LOG', PANEL_X + 16, y);
  y += 26;
  context.font = `12px ${FONT}`;
  for (const entry of state.log) {
    if (y > FIELD.height - 44) break;
    context.fillStyle = PALETTE.gold;
    context.fillText(`SOL ${entry.sol}`, PANEL_X + 16, y);
    context.fillStyle = PALETTE.text;
    const lines = wrapLogLine(context, entry.text, PANEL_X + 66, y, FIELD.width - 28 - (PANEL_X + 66));
    y += (lines - 1) * 15 + 20;
  }
}

function wrapLogLine(context, text, x, y, maxWidth) {
  const words = text.split(' ');
  const lines = [''];
  for (const word of words) {
    const test = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
    if (context.measureText(test).width > maxWidth && lines[lines.length - 1]) lines.push(word);
    else lines[lines.length - 1] = test;
  }
  // At most two lines per entry, so entries never run into each other.
  const shown = lines.slice(0, 2);
  if (lines.length > 2) shown[1] = `${shown[1]}…`;
  shown.forEach((line, i) => context.fillText(line, x, y + i * 15));
  return shown.length;
}

function drawBanner(context, state) {
  if (!state.banner || state.bannerTimer <= 0) return;
  const alpha = Math.min(1, state.bannerTimer);
  context.save();
  context.globalAlpha = alpha;
  context.font = `800 22px ${FONT}`;
  const width = context.measureText(state.banner).width + 48;
  const x = (MAP_RIGHT - width) / 2 + 10;
  context.fillStyle = 'rgba(10, 20, 10, 0.88)';
  context.fillRect(x, 78, width, 44);
  context.strokeStyle = PALETTE.green;
  context.lineWidth = 2;
  context.strokeRect(x + 1, 79, width - 2, 42);
  context.fillStyle = PALETTE.green;
  context.textAlign = 'center';
  context.fillText(state.banner, MAP_RIGHT / 2 + 10, 108);
  context.restore();
  context.textAlign = 'left';
}

function drawControlsHint(context) {
  context.font = `12px ${FONT}`;
  context.fillStyle = PALETTE.dim;
  context.fillText('W/↑ thrust · A D steer · click to fly there · E scan near a place · P pause', 20, FIELD.height - 14);
}

function drawPanelOverlay(context, title, lines, prompt, accent) {
  const width = 640;
  const height = 150 + lines.length * 32;
  const x = (FIELD.width - width) / 2;
  const y = (FIELD.height - height) / 2;
  context.fillStyle = 'rgba(5, 8, 18, 0.72)';
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  context.fillStyle = PALETTE.panel;
  context.fillRect(x, y, width, height);
  context.strokeStyle = accent;
  context.lineWidth = 2;
  context.strokeRect(x + 1, y + 1, width - 2, height - 2);
  context.textAlign = 'center';
  context.font = `800 40px ${FONT}`;
  context.fillStyle = PALETTE.text;
  context.fillText(title, FIELD.width / 2, y + 72);
  context.font = `17px ${FONT}`;
  context.fillStyle = PALETTE.muted;
  lines.forEach((line, i) => context.fillText(line, FIELD.width / 2, y + 118 + i * 32));
  context.font = `700 18px ${FONT}`;
  context.fillStyle = accent;
  context.fillText(prompt, FIELD.width / 2, y + height - 28);
  context.textAlign = 'left';
}

// Title screen: four level cards in a row, one launch button underneath.
// The geometry lives here so the main loop can hit-test clicks against it.
const TITLE_PANEL = { x: 190, y: 118, w: 900, h: 480 };
const CARD_W = 210;
const CARD_H = 180;
const CARD_GAP = 20;
const CARD_Y = TITLE_PANEL.y + 138;
const LAUNCH = { x: (FIELD.width - 360) / 2, y: TITLE_PANEL.y + 348, w: 360, h: 52 };

export function titleLayout() {
  const total = LEVELS.length * CARD_W + (LEVELS.length - 1) * CARD_GAP;
  const x0 = TITLE_PANEL.x + (TITLE_PANEL.w - total) / 2;
  return {
    cards: LEVELS.map((_, i) => ({ x: x0 + i * (CARD_W + CARD_GAP), y: CARD_Y, w: CARD_W, h: CARD_H })),
    launch: { ...LAUNCH },
  };
}

/** Next-level button shown under the win panel, or null on the last level. */
export function winLayout(state) {
  if (state.levelIndex >= LEVELS.length - 1) return null;
  return { x: (FIELD.width - 440) / 2, y: 503, w: 440, h: 48 };
}

function drawTitle(context, state, best, ui) {
  const selected = ui.selectedLevel ?? 1;
  const cleared = ui.cleared ?? [];
  context.fillStyle = 'rgba(5, 8, 18, 0.72)';
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  context.fillStyle = PALETTE.panel;
  context.fillRect(TITLE_PANEL.x, TITLE_PANEL.y, TITLE_PANEL.w, TITLE_PANEL.h);
  context.strokeStyle = PALETTE.gold;
  context.lineWidth = 2;
  context.strokeRect(TITLE_PANEL.x + 1, TITLE_PANEL.y + 1, TITLE_PANEL.w - 2, TITLE_PANEL.h - 2);
  context.textAlign = 'center';
  context.font = `800 44px ${FONT}`;
  context.fillStyle = PALETTE.text;
  context.fillText('EMBER REACH', FIELD.width / 2, TITLE_PANEL.y + 68);
  context.font = `16px ${FONT}`;
  context.fillStyle = PALETTE.muted;
  context.fillText('Chart all 9 places of the Ember Reach before the survey window closes.', FIELD.width / 2, TITLE_PANEL.y + 102);
  const layout = titleLayout();
  LEVELS.forEach((level, i) => {
    const card = layout.cards[i];
    const isSelected = i === selected;
    context.fillStyle = isSelected ? 'rgba(255, 209, 102, 0.14)' : 'rgba(10, 16, 34, 0.9)';
    context.fillRect(card.x, card.y, card.w, card.h);
    context.strokeStyle = isSelected ? PALETTE.gold : PALETTE.panelEdge;
    context.lineWidth = isSelected ? 3 : 1.5;
    context.strokeRect(card.x + 1, card.y + 1, card.w - 2, card.h - 2);
    context.fillStyle = isSelected ? PALETTE.gold : PALETTE.muted;
    context.font = `800 13px ${FONT}`;
    context.fillText(level.tag, card.x + card.w / 2, card.y + 28);
    context.fillStyle = PALETTE.text;
    context.font = `800 19px ${FONT}`;
    context.fillText(level.name, card.x + card.w / 2, card.y + 56);
    context.fillStyle = PALETTE.gold;
    context.font = `15px ${FONT}`;
    context.fillText('★'.repeat(level.stars) + '☆'.repeat(4 - level.stars), card.x + card.w / 2, card.y + 82);
    context.fillStyle = PALETTE.muted;
    context.font = `13px ${FONT}`;
    context.fillText(level.desc1, card.x + card.w / 2, card.y + 110);
    context.fillText(level.desc2, card.x + card.w / 2, card.y + 132);
    if (cleared.includes(i)) {
      context.fillStyle = PALETTE.green;
      context.font = `700 13px ${FONT}`;
      context.fillText('✓ CLEARED', card.x + card.w / 2, card.y + 158);
    }
  });
  context.fillStyle = PALETTE.gold;
  context.fillRect(LAUNCH.x, LAUNCH.y, LAUNCH.w, LAUNCH.h);
  context.fillStyle = '#05070f';
  context.font = `800 19px ${FONT}`;
  context.fillText(`LAUNCH — ${LEVELS[selected].tag} · ${LEVELS[selected].name}`, FIELD.width / 2, LAUNCH.y + 33);
  context.fillStyle = PALETTE.muted;
  context.font = `14px ${FONT}`;
  context.fillText('Press 1–4 or click a card to choose a level · Space to launch', FIELD.width / 2, LAUNCH.y + 78);
  context.fillStyle = PALETTE.dim;
  context.font = `13px ${FONT}`;
  context.fillText('W/↑ thrust · A D steer · click to fly there · E scan · dock at Helios Gate to refuel', FIELD.width / 2, TITLE_PANEL.y + TITLE_PANEL.h - 18);
  context.textAlign = 'left';
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function drawBackground(state, time) {
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, PALETTE.backdrop);
    grad.addColorStop(1, PALETTE.deep);
    context.fillStyle = grad;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const nebula of state.nebulae) {
      const colour = nebula.hue === 0 ? PALETTE.nebulaA : nebula.hue === 1 ? PALETTE.nebulaB : PALETTE.nebulaC;
      const g = context.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.r);
      g.addColorStop(0, colour);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      context.globalAlpha = 0.32;
      context.fillStyle = g;
      context.fillRect(nebula.x - nebula.r, nebula.y - nebula.r, nebula.r * 2, nebula.r * 2);
      context.globalAlpha = 1;
    }
    for (const star of state.stars) {
      context.globalAlpha = 0.5 + 0.5 * Math.sin(time * 1.5 + star.twinkle);
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawMap(state, time) {
    for (const place of state.places) {
      // Scan-range ring for the nearest uncharted place, so the player sees the goal.
      planetTexture(context, place, time);
      if (place.kind === 'station') {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(place.x, place.y, place.radius, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = PALETTE.gold;
        context.font = `700 11px ${FONT}`;
        context.textAlign = 'center';
        context.fillText('⬢ HELIOS', place.x, place.y + 4);
        context.textAlign = 'left';
      }
      if (place.kind === 'beacon') {
        context.strokeStyle = PALETTE.orange;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(place.x, place.y, place.radius + 8 + 4 * Math.sin(time * 3), 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = PALETTE.orange;
        context.beginPath();
        context.arc(place.x, place.y, 6 + 2 * Math.sin(time * 3), 0, Math.PI * 2);
        context.fill();
      }
      if (place.kind === 'derelict') {
        context.strokeStyle = '#90a4ae';
        context.lineWidth = 2;
        context.save();
        context.translate(place.x, place.y);
        context.rotate(0.6);
        context.strokeRect(-12, -12, 24, 24);
        context.restore();
        context.fillStyle = '#ffd166';
        context.beginPath();
        context.arc(place.x - 14, place.y - 14, 3, 0, Math.PI * 2);
        context.arc(place.x + 14, place.y + 12, 3, 0, Math.PI * 2);
        context.fill();
      }
      context.strokeStyle = place.charted ? PALETTE.green : 'rgba(238, 243, 250, 0.35)';
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(place.x, place.y, place.radius + 1, 0, Math.PI * 2);
      context.stroke();
      drawPlaceLabel(context, place);
    }
    // Salvage pods.
    for (const pod of state.pods) {
      if (!pod.active) continue;
      const bobY = pod.y + Math.sin(pod.bob) * 3;
      context.fillStyle = PALETTE.gold;
      context.beginPath();
      context.arc(pod.x, bobY, 9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#05070f';
      context.font = `800 11px ${FONT}`;
      context.textAlign = 'center';
      context.fillText('$', pod.x, bobY + 4);
      context.textAlign = 'left';
    }
    // Asteroids.
    for (const a of state.asteroids) {
      context.save();
      context.translate(a.x, a.y);
      context.rotate(a.rotation);
      context.fillStyle = '#6b7280';
      context.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const angle = (i / 7) * Math.PI * 2;
        const r = a.radius * (0.8 + 0.2 * Math.sin(i * 2.4));
        if (i === 0) context.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
        else context.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
      }
      context.closePath();
      context.fill();
      context.restore();
    }
    drawShip(context, state, time);
  }

  /** Paint one frame: background, map, HUD, side panel, banner, and any overlay. */
  function draw(state, screen, best, ui = {}) {
    const time = performance.now() / 1000;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawBackground(state, time);
    drawMap(state, time);
    drawTopBar(context, state);
    drawSidePanel(context, state);
    drawBanner(context, state);
    drawControlsHint(context);
    if (screen === SCREEN_TITLE) {
      drawTitle(context, state, best, ui);
    } else if (screen === SCREEN_PAUSED) {
      drawPanelOverlay(context, 'PAUSED', ['The Reach waits for you.'], 'Press P to resume', PALETTE.cyan);
    } else if (screen === SCREEN_WIN) {
      drawPanelOverlay(context, 'CHART COMPLETE', [
        `${state.level.tag} · ${state.level.name} — all 9 places charted`,
        `${state.helium} helium-3 · ${state.alloy} alloy · ${state.data} data · ${state.credits} credits earned`,
        `Hull ${Math.floor(state.hull)}% · fuel ${Math.floor(state.fuel)} left — the Reach is mapped.`,
      ], 'Press Space to fly again', PALETTE.green);
      const btn = winLayout(state);
      if (btn) {
        const next = LEVELS[state.levelIndex + 1];
        context.fillStyle = PALETTE.green;
        context.fillRect(btn.x, btn.y, btn.w, btn.h);
        context.fillStyle = '#05070f';
        context.font = `800 18px ${FONT}`;
        context.textAlign = 'center';
        context.fillText(`NEXT LEVEL — ${next.tag} · ${next.name}  (N)`, FIELD.width / 2, btn.y + 32);
        context.textAlign = 'left';
      }
    } else if (screen === SCREEN_OVER) {
      const reason = state.overReason === 'stranded'
        ? 'Out of fuel, adrift in the dark.'
        : state.overReason === 'wrecked'
          ? 'The Auroral broke apart on an asteroid.'
          : 'The survey window closed with the chart unfinished.';
      drawPanelOverlay(context, 'MISSION OVER', [
        reason,
        `${state.level.tag} · ${state.level.name} — charted ${state.charted}/9 places · ${state.credits} credits · best chart ${best}/9`,
      ], 'Press Space to try again', PALETTE.red);
    }
  }

  function toField(clientX, clientY) {
    return { x: (clientX - view.x) / view.scale, y: (clientY - view.y) / view.scale };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toField };
}
