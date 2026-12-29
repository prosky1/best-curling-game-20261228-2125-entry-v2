// data.js — the counted content: 6 rinks, 3 named skips, 12 challenges
// (3 stars each = 36), 5 shot calls. Every number on the cover is real.

export const TITLE = 'RAILS THAT CRACK';
export const TAGLINE = 'carve a rail, ride it twice — then it shatters';
export const COUNTS_LABEL = '6 rinks · 12 challenges · 36 stars · 3 named skips';

// Six venues. Palette + crowd + boards change the sheet's character;
// later rinks pair with stronger skips.
export const RINKS = [
  { name: 'Harbourlight Dome', city: 'Bergen', ice: '#dceef7', iceEdge: '#b8d4e8',
    board: '#123a5c', crowd: ['#e4572e', '#f2a541', '#2e86ab', '#f6f7eb'], skip: 0, ends: 4 },
  { name: 'Fjordglass Arena', city: 'Tromsø', ice: '#d8f0ee', iceEdge: '#a9d8d2',
    board: '#0d4f4a', crowd: ['#17bebb', '#ffc914', '#e4572e', '#f6f7eb'], skip: 0, ends: 4 },
  { name: 'Emberline Rink', city: 'Reykjavík', ice: '#f3e9dc', iceEdge: '#e0cdb2',
    board: '#5c2e12', crowd: ['#d64541', '#f2a541', '#7d3c98', '#fdfefe'], skip: 1, ends: 6 },
  { name: 'Aurora Vault', city: 'Kiruna', ice: '#e2e6f7', iceEdge: '#bcc6ea',
    board: '#232a5e', crowd: ['#43aa8b', '#90be6d', '#f9c74f', '#577590'], skip: 1, ends: 6 },
  { name: 'Granite Hollow', city: 'Aberdeen', ice: '#e6e8e6', iceEdge: '#c4c9c4',
    board: '#37474f', crowd: ['#90a4ae', '#ff7043', '#ffee58', '#4db6ac'], skip: 2, ends: 8 },
  { name: 'The Crown Sheet', city: 'Winnipeg', ice: '#fdf3d8', iceEdge: '#ecd9a0',
    board: '#6d4c00', crowd: ['#c62828', '#f9a825', '#1565c0', '#ffffff'], skip: 2, ends: 10 },
];

// Three AI skips with genuinely different shot selection (see game.js):
// Mara builds guard walls, Theo hunts take-outs, Aiko draws to the button.
export const SKIPS = [
  { name: 'Mara Voss', title: 'The Mason', style: 'guard',
    line: '“Build the wall first. Your rail ends at my guard.”',
    skill: 0.62, aggression: 0.25, colour: '#f2a541' },
  { name: 'Theo Lindqvist', title: 'The Hammer', style: 'hit',
    line: '“Nice rail. Shame if a stone came through it sideways.”',
    skill: 0.78, aggression: 0.85, colour: '#e4572e' },
  { name: 'Aiko Tanaka', title: 'The Surgeon', style: 'draw',
    line: '“Two rides is plenty — if you spend them on the button.”',
    skill: 0.9, aggression: 0.45, colour: '#17bebb' },
];

// Five shot calls (keys 1-5). Each presets aim line, weight and curl;
// the player can still nudge everything before throwing.
export const CALLS = [
  { id: 'draw',   name: 'DRAW',   blurb: 'to the button',   targetX: 38.5, targetY: 0,    weight: 1.0,  curl: 0.55 },
  { id: 'guard',  name: 'GUARD',  blurb: 'wall the house',  targetX: 34.6, targetY: 0.35, weight: 0.9,  curl: 0.3 },
  { id: 'freeze', name: 'FREEZE', blurb: 'lean on theirs',  targetX: 37.6, targetY: 0.5,  weight: 0.98, curl: 0.65 },
  { id: 'hit',    name: 'HIT',    blurb: 'take-out weight', targetX: 38.5, targetY: 0,    weight: 1.22, curl: 0.2 },
  { id: 'peel',   name: 'PEEL',   blurb: 'clear the guards', targetX: 34.6, targetY: 0.35, weight: 1.28, curl: 0.15 },
];

// 12 challenges x 3 star tiers = 36 stars. `stat` keys are counted in
// game.js as real events happen; tiers are the thresholds for 1/2/3 stars.
export const CHALLENGES = [
  { id: 'carver',    name: 'Road Builder',   stat: 'railsCarved',   tiers: [1, 6, 15],  hint: 'Carve rails by sweeping' },
  { id: 'rider',     name: 'Rail Rider',     stat: 'railRides',     tiers: [1, 5, 12],  hint: 'Ride a rail 1.2m or more' },
  { id: 'cracker',   name: 'First Crack',    stat: 'railsCracked',  tiers: [1, 4, 10],  hint: 'Crack a rail with its 1st ride' },
  { id: 'breaker',   name: 'Shatterpoint',   stat: 'railsBroken',   tiers: [1, 3, 8],   hint: 'Break a rail with its 2nd ride' },
  { id: 'toll',      name: 'Toll Collector', stat: 'rivalCrossings', tiers: [1, 3, 7],  hint: 'Make a rival stone cross your rail' },
  { id: 'button',    name: 'Button Press',   stat: 'buttonStones',  tiers: [1, 3, 6],   hint: 'Finish within 0.30m of the button' },
  { id: 'house',     name: 'House Party',    stat: 'drawsInHouse',  tiers: [3, 10, 25], hint: 'Land stones in the house' },
  { id: 'takeout',   name: 'Wrecking Crew',  stat: 'takeouts',      tiers: [1, 5, 12],  hint: 'Knock a rival stone out of play' },
  { id: 'guardian',  name: 'Wall Keeper',    stat: 'guardsStanding', tiers: [2, 8, 20], hint: 'End a throw with a guard standing' },
  { id: 'steal',     name: 'Thief',          stat: 'steals',        tiers: [1, 2, 4],   hint: 'Score an end without the hammer' },
  { id: 'ends',      name: 'Endurance',      stat: 'endsWon',       tiers: [2, 8, 20],  hint: 'Win ends' },
  { id: 'champion',  name: 'Rink Champion',  stat: 'matchesWon',    tiers: [1, 3, 6],   hint: 'Win matches across the 6 rinks' },
];

export function starsFor(challenge, value) {
  let s = 0;
  for (const t of challenge.tiers) if (value >= t) s++;
  return s;
}

export function totalStars(stats) {
  return CHALLENGES.reduce((sum, c) => sum + starsFor(c, stats[c.stat] || 0), 0);
}
