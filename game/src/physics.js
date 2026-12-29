// physics.js — stone motion, carved rails, and the crack rule.
//
// The twist, in numbers (every figure on the cover comes from here):
//   on a rail        friction x0.62  -> friction -38%, carry about +61%
//   on a rail        curl x0.45      -> curl -55%, the rail holds the line
//   crossing a rival rail at an angle costs speed x0.78 -> speed -22%
//   a rail carries exactly 2 stones: it cracks after the 1st ride and
//   shatters after the 2nd. Carving a fresh road is a spending decision.

export const SHEET = {
  length: 44,          // metres, hack end to back boards
  halfWidth: 2.5,      // metres from centre line to side boards
  hackX: 3,
  hogX: 32.1,          // far hog line; stones stopping short are removed
  teeX: 38.5,          // house centre / button
  houseR: 1.83,
  stoneR: 0.19,
};

export const ICE = {
  friction: 0.42,          // m/s^2 deceleration on plain ice
  curlAccel: 0.035,         // m/s^2 sideways at full curl, scaled by speed
  railFrictionMult: 0.62,  // -38% friction on a rail
  railCurlMult: 0.45,      // -55% curl on a rail
  crossSpeedMult: 0.78,    // -22% speed crossing a rival rail
  crossAngleDeg: 55,       // crossing counts past this angle to the rail
  railReach: 0.30,         // metres from rail centre-line that still rides
  rideMinMetres: 1.2,      // travel on a rail that counts as one ride
  railLives: 2,            // rides before a rail shatters
  sweepFrictionMult: 0.90, // sweeping also polishes: -10% friction
  restitution: 0.92,
};

export const RAIL_LABEL =
  'ON RAIL friction -38% · curl -55% · cross a rival rail: speed -22% · cracks after 1 ride, breaks after 2';

let nextRailId = 1;

export function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, curl: 0,
    moving: false, out: false, thrownBy: team,
    railMetres: new Map(), crossedRails: new Set(), carvedRailId: 0,
    onRail: null, spin: 0,
  };
}

export function makeRail(owner, x, y) {
  return { id: nextRailId++, owner, points: [{ x, y }], rides: 0, broken: false, bornAt: 0 };
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// Nearest point on a rail polyline to (x,y): distance + tangent direction.
export function railProbe(rail, x, y) {
  let best = { dist: Infinity, tx: 1, ty: 0 };
  const p = rail.points;
  for (let i = 0; i < p.length - 1; i++) {
    const ax = p[i].x, ay = p[i].y;
    const dx = p[i + 1].x - ax, dy = p[i + 1].y - ay;
    const len2 = dx * dx + dy * dy || 1e-9;
    let t = ((x - ax) * dx + (y - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = ax + dx * t, py = ay + dy * t;
    const d = Math.hypot(x - px, y - py);
    if (d < best.dist) {
      const len = Math.sqrt(len2);
      best = { dist: d, tx: dx / len, ty: dy / len };
    }
  }
  if (p.length === 1) best.dist = Math.hypot(x - p[0].x, y - p[0].y);
  return best;
}

function angleBetweenDeg(ax, ay, bx, by) {
  const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
  if (!la || !lb) return 0;
  const c = Math.max(-1, Math.min(1, Math.abs((ax * bx + ay * by) / (la * lb))));
  return Math.acos(c) * 180 / Math.PI;
}

// Advance every moving stone by dt. `sweeping` applies to the thrown stone
// only (the brush is in front of it). Returns events for sound/HUD/challenges:
// {type:'cross'|'ride'|'crack'|'break'|'hit'|'stop', stone, rail?, ...}
export function stepWorld(world, dt, sweepingStone = null) {
  const events = [];
  const stones = world.stones;

  for (const s of stones) {
    if (!s.moving || s.out) continue;
    const sp = speedOf(s);
    if (sp < 0.03) { stopStone(world, s, events); continue; }

    // Which rail (if any) is under this stone?
    let rail = null, probe = null;
    for (const r of world.rails) {
      if (r.broken || r.id === s.carvedRailId) continue;
      const pr = railProbe(r, s.x, s.y);
      if (pr.dist <= ICE.railReach && (!probe || pr.dist < probe.dist)) { rail = r; probe = pr; }
    }
    const wasOn = s.onRail;
    s.onRail = rail ? rail.id : null;

    if (rail) {
      s.railMetres.set(rail.id, (s.railMetres.get(rail.id) || 0) + sp * dt);
      // Entering a rival rail across its grain: pay the crossing toll once.
      if (wasOn !== rail.id && rail.owner !== s.team && !s.crossedRails.has(rail.id)) {
        const ang = angleBetweenDeg(s.vx, s.vy, probe.tx, probe.ty);
        if (ang > ICE.crossAngleDeg) {
          s.vx *= ICE.crossSpeedMult;
          s.vy *= ICE.crossSpeedMult;
          s.crossedRails.add(rail.id);
          events.push({ type: 'cross', stone: s, rail, angle: Math.round(ang) });
        }
      }
    }

    // Friction along travel, curl across it.
    let fric = ICE.friction;
    let curlA = ICE.curlAccel * s.curl * Math.min(1, sp / 3);
    if (rail) { fric *= ICE.railFrictionMult; curlA *= ICE.railCurlMult; }
    if (sweepingStone === s) fric *= ICE.sweepFrictionMult;

    const ux = s.vx / sp, uy = s.vy / sp;
    const newSp = Math.max(0, sp - fric * dt);
    s.vx = ux * newSp + (-uy) * curlA * dt;
    s.vy = uy * newSp + (ux) * curlA * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.spin += s.curl * dt * 2;

    if (Math.abs(s.y) > SHEET.halfWidth + 0.1 || s.x > SHEET.length - 0.2 || s.x < 0.4) {
      s.out = true; s.moving = false;
      events.push({ type: 'out', stone: s });
      settleRides(world, s, events);
    } else if (newSp <= 0.001) {
      stopStone(world, s, events);
    }
  }

  // Stone-on-stone: equal mass, near-elastic, positional separation.
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), min = SHEET.stoneR * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d, overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel > 0) {
        const imp = rel * ICE.restitution;
        a.vx -= imp * nx; a.vy -= imp * ny;
        b.vx += imp * nx; b.vy += imp * ny;
        if (speedOf(a) > 0.03) a.moving = true;
        if (speedOf(b) > 0.03) b.moving = true;
        events.push({ type: 'hit', stone: a, other: b, force: rel });
      }
    }
  }
  return events;
}

function stopStone(world, s, events) {
  s.moving = false; s.vx = 0; s.vy = 0; s.onRail = null;
  if (s.x < SHEET.hogX && s.thrownBy === s.team && s.x > SHEET.hackX + 1) {
    s.out = true; // hogged: never crossed the far hog line
    events.push({ type: 'hog', stone: s });
  }
  settleRides(world, s, events);
  events.push({ type: 'stop', stone: s });
}

// A stone that travelled far enough on a rail has spent one of its 2 lives.
function settleRides(world, s, events) {
  for (const [railId, metres] of s.railMetres) {
    if (metres < ICE.rideMinMetres) continue;
    const rail = world.rails.find(r => r.id === railId);
    if (!rail || rail.broken) continue;
    rail.rides += 1;
    events.push({ type: 'ride', stone: s, rail, metres });
    if (rail.rides >= ICE.railLives) {
      rail.broken = true;
      events.push({ type: 'break', stone: s, rail });
    } else {
      events.push({ type: 'crack', stone: s, rail });
    }
  }
  s.railMetres.clear();
}

// Append a carve point while sweeping; keeps the polyline light.
export function carvePoint(rail, x, y) {
  const last = rail.points[rail.points.length - 1];
  if (!last || Math.hypot(x - last.x, y - last.y) >= 0.35) {
    rail.points.push({ x, y });
    return true;
  }
  return false;
}

// Speed needed to slide `dist` metres on plain ice and stop.
export function speedForDistance(dist) {
  return Math.sqrt(2 * ICE.friction * Math.max(0, dist));
}

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y);
}

// End scoring: closest stone's team scores one per stone beating the
// opponent's best. Returns {team: 'red'|'gold'|null, points, counting: []}.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter(s => !s.out && distToButton(s) <= SHEET.houseR + SHEET.stoneR)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!inHouse.length) return { team: null, points: 0, counting: [] };
  const team = inHouse[0].team;
  const counting = [];
  for (const s of inHouse) {
    if (s.team !== team) break;
    counting.push(s);
  }
  return { team, points: counting.length, counting };
}
