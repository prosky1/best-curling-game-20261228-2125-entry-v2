// render.js — all drawing: poster cover, match sheet + HUD, campaign ladder.
// Canvas is 1280x720. Every screen returns its buttons for main.js input.

import { SHEET, makeStone, stepWorld } from './physics.js';
import { TITLE, TAGLINE, COUNTS_LABEL, RINKS, SKIPS, CALLS, CHALLENGES, starsFor, totalStars } from './data.js';

export const W = 1280, H = 720;
const NAVY = '#0a1a33', NAVY2 = '#10294f', GOLD = '#f2a541', PINK = '#ff4d7e';
const RED = '#e63950', INK = '#f6f7eb', MUTED = '#a9bedd';

// Sheet mapping: piecewise in x so the house end gets more room than the
// long empty middle; y compressed. Stones and rings share the mapping.
let SHEET_RECT = { x: 24, y: 96, w: 916, h: 404 };
function setSheetRect(r) { SHEET_RECT = r; }
export function sheetX(mx) {
  const { x, w } = SHEET_RECT;
  if (mx <= 28) return x + (mx / 28) * w * 0.54;
  return x + w * 0.54 + ((mx - 28) / 16) * w * 0.46;
}
export function sheetY(my) {
  return SHEET_RECT.y + SHEET_RECT.h / 2 - my * 48;
}
const houseRx = () => sheetX(SHEET.teeX + SHEET.houseR) - sheetX(SHEET.teeX);
const houseRy = () => SHEET.houseR * 48;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, s, x, y, size, colour = INK, align = 'left', weight = 700) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}
function fitText(ctx, s, x, y, maxW, size, colour = INK, align = 'center', weight = 800) {
  let fs = size;
  ctx.font = `${weight} ${fs}px system-ui, sans-serif`;
  while (ctx.measureText(s).width > maxW && fs > 10) {
    fs -= 1;
    ctx.font = `${weight} ${fs}px system-ui, sans-serif`;
  }
  text(ctx, s, x, y, fs, colour, align, weight);
  return fs;
}

function labelPill(ctx, s, x, y) {
  ctx.font = '900 15px system-ui, sans-serif';
  const w = ctx.measureText(s).width + 18;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  rr(ctx, x - w / 2, y - 13, w, 26, 8); ctx.fill();
  ctx.strokeStyle = '#26313f'; ctx.lineWidth = 1.5;
  rr(ctx, x - w / 2, y - 13, w, 26, 8); ctx.stroke();
  text(ctx, s, x, y + 1, 15, '#26313f', 'center', 900);
}

export function drawCrowd(ctx, x, y, w, colours, seed = 7) {
  let n = seed;
  const rand = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  for (let cx = x + 8; cx < x + w - 4; cx += 17) {
    for (let row = 0; row < 2; row++) {
      ctx.fillStyle = colours[Math.floor(rand() * colours.length)];
      ctx.beginPath();
      ctx.arc(cx + rand() * 5, y + 8 + row * 13, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(cx - 5 + rand() * 4, y + 13 + row * 13, 11, 5);
    }
  }
}

function drawStone(ctx, px, py, r, team, spin = 0, big = false) {
  const body = team === 'red' ? RED : GOLD;
  ctx.save();
  ctx.shadowColor = 'rgba(10,30,60,0.45)';
  ctx.shadowBlur = big ? 18 : 6;
  ctx.shadowOffsetY = big ? 10 : 3;
  const g = ctx.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.15, px, py, r);
  g.addColorStop(0, '#fdfdfd'); g.addColorStop(0.55, '#c9d2dc'); g.addColorStop(1, '#7e8b99');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(20,40,70,0.55)'; ctx.lineWidth = Math.max(1.5, r * 0.07);
  ctx.beginPath(); ctx.arc(px, py, r - 1, 0, Math.PI * 2); ctx.stroke();
  // coloured handle cap + grip, rotated by spin
  ctx.save();
  ctx.translate(px, py); ctx.rotate(spin);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.22, r * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = body;
  rr(ctx, -r * 0.52, -r * 0.16, r * 1.04, r * 0.32, r * 0.16); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = Math.max(1, r * 0.05);
  rr(ctx, -r * 0.52, -r * 0.16, r * 1.04, r * 0.32, r * 0.16); ctx.stroke();
  ctx.restore();
}

function drawRail(ctx, rail, mapX = sheetX, mapY = sheetY, width = 10) {
  if (rail.points.length < 2) return;
  const colour = rail.owner === 'red' ? PINK : GOLD;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (rail.broken) {
    // shattered: short dashed shards, faded
    ctx.strokeStyle = colour; ctx.globalAlpha = 0.35; ctx.lineWidth = width * 0.7;
    ctx.setLineDash([7, 13]);
    ctx.beginPath();
    rail.points.forEach((p, i) => i ? ctx.lineTo(mapX(p.x), mapY(p.y)) : ctx.moveTo(mapX(p.x), mapY(p.y)));
    ctx.stroke();
    ctx.restore();
    return;
  }
  // groove shadow, coloured bed, bright centre line
  for (const [wdt, style, alpha] of [[width + 5, 'rgba(30,60,100,0.30)', 1], [width, colour, 0.88], [width * 0.36, '#ffffff', 0.75]]) {
    ctx.strokeStyle = style; ctx.globalAlpha = alpha; ctx.lineWidth = wdt;
    ctx.beginPath();
    rail.points.forEach((p, i) => i ? ctx.lineTo(mapX(p.x), mapY(p.y)) : ctx.moveTo(mapX(p.x), mapY(p.y)));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (rail.rides >= 1) {
    // cracked after the first ride: jagged dark fractures across the bed
    ctx.strokeStyle = '#26313f'; ctx.lineWidth = 3;
    const pts = rail.points;
    const cracks = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = mapX(pts[i].x), ay = mapY(pts[i].y);
      const bx = mapX(pts[i + 1].x), by = mapY(pts[i + 1].y);
      const segLen = Math.hypot(bx - ax, by - ay);
      for (let d = 34; d < segLen; d += 52) {
        cracks.push({ px: ax + (bx - ax) * d / segLen, py: ay + (by - ay) * d / segLen, dx: bx - ax, dy: by - ay });
      }
    }
    for (const { px, py, dx, dy } of cracks) {
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      ctx.beginPath();
      ctx.moveTo(px - nx * width * 0.75, py - ny * width * 0.75);
      ctx.lineTo(px + nx * width * 0.2 + 3, py + ny * width * 0.2);
      ctx.lineTo(px + nx * width * 0.8, py + ny * width * 0.8 - 2);
      ctx.stroke();
    }
    const mid = pts[Math.floor(pts.length / 2)];
    labelPill(ctx, 'CRACKED · 1 RIDE LEFT', mapX(mid.x), mapY(mid.y) - 28);
  }
  ctx.restore();
}

function drawSheet(ctx, rink, rect = SHEET_RECT) {
  const { x, y, w, h } = rect;
  ctx.fillStyle = rink.board;
  rr(ctx, x - 8, y - 8, w + 16, h + 16, 14); ctx.fill();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, rink.ice); g.addColorStop(0.5, '#f4fafd'); g.addColorStop(1, rink.iceEdge);
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, 8); ctx.fill();
  ctx.save();
  rr(ctx, x, y, w, h, 8); ctx.clip();
  // pebble speckle + skate scratches
  let n = 12345;
  const rand = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
  ctx.fillStyle = 'rgba(90,140,190,0.16)';
  for (let i = 0; i < 260; i++) ctx.fillRect(x + rand() * w, y + rand() * h, 2.4, 2.4);
  ctx.strokeStyle = 'rgba(110,160,210,0.20)'; ctx.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const sx = x + rand() * w * 0.8, sy = y + rand() * h;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 40 + rand() * 90, sy + (rand() - 0.5) * 16); ctx.stroke();
  }
  // centre line, hog line, tee line, back line
  const cy = y + h / 2;
  ctx.strokeStyle = 'rgba(70,110,160,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x + w, cy); ctx.stroke();
  for (const [mx, col, label] of [[SHEET.hogX, RED, 'HOG LINE'], [SHEET.teeX, 'rgba(70,110,160,0.6)', ''], [41.2, RED, 'BACK LINE']]) {
    ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sheetX(mx), y); ctx.lineTo(sheetX(mx), y + h); ctx.stroke();
    if (label) text(ctx, label, sheetX(mx), y + h - 38, 13, col, 'center', 800);
  }
  ctx.fillStyle = rink.board;
  ctx.fillRect(x, y, w, 24); ctx.fillRect(x, y + h - 24, w, 24);
  for (let i = 0; i < 3; i++) {
    text(ctx, `${rink.name.toUpperCase()} · ${rink.city.toUpperCase()}`, x + 150 + i * 310, y + 12, 14, '#ffffff', 'center', 900);
    text(ctx, 'RAILS THAT CRACK', x + 150 + i * 310, y + h - 12, 13, GOLD, 'center', 900);
  }
  text(ctx, 'FREE GUARD ZONE', (sheetX(SHEET.hogX) + sheetX(SHEET.teeX)) / 2, y + 40, 13, 'rgba(50,90,140,0.85)', 'center', 800);
  // hack
  ctx.fillStyle = '#26313f';
  ctx.fillRect(sheetX(SHEET.hackX) - 4, cy - 26, 8, 52);
  text(ctx, 'HACK', sheetX(SHEET.hackX), cy + 44, 12, 'rgba(50,90,140,0.9)', 'center', 800);
  // house rings (ellipse under the sheet mapping)
  const hx = sheetX(SHEET.teeX), hy = cy;
  for (const [frac, col] of [[1, '#2456a6'], [0.66, '#ffffff'], [0.33, RED], [0.09, '#ffffff']]) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(hx, hy, houseRx() * frac, houseRy() * frac, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(30,60,110,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(hx, hy, houseRx(), houseRy(), 0, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'BUTTON', hx, hy + houseRy() + 16, 13, 'rgba(50,90,140,0.95)', 'center', 800);
  ctx.restore();
}

function button(ctx, buttons, id, x, y, w, h, label, opts = {}) {
  const { fill = NAVY2, colour = INK, size = 19, sub = '' } = opts;
  ctx.fillStyle = fill;
  rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
  rr(ctx, x, y, w, h, 10); ctx.stroke();
  if (sub) {
    text(ctx, label, x + w / 2, y + h / 2 - 11, size, colour, 'center', 900);
    text(ctx, sub, x + w / 2, y + h / 2 + 14, 13, colour === INK ? MUTED : colour, 'center', 600);
  } else {
    fitText(ctx, label, x + w / 2, y + h / 2, w - 14, size, colour, 'center', 900);
  }
  buttons.push({ id, x, y, w, h });
}

function scoreChips(ctx, match, x, y) {
  const chip = (cx, label, val, col) => {
    ctx.fillStyle = NAVY2; rr(ctx, cx, y, 104, 52, 10); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; rr(ctx, cx, y, 104, 52, 10); ctx.stroke();
    text(ctx, label, cx + 52, y + 14, 13, col, 'center', 900);
    text(ctx, String(val), cx + 52, y + 37, 26, INK, 'center', 900);
  };
  chip(x, 'YOU · RED', match.scores.red, PINK);
  chip(x + 116, 'GOLD', match.scores.gold, GOLD);
}

// ---------------------------------------------------------------- cover
export function drawCover(ctx, ui) {
  const buttons = [];
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0d2148'); g.addColorStop(1, NAVY);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  drawCrowd(ctx, 0, 2, W, RINKS[ui.rinkSel].crowd, 31);

  text(ctx, TITLE, 36, 66, 56, INK, 'left', 900);
  text(ctx, TAGLINE, 38, 104, 22, GOLD, 'left', 700);
  // counted-content chip under the tagline
  ctx.fillStyle = 'rgba(255,77,126,0.16)'; rr(ctx, 36, 120, 470, 32, 8); ctx.fill();
  ctx.strokeStyle = PINK; ctx.lineWidth = 1.5; rr(ctx, 36, 120, 470, 32, 8); ctx.stroke();
  fitText(ctx, COUNTS_LABEL.toUpperCase(), 271, 137, 452, 19, INK, 'center', 900);

  // live-match HUD chips, top right: end, hammer, score, rival skip
  const demo = ui.demo;
  text(ctx, `END ${demo.end} OF ${demo.endsTotal} · HAMMER: YOU`, 1244, 54, 21, INK, 'right', 900);
  text(ctx, `vs ${demo.skip.name} — ${demo.skip.title} · ${demo.rink.name}`, 1244, 82, 17, MUTED, 'right', 700);
  scoreChips(ctx, demo, 1008, 98);

  // sheet scene with demo rails: pink fresh, gold cracked, one shattered
  setSheetRect({ x: 24, y: 168, w: 916, h: 332 });
  drawSheet(ctx, demo.rink);
  for (const rail of demo.rails) drawRail(ctx, rail);
  for (const s of demo.stones) if (!s.out) drawStone(ctx, sheetX(s.x), sheetY(s.y), 13, s.team, s.spin);
  // brush at the sliding stone
  const slide = demo.stones[demo.stones.length - 1];
  drawBrush(ctx, sheetX(slide.x) + 26, sheetY(slide.y) - 8);
  labelPill(ctx, 'SWEEPING — CARVING A RAIL!', sheetX(slide.x) + 40, sheetY(slide.y) - 46);

  // quantified-effect banner: every number is a physics constant
  ctx.fillStyle = RED; rr(ctx, 24, 514, 1232, 44, 10); ctx.fill();
  fitText(ctx,
    'ON RAIL: friction −38% · curl −55% · carry +61%   |   CROSS A RIVAL RAIL: speed −22%   |   2 RIDES, THEN IT SHATTERS',
    640, 536, 1200, 23, '#ffffff', 'center', 900);

  // giant foreground stone, bottom-left, clear of all text
  drawStone(ctx, 118, 648, 62, 'red', 0.4, true);
  text(ctx, 'Hold SPACE / mouse while your stone slides to sweep + carve.', 208, 596, 18, INK, 'left', 700);
  text(ctx, 'Aim with mouse or ←/→ · weight W/S · curl A/D · calls 1–5 · throw SPACE', 208, 624, 16, MUTED, 'left', 600);
  text(ctx, `${ui.progress.stars ?? totalStars(ui.progress.stats)} / 36 stars earned`, 208, 652, 16, GOLD, 'left', 800);

  button(ctx, buttons, 'play', 838, 584, 196, 58, '▶ PLAY MATCH', { fill: RED, size: 22 });
  button(ctx, buttons, 'campaign', 1048, 584, 208, 58, 'CAMPAIGN', { fill: NAVY2, size: 22 });
  // ends selector
  text(ctx, 'ENDS', 838, 664, 14, MUTED, 'left', 800);
  [2, 4, 10].forEach((n, i) => {
    button(ctx, buttons, `ends-${n}`, 892 + i * 74, 650, 64, 34, String(n),
      { fill: ui.endsSel === n ? GOLD : NAVY2, colour: ui.endsSel === n ? '#26313f' : INK, size: 17 });
  });
  button(ctx, buttons, 'mute', 1120, 650, 136, 34, ui.muted ? 'SOUND OFF' : 'SOUND ON', { size: 14 });
  return buttons;
}

function drawBrush(ctx, px, py) {
  ctx.save();
  ctx.translate(px, py); ctx.rotate(-0.6);
  ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(34, -30); ctx.stroke();
  ctx.fillStyle = GOLD;
  rr(ctx, -16, -4, 32, 12, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.5;
  rr(ctx, -16, -4, 32, 12, 4); ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- match
export function drawMatch(ctx, ui) {
  setSheetRect({ x: 24, y: 96, w: 916, h: 404 });
  const buttons = [];
  const m = ui.match;
  ctx.fillStyle = NAVY; ctx.fillRect(0, 0, W, H);
  drawCrowd(ctx, 0, 0, W, m.rink.crowd, 17);

  text(ctx, TITLE, 24, 52, 30, INK, 'left', 900);
  text(ctx, `${m.rink.name} · ${m.rink.city} — vs ${m.skip.name}, ${m.skip.title}`,
    24, 78, 15, MUTED, 'left', 700);
  text(ctx, `END ${m.end} OF ${m.endsTotal}`, 640, 50, 30, INK, 'center', 900);
  text(ctx, `HAMMER: ${m.hammer === 'red' ? 'YOU (RED)' : m.skip.name.toUpperCase() + ' (GOLD)'}`,
    640, 78, 15, m.hammer === 'red' ? PINK : GOLD, 'center', 800);
  scoreChips(ctx, m, 1012, 34);

  drawSheet(ctx, m.rink);
  for (const rail of m.rails) drawRail(ctx, rail);

  // aim prediction: simulate the ghost stone through the real physics
  if (m.phase === 'aim') drawAimGhost(ctx, ui);
  for (const s of m.stones) if (!s.out) drawStone(ctx, sheetX(s.x), sheetY(s.y), 13, s.team, s.spin);
  if (m.phase === 'sliding' && m.active) {
    if (ui.sweeping || m.sweeping) {
      drawBrush(ctx, sheetX(m.active.x) + 26, sheetY(m.active.y) - 8);
      labelPill(ctx, 'SWEEPING — CARVING!', sheetX(m.active.x) + 40, sheetY(m.active.y) - 44);
    }
    if (m.active.onRail) {
      labelPill(ctx, 'ON THE RAIL · friction −38%', sheetX(m.active.x), sheetY(m.active.y) + 36);
    }
  }

  drawSidePanel(ctx, ui);
  drawMatchControls(ctx, ui, buttons);

  if (m.phase === 'end-done' || m.phase === 'match-done') drawEndOverlay(ctx, ui, buttons);
  return buttons;
}

function drawAimGhost(ctx, ui) {
  const m = ui.match;
  const ghost = makeStone('red', SHEET.hackX, 0);
  ghost.vx = Math.cos(ui.aimAngle) * ui.aimSpeed;
  ghost.vy = Math.sin(ui.aimAngle) * ui.aimSpeed;
  ghost.curl = ui.curl;
  ghost.moving = true;
  const world = { stones: [ghost], rails: m.rails };
  ctx.fillStyle = 'rgba(230,57,80,0.85)';
  for (let i = 0; i < 420 && ghost.moving && !ghost.out; i++) {
    stepWorld(world, 0.05);
    if (i % 7 === 0) {
      ctx.beginPath();
      ctx.arc(sheetX(ghost.x), sheetY(ghost.y), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // resting marker
  ctx.strokeStyle = RED; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(sheetX(ghost.x), sheetY(ghost.y), 10, 0, Math.PI * 2); ctx.stroke();
  drawStone(ctx, sheetX(SHEET.hackX), sheetY(0), 13, 'red', 0);
}

function drawSidePanel(ctx, ui) {
  const m = ui.match;
  const x = 956, y = 96, w = 300, h = 404;
  ctx.fillStyle = NAVY2; rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5; rr(ctx, x, y, w, h, 12); ctx.stroke();

  text(ctx, 'SCOREBOARD', x + 16, y + 24, 17, INK, 'left', 900);
  text(ctx, `${m.endsTotal} ENDS`, x + w - 16, y + 24, 13, MUTED, 'right', 700);
  // per-end grid
  const gx = x + 52, gw = (w - 66) / 10;
  for (let e = 0; e < 10; e++) {
    const cx = gx + gw * e + gw / 2;
    const live = e === m.end - 1 && m.phase !== 'match-done';
    if (live) { ctx.fillStyle = 'rgba(242,165,65,0.25)'; rr(ctx, gx + gw * e, y + 36, gw, 58, 5); ctx.fill(); }
    text(ctx, String(e + 1), cx, y + 46, 12, MUTED, 'center', 700);
    const row = m.endScores[e];
    text(ctx, row ? String(row.red) : '·', cx, y + 66, 15, PINK, 'center', 800);
    text(ctx, row ? String(row.gold) : '·', cx, y + 86, 15, GOLD, 'center', 800);
  }
  text(ctx, 'RED', x + 16, y + 66, 13, PINK, 'left', 900);
  text(ctx, 'GOLD', x + 16, y + 86, 13, GOLD, 'left', 900);

  // stones left pips
  text(ctx, 'STONES LEFT', x + 16, y + 116, 13, MUTED, 'left', 800);
  for (const [team, col, yy] of [['red', PINK, y + 116], ['gold', GOLD, y + 138]]) {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i < m.stonesLeft(team) ? col : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(x + 128 + i * 20, yy, 7, 0, Math.PI * 2); ctx.fill();
    }
  }

  // house cam: true-proportion zoom of the house
  text(ctx, 'HOUSE CAM', x + 16, y + 166, 13, MUTED, 'left', 800);
  const cam = { x: x + 16, y: y + 178, w: w - 32, h: 128 };
  ctx.fillStyle = m.rink.ice; rr(ctx, cam.x, cam.y, cam.w, cam.h, 8); ctx.fill();
  ctx.save(); rr(ctx, cam.x, cam.y, cam.w, cam.h, 8); ctx.clip();
  const scale = cam.h / 4.6; // metres -> px, uniform here
  const toCamX = mx => cam.x + cam.w / 2 + (mx - SHEET.teeX) * scale;
  const toCamY = my => cam.y + cam.h / 2 - my * scale;
  for (const [frac, col] of [[1, '#2456a6'], [0.66, '#ffffff'], [0.33, RED], [0.09, '#ffffff']]) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(toCamX(SHEET.teeX), toCamY(0), SHEET.houseR * frac * scale, 0, Math.PI * 2); ctx.fill();
  }
  for (const rail of m.rails) if (!rail.broken) drawRail(ctx, rail, toCamX, toCamY, 6);
  for (const s of m.stones) {
    if (s.out || s.x < SHEET.teeX - 3.4) continue;
    drawStone(ctx, toCamX(s.x), toCamY(s.y), 9, s.team, s.spin);
  }
  ctx.restore();

  // shot rock + rail legend
  const counting = m.stones.filter(s => !s.out)
    .sort((a, b) => Math.hypot(a.x - SHEET.teeX, a.y) - Math.hypot(b.x - SHEET.teeX, b.y))[0];
  text(ctx, counting
    ? `SHOT ROCK: ${counting.team === 'red' ? 'YOU' : m.skip.name.toUpperCase()} · ${Math.hypot(counting.x - SHEET.teeX, counting.y).toFixed(2)}m`
    : 'SHOT ROCK: —', x + 16, y + 326, 15, INK, 'left', 900);
  const liveRails = m.rails.filter(r => !r.broken);
  const cracked = liveRails.filter(r => r.rides >= 1).length;
  text(ctx, `Rails live: ${liveRails.length} (${cracked} cracked) · shattered: ${m.rails.length - liveRails.length}`,
    x + 16, y + 350, 14, MUTED, 'left', 700);
  text(ctx, 'On rail: friction −38% · curl −55%', x + w / 2, y + 372, 14, GOLD, 'center', 800);
  text(ctx, 'Cross rival rail: speed −22% · 2 rides max', x + w / 2, y + 392, 14, GOLD, 'center', 800);
}

function drawMatchControls(ctx, ui, buttons) {
  const m = ui.match;
  // message banner
  ctx.fillStyle = 'rgba(255,255,255,0.07)'; rr(ctx, 24, 514, 916, 40, 9); ctx.fill();
  fitText(ctx, m.message, 36, 534, 892, 19, INK, 'left', 800);
  text(ctx, m.lastCall, 1256, 534, 15, MUTED, 'right', 700);

  // 5 shot calls
  CALLS.forEach((call, i) => {
    const x = 24 + i * 150;
    button(ctx, buttons, `call-${i}`, x, 566, 140, 54, `${i + 1} ${call.name}`, {
      fill: ui.callIdx === i ? RED : NAVY2, size: 18, sub: call.blurb,
    });
  });
  // weight + curl readouts
  const wx = 24 + 5 * 150 + 14;
  text(ctx, `WEIGHT ${Math.round(ui.power)}`, wx, 578, 15, INK, 'left', 900);
  ctx.fillStyle = 'rgba(255,255,255,0.15)'; rr(ctx, wx, 590, 150, 12, 6); ctx.fill();
  ctx.fillStyle = GOLD; rr(ctx, wx, 590, 150 * (ui.power / 100), 12, 6); ctx.fill();
  text(ctx, `CURL ${ui.curl > 0.05 ? '↷ in' : ui.curl < -0.05 ? '↶ out' : 'straight'} ${Math.abs(ui.curl).toFixed(2)}`,
    wx, 618, 15, INK, 'left', 800);
  buttons.push({ id: 'power-bar', x: wx, y: 584, w: 150, h: 24 });

  const canThrow = m.phase === 'aim';
  button(ctx, buttons, 'throw', 956, 566, 300, 54,
    canThrow ? 'THROW  (SPACE)' : m.phase === 'sliding' ? 'HOLD SPACE = SWEEP + CARVE' : '…',
    { fill: canThrow ? RED : NAVY2, size: 19 });
  text(ctx, 'Aim mouse/←→ · weight W/S or drag bar · curl A/D · calls 1–5 · sweep SPACE/mouse · M mute · Esc menu',
    24, 652, 15, MUTED, 'left', 600);
  button(ctx, buttons, 'menu', 956, 636, 140, 36, 'MENU', { size: 15 });
  button(ctx, buttons, 'campaign', 1116, 636, 140, 36, 'CAMPAIGN', { size: 15 });
  text(ctx, `${totalStars(ui.progress.stats)} / 36 ★`, 24, 690, 16, GOLD, 'left', 900);
  text(ctx, m.skip.line, 1256, 690, 15, MUTED, 'right', 600);
}

function drawEndOverlay(ctx, ui, buttons) {
  const m = ui.match;
  ctx.fillStyle = 'rgba(6,16,34,0.72)'; ctx.fillRect(0, 0, W, H);
  const x = 150, y = 150, w = 600, h = 400;
  ctx.fillStyle = NAVY2; rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5; rr(ctx, x, y, w, h, 16); ctx.stroke();
  const done = m.phase === 'match-done';
  text(ctx, done ? 'MATCH RESULT' : `END ${m.end} RESULT`, x + w / 2, y + 48, 34, INK, 'center', 900);
  text(ctx, `YOU ${m.scores.red} — ${m.scores.gold} ${m.skip.name.toUpperCase()}`,
    x + w / 2, y + 100, 40, GOLD, 'center', 900);
  fitText(ctx, m.message, x + w / 2, y + 148, w - 60, 19, INK, 'center', 700);
  // counting stones mini-list
  const r = m.endResult;
  if (r && r.team) {
    text(ctx, `${r.points} counting stone${r.points > 1 ? 's' : ''} · closest ${Math.hypot(r.counting[0].x - SHEET.teeX, r.counting[0].y).toFixed(2)}m from the button`,
      x + w / 2, y + 186, 16, MUTED, 'center', 700);
  }
  text(ctx, `${totalStars(ui.progress.stats)} / 36 stars · rink ${ui.progress.unlockedRink + 1} of 6 unlocked`,
    x + w / 2, y + 222, 16, GOLD, 'center', 800);
  if (done) {
    button(ctx, buttons, 'campaign', x + 60, y + 268, 220, 56, 'CAMPAIGN', { fill: RED, size: 20 });
    button(ctx, buttons, 'rematch', x + 320, y + 268, 220, 56, 'REMATCH', { size: 20 });
  } else {
    button(ctx, buttons, 'next-end', x + 180, y + 268, 240, 56, `END ${m.end + 1} ▶`, { fill: RED, size: 21 });
  }
}

// ---------------------------------------------------------------- campaign
export function drawCampaign(ctx, ui) {
  const buttons = [];
  ctx.fillStyle = NAVY; ctx.fillRect(0, 0, W, H);
  drawCrowd(ctx, 0, 0, W, RINKS[5].crowd, 43);
  text(ctx, 'CAMPAIGN LADDER', 36, 58, 40, INK, 'left', 900);
  text(ctx, '6 rinks · 3 named skips · win to unlock the next sheet', 38, 92, 17, MUTED, 'left', 700);
  text(ctx, `${totalStars(ui.progress.stats)} / 36 ★`, 1244, 58, 34, GOLD, 'right', 900);
  button(ctx, buttons, 'menu', 1096, 78, 148, 38, '← COVER', { size: 16 });

  // 6 rink cards, 3 x 2
  RINKS.forEach((rink, i) => {
    const x = 36 + (i % 3) * 272, y = 128 + Math.floor(i / 3) * 196, w = 256, h = 182;
    const unlocked = i <= ui.progress.unlockedRink;
    const selected = ui.rinkSel === i;
    ctx.fillStyle = NAVY2; rr(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = selected ? GOLD : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = selected ? 3.5 : 1.5; rr(ctx, x, y, w, h, 12); ctx.stroke();
    // mini venue strip: ice + house + crowd
    ctx.fillStyle = rink.ice; rr(ctx, x + 12, y + 12, w - 24, 62, 8); ctx.fill();
    drawCrowd(ctx, x + 12, y + 12, w - 24, rink.crowd, 11 + i * 7);
    for (const [frac, col] of [[1, '#2456a6'], [0.66, '#fff'], [0.33, RED]]) {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x + w - 52, y + 52, 26 * frac, 0, Math.PI * 2); ctx.fill();
    }
    drawStone(ctx, x + 52, y + 52, 15, i % 2 ? 'gold' : 'red', 0.5);
    text(ctx, `RINK ${i + 1} / 6`, x + 14, y + 92, 13, GOLD, 'left', 900);
    fitText(ctx, rink.name, x + 14, y + 114, w - 28, 21, INK, 'left', 900);
    const skip = SKIPS[rink.skip];
    text(ctx, `${rink.city} · ${rink.ends} ends`, x + 14, y + 136, 14, MUTED, 'left', 700);
    text(ctx, `vs ${skip.name}`, x + 14, y + 156, 14, skip.colour, 'left', 800);
    if (unlocked) {
      const wins = ui.progress.rinkWins[i] || 0;
      button(ctx, buttons, `rink-${i}`, x + w - 104, y + 138, 90, 34,
        wins ? `PLAY ✓${wins}` : 'PLAY', { fill: selected ? RED : NAVY, size: 15 });
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.10)'; rr(ctx, x + w - 104, y + 138, 90, 34, 8); ctx.fill();
      text(ctx, '🔒 LOCKED', x + w - 59, y + 155, 13, MUTED, 'center', 800);
    }
  });

  // right column: 12 challenges with stars
  const cx = 868, cy = 128, cw = 376;
  ctx.fillStyle = NAVY2; rr(ctx, cx, cy, cw, 378, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1.5; rr(ctx, cx, cy, cw, 378, 12); ctx.stroke();
  text(ctx, '12 CHALLENGES · 36 STARS', cx + 16, cy + 26, 17, INK, 'left', 900);
  CHALLENGES.forEach((c, i) => {
    const yy = cy + 56 + i * 27;
    const val = ui.progress.stats[c.stat] || 0;
    const stars = starsFor(c, val);
    text(ctx, c.name, cx + 16, yy, 15, INK, 'left', 700);
    text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), cx + 196, yy, 16, GOLD, 'left', 800);
    const next = c.tiers[stars];
    text(ctx, next ? `${val} / ${next}` : `${val} ✓`, cx + cw - 16, yy, 14, MUTED, 'right', 700);
  });

  // bottom: skip roster
  SKIPS.forEach((skip, i) => {
    const x = 36 + i * 412, y = 532, w = 396, h = 108;
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; rr(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = skip.colour; ctx.lineWidth = 2; rr(ctx, x, y, w, h, 12); ctx.stroke();
    drawStone(ctx, x + 42, y + 42, 24, 'gold', i * 0.7);
    text(ctx, `${skip.name} — ${skip.title}`, x + 80, y + 30, 19, INK, 'left', 900);
    text(ctx, `skill ${Math.round(skip.skill * 100)}% · style ${skip.style}`, x + 80, y + 54, 14, skip.colour, 'left', 800);
    fitText(ctx, skip.line, x + 16, y + 86, w - 32, 14, MUTED, 'left', 600);
  });
  text(ctx, 'Pick a rink to play it. Stars come from real rail rides, cracks, tolls and wins — see challenges.',
    36, 676, 15, MUTED, 'left', 600);
  return buttons;
}
