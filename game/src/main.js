// main.js — input, game loop, screens, sound, and screenshot scenes.
// ?shot=cover|carve|campaign|end renders a frozen real game state.

import { SHEET, makeStone, makeRail } from './physics.js';
import { CALLS, RINKS, totalStars } from './data.js';
import { Match, loadProgress, saveProgress, freshStats } from './game.js';
import { drawCover, drawMatch, drawCampaign, W, H } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const ui = {
  screen: 'cover',
  progress: loadProgress(),
  rinkSel: 0,
  endsSel: 4,
  match: null,
  demo: null,
  callIdx: 0,
  aimY: -0.6,
  power: 57,
  curl: 0.55,
  sweeping: false,
  muted: false,
  buttons: [],
  frozen: Boolean(shot),
};
ui.progress.stars = totalStars(ui.progress.stats);
ui.rinkSel = Math.min(ui.progress.unlockedRink, 5);
ui.endsSel = RINKS[ui.rinkSel].ends;

Object.defineProperty(ui, 'aimSpeed', { get: () => 3.4 + (ui.power / 100) * 3.6 });
Object.defineProperty(ui, 'aimAngle', {
  get: () => Math.atan2(ui.aimY, SHEET.teeX - SHEET.hackX),
});

// ---- demo scene for the poster cover: a real Match object, dressed ----
function railCurve(owner, pts, rides = 0, broken = false) {
  const r = makeRail(owner, pts[0][0], pts[0][1]);
  r.points = pts.map(([x, y]) => ({ x, y }));
  r.rides = rides; r.broken = broken;
  return r;
}
function stoneAt(team, x, y, spin = 0) {
  const s = makeStone(team, x, y);
  s.spin = spin;
  return s;
}
function buildDemo() {
  const m = new Match(3, 10, ui.progress); // Aurora Vault vs Theo
  m.end = 7;
  m.scores = { red: 5, gold: 4 };
  m.endScores = [
    { red: 0, gold: 2 }, { red: 1, gold: 0 }, { red: 0, gold: 1 },
    { red: 2, gold: 0 }, { red: 0, gold: 1 }, { red: 2, gold: 0 },
  ];
  m.rails = [
    railCurve('red', [[12, -0.9], [18, -0.75], [24, -0.55], [30, -0.35], [34, -0.15], [37.4, 0.05]]),
    railCurve('gold', [[13, 1.15], [19, 0.95], [25, 0.8], [31, 0.62], [35, 0.5], [37.8, 0.42]], 1),
    railCurve('red', [[15, 1.7], [21, 1.55], [27, 1.45], [32, 1.5]], 2, true),
  ];
  m.stones = [
    stoneAt('gold', 34.6, 0.55, 0.4),
    stoneAt('red', 38.15, 0.32, 1.1),
    stoneAt('gold', 38.95, -0.55, 2.0),
    stoneAt('red', 39.35, 0.75, 0.2),
    stoneAt('gold', 37.55, -0.95, 1.4),
    stoneAt('gold', 35.7, -1.25, 0.7),
    stoneAt('red', 36.7, 1.2, 1.8),
    stoneAt('red', 30.5, -0.42, 0.9), // the sliding, carving stone
  ];
  m.thrown = { red: 5, gold: 5 };
  return m;
}
ui.demo = buildDemo();

// ---- screenshot scenes (frozen, but the game's own render code) ----
function setupShot(name) {
  if (name === 'carve') {
    ui.screen = 'match';
    const m = new Match(2, 6, ui.progress); // Emberline vs Theo
    m.end = 5; m.scores = { red: 4, gold: 3 };
    m.endScores = [{ red: 2, gold: 0 }, { red: 0, gold: 1 }, { red: 1, gold: 0 }, { red: 1, gold: 2 }];
    m.rails = [
      railCurve('gold', [[14, 0.9], [20, 0.75], [26, 0.62], [32, 0.5], [36, 0.45]], 1),
      railCurve('red', [[16, -0.55], [21, -0.45], [26, -0.32], [29.5, -0.2]]),
    ];
    m.stones = [
      stoneAt('gold', 34.8, 0.6, 0.3),
      stoneAt('red', 38.3, 0.25, 1.2),
      stoneAt('gold', 39.1, -0.5, 2.2),
      stoneAt('red', 37.7, -0.85, 0.6),
      stoneAt('red', 29.5, -0.2, 0.8),
    ];
    m.thrown = { red: 4, gold: 4 };
    m.phase = 'sliding';
    m.active = m.stones[m.stones.length - 1];
    m.active.moving = true; m.active.onRail = m.rails[1].id;
    m.sweeping = true; ui.sweeping = true;
    m.message = 'Sweeping carves the rail — the next stone rides it at friction −38%.';
    m.lastCall = 'You: DRAW to the button';
    ui.match = m;
  } else if (name === 'campaign') {
    ui.screen = 'campaign';
    ui.progress = {
      unlockedRink: 3,
      rinkWins: [2, 1, 1, 0, 0, 0],
      stats: {
        ...freshStats(), railsCarved: 9, railRides: 6, railsCracked: 5,
        railsBroken: 2, rivalCrossings: 3, buttonStones: 2, drawsInHouse: 14,
        takeouts: 4, guardsStanding: 9, steals: 1, endsWon: 9, matchesWon: 4,
      },
    };
    ui.rinkSel = 3;
  } else if (name === 'end') {
    ui.screen = 'match';
    const m = new Match(5, 10, ui.progress); // Crown Sheet vs Aiko
    m.end = 8; m.scores = { red: 6, gold: 5 };
    m.endScores = [
      { red: 1, gold: 0 }, { red: 0, gold: 2 }, { red: 2, gold: 0 }, { red: 0, gold: 1 },
      { red: 1, gold: 0 }, { red: 0, gold: 2 }, { red: 2, gold: 0 },
    ];
    m.rails = [
      railCurve('red', [[15, -0.7], [22, -0.5], [29, -0.3], [35, -0.1], [38, 0.05]], 1),
      railCurve('gold', [[16, 1.0], [23, 0.85], [30, 0.7], [36, 0.55]], 2, true),
    ];
    m.stones = [
      stoneAt('red', 38.42, 0.1, 0.5),
      stoneAt('red', 38.95, 0.62, 1.3),
      stoneAt('gold', 39.25, -0.7, 2.1),
      stoneAt('gold', 37.6, 0.95, 0.9),
      stoneAt('red', 34.7, 0.4, 0.2),
    ];
    m.thrown = { red: 8, gold: 8 };
    m.phase = 'end-done';
    m.endResult = { team: 'red', points: 2, counting: [m.stones[0], m.stones[1]] };
    m.message = 'You score 2 in end 8 — the cracked rail carried both counters.';
    ui.progress = { unlockedRink: 5, rinkWins: [2, 1, 1, 1, 1, 0],
      stats: { ...freshStats(), railsCarved: 15, railRides: 12, railsCracked: 10,
        railsBroken: 8, rivalCrossings: 7, buttonStones: 6, drawsInHouse: 25,
        takeouts: 12, guardsStanding: 20, steals: 4, endsWon: 20, matchesWon: 5 } };
    ui.match = m;
  } else {
    ui.screen = 'cover';
  }
}
if (shot) setupShot(shot);

// ---- sound: tiny WebAudio blips, no assets ----
let audio = null;
function beep(freq, dur = 0.09, type = 'sine', gain = 0.05) {
  if (ui.muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination);
    o.start(); o.stop(audio.currentTime + dur);
  } catch { /* no audio */ }
}

// ---- actions ----
function applyCall(i) {
  ui.callIdx = i;
  const call = CALLS[i];
  ui.curl = call.curl;
  ui.aimY = call.targetY - call.curl * 0.32;
  // weight: plain-ice speed to the target, scaled by the call
  const dist = Math.hypot(call.targetX - SHEET.hackX, call.targetY);
  const speed = Math.sqrt(2 * 0.42 * dist) * call.weight;
  ui.power = Math.max(5, Math.min(100, ((speed - 3.4) / 3.6) * 100));
}
function startMatch(rinkIndex) {
  ui.rinkSel = rinkIndex;
  ui.match = new Match(rinkIndex, ui.endsSel, ui.progress);
  ui.screen = 'match';
  applyCall(0);
  beep(520, 0.12, 'triangle');
}
function throwNow() {
  const m = ui.match;
  if (!m || m.phase !== 'aim') return false;
  m.lastCall = `You: ${CALLS[ui.callIdx].name} — ${CALLS[ui.callIdx].blurb}`;
  m.throwStone('red', ui.aimAngle, ui.aimSpeed, ui.curl);
  beep(300, 0.15, 'triangle');
  return true;
}
function handleButton(id) {
  if (id === 'play') startMatch(ui.rinkSel);
  else if (id === 'campaign') ui.screen = 'campaign';
  else if (id === 'menu') { ui.screen = 'cover'; ui.demo = buildDemo(); }
  else if (id === 'mute') ui.muted = !ui.muted;
  else if (id.startsWith('ends-')) ui.endsSel = Number(id.slice(5));
  else if (id.startsWith('rink-')) {
    const i = Number(id.slice(5));
    if (i <= ui.progress.unlockedRink) { ui.endsSel = RINKS[i].ends; startMatch(i); }
  } else if (id.startsWith('call-')) applyCall(Number(id.slice(5)));
  else if (id === 'throw') throwNow();
  else if (id === 'next-end') { ui.match.nextEnd(); applyCall(0); }
  else if (id === 'rematch') startMatch(ui.rinkSel);
}

// ---- input ----
function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - r.left) * (W / r.width),
    y: (ev.clientY - r.top) * (H / r.height),
  };
}
let mouseDown = false;
canvas.addEventListener('pointermove', ev => {
  const p = canvasPos(ev);
  if (ui.screen === 'match' && ui.match && ui.match.phase === 'aim') {
    if (p.x > 24 && p.x < 940 && p.y > 96 && p.y < 500) {
      ui.aimY = Math.max(-2.2, Math.min(2.2, (298 - p.y) / 48));
    }
    const bar = ui.buttons.find(b => b.id === 'power-bar');
    if (mouseDown && bar && p.x >= bar.x - 6 && p.x <= bar.x + bar.w + 6 && Math.abs(p.y - (bar.y + 12)) < 26) {
      ui.power = Math.max(5, Math.min(100, ((p.x - bar.x) / bar.w) * 100));
    }
  }
});
canvas.addEventListener('pointerdown', ev => {
  mouseDown = true;
  const p = canvasPos(ev);
  const hit = [...ui.buttons].reverse().find(b =>
    p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit && hit.id !== 'power-bar') { handleButton(hit.id); return; }
  if (hit && hit.id === 'power-bar') {
    ui.power = Math.max(5, Math.min(100, ((p.x - hit.x) / hit.w) * 100));
    return;
  }
  // pressing on the sheet while sliding = sweep
  if (ui.screen === 'match') ui.sweeping = true;
});
window.addEventListener('pointerup', () => { mouseDown = false; ui.sweeping = false; });

const keys = new Set();
window.addEventListener('keydown', ev => {
  if (ev.repeat) { keys.add(ev.code); return; }
  keys.add(ev.code);
  if (ev.code === 'Space') {
    ev.preventDefault();
    if (ui.screen === 'match' && ui.match && ui.match.phase === 'aim') throwNow();
    ui.sweeping = true;
  }
  if (ev.code >= 'Digit1' && ev.code <= 'Digit5') applyCall(Number(ev.code.slice(5)) - 1);
  if (ev.code === 'KeyM') ui.muted = !ui.muted;
  if (ev.code === 'Escape') { ui.screen = 'cover'; ui.demo = buildDemo(); }
  if (ev.code === 'Enter' && ui.screen === 'cover') startMatch(ui.rinkSel);
});
window.addEventListener('keyup', ev => {
  keys.delete(ev.code);
  if (ev.code === 'Space') ui.sweeping = false;
});

// ---- loop ----
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!ui.frozen && ui.screen === 'match' && ui.match) {
    const m = ui.match;
    if (m.phase === 'aim') {
      if (keys.has('ArrowLeft') || keys.has('ArrowUp')) ui.aimY = Math.min(2.2, ui.aimY + dt * 1.6);
      if (keys.has('ArrowRight') || keys.has('ArrowDown')) ui.aimY = Math.max(-2.2, ui.aimY - dt * 1.6);
      if (keys.has('KeyW')) ui.power = Math.min(100, ui.power + dt * 45);
      if (keys.has('KeyS')) ui.power = Math.max(5, ui.power - dt * 45);
      if (keys.has('KeyA')) ui.curl = Math.max(-1, ui.curl - dt * 1.4);
      if (keys.has('KeyD')) ui.curl = Math.min(1, ui.curl + dt * 1.4);
    }
    const wantSweep = ui.sweeping || m.aiWantsSweep();
    if (wantSweep !== m.sweeping) m.setSweeping(wantSweep);
    const sub = 4;
    for (let i = 0; i < sub; i++) {
      const events = m.update(dt / sub);
      for (const e of events) {
        if (e.type === 'hit') beep(180 + e.force * 60, 0.08, 'square', 0.04);
        if (e.type === 'crack') beep(900, 0.06, 'sawtooth', 0.03);
        if (e.type === 'break') beep(140, 0.25, 'sawtooth', 0.06);
        if (e.type === 'cross') beep(420, 0.1, 'triangle', 0.05);
      }
    }
    ui.progress.stars = totalStars(ui.progress.stats);
  }

  if (ui.screen === 'cover') ui.buttons = drawCover(ctx, ui);
  else if (ui.screen === 'campaign') ui.buttons = drawCampaign(ctx, ui);
  else ui.buttons = drawMatch(ctx, ui);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Hooks for headless playtests (not used by the game itself).
window.__game = { ui, startMatch, throwNow, applyCall, handleButton, saveProgress };
