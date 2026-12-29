// game.js — match state, turn order, AI skips, campaign progress.
// Rendering and input live elsewhere; this file only decides what happens.

import {
  SHEET, ICE, makeStone, makeRail, carvePoint, stepWorld,
  speedForDistance, distToButton, scoreEnd,
} from './physics.js';
import { RINKS, SKIPS, CALLS, totalStars } from './data.js';

export const STONES_PER_END = 8;

export function freshStats() {
  return {
    railsCarved: 0, railRides: 0, railsCracked: 0, railsBroken: 0,
    rivalCrossings: 0, buttonStones: 0, drawsInHouse: 0, takeouts: 0,
    guardsStanding: 0, steals: 0, endsWon: 0, matchesWon: 0,
  };
}

export function loadProgress() {
  const blank = { unlockedRink: 0, stats: freshStats(), rinkWins: [0, 0, 0, 0, 0, 0] };
  try {
    const raw = localStorage.getItem('rails-that-crack-v1');
    if (!raw) return blank;
    const p = JSON.parse(raw);
    return {
      unlockedRink: Math.min(5, p.unlockedRink || 0),
      stats: { ...freshStats(), ...(p.stats || {}) },
      rinkWins: Array.isArray(p.rinkWins) ? p.rinkWins : blank.rinkWins,
    };
  } catch { return blank; }
}

export function saveProgress(progress) {
  try { localStorage.setItem('rails-that-crack-v1', JSON.stringify(progress)); } catch { /* private mode */ }
}

export class Match {
  constructor(rinkIndex, endsTotal, progress) {
    this.rinkIndex = rinkIndex;
    this.rink = RINKS[rinkIndex];
    this.skip = SKIPS[this.rink.skip];
    this.endsTotal = endsTotal;
    this.progress = progress;
    this.end = 1;
    this.hammer = 'red';               // player (red) starts with hammer
    this.scores = { red: 0, gold: 0 };
    this.endScores = [];               // [{red, gold}] per finished end
    this.phase = 'aim';                // aim | sliding | ai-wait | end-done | match-done
    this.message = '';
    this.lastCall = '';
    this.resetEnd();
  }

  resetEnd() {
    this.stones = [];
    this.rails = [];
    this.thrown = { red: 0, gold: 0 };
    this.active = null;                // stone currently sliding
    this.carvingRail = null;
    this.sweeping = false;
    this.turnTeam = this.hammer === 'red' ? 'gold' : 'red'; // hammer throws last
    this.phase = this.turnTeam === 'gold' ? 'ai-wait' : 'aim';
    this.aiTimer = this.turnTeam === 'gold' ? 0.9 : 0;
    this.message = this.turnTeam === 'red'
      ? `End ${this.end} — your stone. Aim, set weight, throw.`
      : `End ${this.end} — ${this.skip.name} opens.`;
  }

  get world() { return { stones: this.stones, rails: this.rails }; }
  get stars() { return totalStars(this.progress.stats); }
  stonesLeft(team) { return STONES_PER_END - this.thrown[team]; }
  get endOver() { return this.thrown.red >= STONES_PER_END && this.thrown.gold >= STONES_PER_END; }

  // Throw the current team's stone. angle: radians from +x axis (aim line),
  // speed: m/s, curl: -1..1. Returns the stone.
  throwStone(team, angle, speed, curl) {
    const s = makeStone(team, SHEET.hackX, 0);
    s.vx = Math.cos(angle) * speed;
    s.vy = Math.sin(angle) * speed;
    s.curl = curl;
    s.moving = true;
    this.stones.push(s);
    this.thrown[team]++;
    this.active = s;
    this.carvingRail = null;
    this.phase = 'sliding';
    return s;
  }

  // Sweeping while your stone slides carves a rail under its path.
  setSweeping(on) {
    this.sweeping = on;
    if (on && this.phase === 'sliding' && this.active && !this.carvingRail) {
      const s = this.active;
      this.carvingRail = makeRail(s.team, s.x, s.y);
      s.carvedRailId = this.carvingRail.id;
      this.rails.push(this.carvingRail);
      if (s.team === 'red') this.bump('railsCarved');
    }
  }

  bump(stat, by = 1) {
    this.progress.stats[stat] = (this.progress.stats[stat] || 0) + by;
  }

  // Advance physics; returns events (for sound + floating labels).
  update(dt) {
    if (this.phase === 'ai-wait') {
      this.aiTimer -= dt;
      if (this.aiTimer <= 0) this.aiThrow();
      return [];
    }
    if (this.phase !== 'sliding') return [];

    if (this.sweeping && this.active && this.carvingRail) {
      carvePoint(this.carvingRail, this.active.x, this.active.y);
    }
    const events = stepWorld(this.world, dt, this.sweeping ? this.active : null);
    for (const e of events) this.onEvent(e);

    const anyMoving = this.stones.some(s => s.moving && !s.out);
    if (!anyMoving) this.finishThrow();
    return events;
  }

  onEvent(e) {
    const mine = e.stone && e.stone.team === 'red';
    if (e.type === 'cross') {
      // A rival stone paying the toll on YOUR rail is the Toll Collector stat.
      if (e.rail.owner === 'red' && e.stone.team === 'gold') this.bump('rivalCrossings');
      this.message = e.stone.team === 'red'
        ? `Crossed ${this.skip.name}'s rail sideways — speed -22%!`
        : `${this.skip.name} crossed your rail — speed -22%!`;
    }
    if (e.type === 'ride' && mine) this.bump('railRides');
    if (e.type === 'crack') {
      if (mine) this.bump('railsCracked');
      this.message = 'Rail cracked — one ride left in it.';
    }
    if (e.type === 'break') {
      if (mine) this.bump('railsBroken');
      this.message = 'Rail shattered! That road is gone.';
    }
    if (e.type === 'hit' && e.force > 1.2) {
      this.message = e.stone.team === 'red' ? 'Contact! Stone on stone.' : `${this.skip.name} makes contact.`;
    }
  }

  finishThrow() {
    const s = this.active;
    this.active = null;
    this.sweeping = false;
    this.carvingRail = null;
    if (s && s.team === 'red' && !s.out) {
      if (distToButton(s) <= 0.30) this.bump('buttonStones');
      if (distToButton(s) <= SHEET.houseR) this.bump('drawsInHouse');
      if (s.x > SHEET.hogX && s.x < SHEET.teeX - SHEET.houseR && Math.abs(s.y) < 1.1) {
        this.bump('guardsStanding');
      }
    }
    // Take-outs: rival stones knocked out by this throw.
    if (s && s.team === 'red') {
      const gone = this.stones.filter(t => t.team === 'gold' && t.out && !t.countedOut);
      gone.forEach(t => { t.countedOut = true; });
      if (gone.length) this.bump('takeouts', gone.length);
    }
    saveProgress(this.progress);

    if (this.endOver) { this.finishEnd(); return; }
    this.turnTeam = this.turnTeam === 'red' ? 'gold' : 'red';
    if (this.turnTeam === 'gold') {
      this.phase = 'ai-wait';
      this.aiTimer = 0.85;
      this.message = `${this.skip.name} (${this.skip.title}) is reading the ice…`;
    } else {
      this.phase = 'aim';
      this.message = `Your stone ${this.thrown.red + 1} of ${STONES_PER_END}.`;
    }
  }

  finishEnd() {
    const result = scoreEnd(this.stones);
    const row = { red: 0, gold: 0 };
    if (result.team) {
      row[result.team] = result.points;
      this.scores[result.team] += result.points;
      if (result.team === 'red') {
        this.bump('endsWon');
        if (this.hammer !== 'red') this.bump('steals');
      }
      // Hammer passes to the team that did NOT score; blank end keeps it.
      this.hammer = result.team === 'red' ? 'gold' : 'red';
    }
    this.endScores.push(row);
    this.endResult = result;
    saveProgress(this.progress);

    if (this.end >= this.endsTotal) {
      this.phase = 'match-done';
      const won = this.scores.red > this.scores.gold;
      if (won) {
        this.bump('matchesWon');
        this.progress.rinkWins[this.rinkIndex]++;
        this.progress.unlockedRink = Math.max(
          this.progress.unlockedRink, Math.min(5, this.rinkIndex + 1));
        saveProgress(this.progress);
      }
      this.message = won
        ? `You take ${this.rink.name} ${this.scores.red}–${this.scores.gold}! Next rink unlocked.`
        : this.scores.red === this.scores.gold
          ? `Dead level ${this.scores.red}–${this.scores.gold} at ${this.rink.name}.`
          : `${this.skip.name} holds ${this.rink.name} ${this.scores.gold}–${this.scores.red}.`;
    } else {
      this.phase = 'end-done';
      this.message = result.team
        ? `${result.team === 'red' ? 'You score' : this.skip.name + ' scores'} ${result.points} in end ${this.end}.`
        : `Blank end ${this.end} — hammer stays.`;
    }
  }

  nextEnd() {
    this.end++;
    this.resetEnd();
  }

  // ---- AI skip -----------------------------------------------------------
  // Shot selection differs by style; execution error shrinks with skill.
  // The AI also sweeps (carves) on draws, so gold rails appear too.
  aiThrow() {
    const skip = this.skip;
    const mine = this.stones.filter(s => !s.out && s.team === 'gold');
    const theirs = this.stones.filter(s => !s.out && s.team === 'red');
    const counting = scoreEnd(this.stones);
    const bestRed = theirs.filter(s => distToButton(s) <= SHEET.houseR)
      .sort((a, b) => distToButton(a) - distToButton(b))[0];
    const lastStone = this.thrown.gold === STONES_PER_END - 1;

    let call = CALLS[0]; // draw
    if (skip.style === 'guard' && this.thrown.gold < 3 && !bestRed) call = CALLS[1];
    else if (skip.style === 'guard' && counting.team === 'gold' && this.thrown.gold < 5) call = CALLS[1];
    else if (bestRed && (skip.aggression > 0.6 || lastStone || distToButton(bestRed) < 0.8)) call = CALLS[3];
    else if (skip.style === 'draw' && bestRed && distToButton(bestRed) > 0.9) call = CALLS[2];
    else if (theirs.some(s => s.x > SHEET.hogX && s.x < SHEET.teeX - 1.9 && Math.abs(s.y) < 0.8)
             && skip.aggression > 0.7) call = CALLS[4];

    // Target: the call's spot, or the actual stone for hit/peel/freeze.
    let tx = call.targetX, ty = call.targetY;
    if ((call.id === 'hit' || call.id === 'freeze') && bestRed) { tx = bestRed.x; ty = bestRed.y; }
    if (call.id === 'peel') {
      const g = theirs.filter(s => s.x < SHEET.teeX - 1.9 && !s.out)
        .sort((a, b) => Math.abs(a.y) - Math.abs(b.y))[0];
      if (g) { tx = g.x; ty = g.y; }
    }
    if (call.id === 'draw' && mine.length) ty = (mine.length % 2 ? 0.55 : -0.55);

    const err = (1 - skip.skill) * 0.55;
    tx += (Math.random() * 2 - 1) * err;
    ty += (Math.random() * 2 - 1) * err * 0.8;

    const dist = Math.hypot(tx - SHEET.hackX, ty);
    let speed = speedForDistance(dist) * call.weight;
    // If a gold rail lies along the line, the AI trusts it and eases off:
    // friction there is 38% lower, so it needs roughly 12% less speed.
    const railAhead = this.rails.some(r => !r.broken && r.owner === 'gold'
      && r.points.some(p => Math.abs(p.y - ty * (p.x / SHEET.teeX)) < 0.5 && p.x > 15));
    if (railAhead && call.id === 'draw') speed *= 0.81;

    const curl = (ty >= 0 ? 1 : -1) * call.curl;
    // Aim off-line against the curl so the stone bends back to target.
    const aimY = ty - curl * 0.32;
    const angle = Math.atan2(aimY, tx - SHEET.hackX);
    this.lastCall = `${skip.name}: ${call.name}`;
    this.message = `${skip.name} calls ${call.name} — ${call.blurb}.`;
    const stone = this.throwStone('gold', angle, speed, curl);
    // AI sweeps draws to carve its own rail for later stones.
    this.aiSweepPlan = (call.id === 'draw' || call.id === 'freeze')
      ? { fromX: 14 + Math.random() * 6, toX: 30 + Math.random() * 5 }
      : null;
    return stone;
  }

  // Called each frame by main: should the AI be sweeping right now?
  aiWantsSweep() {
    if (!this.active || this.active.team !== 'gold' || !this.aiSweepPlan) return false;
    return this.active.x >= this.aiSweepPlan.fromX && this.active.x <= this.aiSweepPlan.toX;
  }
}

export { ICE, SHEET };
