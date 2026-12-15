// world.js — the pass: nine connected regions laid out like a switchback
// trail, generated from the seed. Each region is one screen of ASCII
// terrain with a tactical character — a stream you wade, scree that
// wakes things, ice that slides you, a wind ridge that shoves you east,
// a chasm only rope crosses. The seed also picks ONE quest (recover the
// relic / break the curse / drive out the beast) and carves a TRUE clue
// about it into the sign at the trailhead.

import { makeRng } from './random.js';
import { makeEnemy } from './enemies.js';

export const MAP_W = 30;
export const MAP_H = 15;

// Region graph: coordinates on the pass map, edges are trails.
// Two routes east (high scree / low ice) so a blocked trail on the
// way back never ends the run — it reroutes it.
export const REGION_LAYOUT = [
  { id: 1, name: 'Trailhead Meadow', col: 0, row: 1, theme: 'stream' },
  { id: 2, name: 'Scree Steps', col: 1, row: 1, theme: 'scree' },
  { id: 3, name: 'High Goat Path', col: 2, row: 0, theme: 'scree' },
  { id: 4, name: 'Frozen Tarn', col: 2, row: 1, theme: 'ice' },
  { id: 5, name: 'Wind Ridge', col: 3, row: 1, theme: 'wind' },
  { id: 6, name: 'Chasm Bridge', col: 3, row: 0, theme: 'chasm' },
  { id: 7, name: 'Wolf Hollow', col: 4, row: 1, theme: 'stream' },
  { id: 8, name: 'Shrine of Bells', col: 5, row: 0, theme: 'ice' },
  { id: 9, name: 'The Beast Den', col: 5, row: 1, theme: 'scree' },
];
export const REGION_EDGES = [
  [1, 2], [2, 3], [2, 4], [3, 4], [4, 5], [5, 6], [5, 7], [6, 7], [7, 8], [7, 9], [8, 9],
];

export const TERRAIN = {
  '#': { name: 'rock', walkable: false },
  '.': { name: 'trail', walkable: true },
  ',': { name: 'snowfield', walkable: true },
  '~': { name: 'stream — wading ends your move; douses fire', walkable: true },
  ':': { name: 'scree — noisy: beasts turn toward you', walkable: true },
  '=': { name: 'ice — you slide until something stops you', walkable: true },
  '^': { name: 'wind gust — shoves you east at turn end', walkable: true },
  'O': { name: 'chasm — rope lays a plank across', walkable: false },
  '%': { name: 'snowdrift — blocks the trail (return trip)', walkable: false },
  '+': { name: 'rope plank over the chasm', walkable: true },
  '>': { name: 'trail onward', walkable: true },
  '<': { name: 'trail back', walkable: true },
};

const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    goal: 'take the relic from its shrine, then walk back out west',
    clue: (r) => `the Sun Relic glints in ${r.name} (region ${r.id}) — bring it back west`,
  },
  curse: {
    title: 'Break the Pass Curse',
    goal: 'burn the curse-stones with oil (or ring them down), then return west',
    clue: (r) => `curse-stones stand in ${r.name} (region ${r.id}) — oil or a bell breaks them`,
  },
  beast: {
    title: 'Drive Out the Pass Beast',
    goal: 'break the beast\'s nerve with fire, bell and meat — or kill it — then return west',
    clue: (r) => `the pass beast dens in ${r.name} (region ${r.id}) — fire, bell and meat break its nerve`,
  },
};

function blankGrid(fill) {
  return Array.from({ length: MAP_H }, () => Array(MAP_W).fill(fill));
}

function carveTrail(grid, rng) {
  // A guaranteed walkable spine west→east so no seed soft-locks.
  const spine = [];
  let y = Math.floor(MAP_H / 2);
  for (let x = 1; x < MAP_W - 1; x++) {
    grid[y][x] = '.';
    spine.push([x, y]);
    if (rng.chance(0.3)) y = Math.max(2, Math.min(MAP_H - 3, y + rng.pick([-1, 1])));
    grid[y][x] = '.';
    spine.push([x, y]);
  }
  return spine;
}

function scatterTheme(grid, theme, rng) {
  const put = (glyph, count) => {
    for (let i = 0; i < count; i++) {
      const x = rng.int(2, MAP_W - 3);
      const y = rng.int(1, MAP_H - 2);
      if (grid[y][x] === ',') grid[y][x] = glyph;
    }
  };
  if (theme === 'stream') {
    const x = rng.int(12, 18);
    for (let y = 1; y < MAP_H - 1; y++) if (grid[y][x] !== '.') grid[y][x] = '~';
    grid[Math.floor(MAP_H / 2)][x] = '~'; // you wade the spine crossing too
    put(':', 10);
  } else if (theme === 'scree') {
    put(':', 46); put('#', 8);
  } else if (theme === 'ice') {
    for (let y = 3; y < MAP_H - 3; y++)
      for (let x = 8; x < MAP_W - 8; x++)
        if (grid[y][x] === ',' && rng.chance(0.85)) grid[y][x] = '=';
    put(':', 8);
  } else if (theme === 'wind') {
    put('^', 40); put('#', 10);
  } else if (theme === 'chasm') {
    const x = rng.int(13, 16);
    for (let y = 1; y < MAP_H - 1; y++) grid[y][x] = 'O';
    grid[rng.int(3, MAP_H - 4)][x] = '+'; // one old plank, off the spine
    put(':', 12);
  }
}

function buildRegion(def, rng, questKind, questRegionId) {
  const grid = blankGrid(',');
  for (let x = 0; x < MAP_W; x++) { grid[0][x] = '#'; grid[MAP_H - 1][x] = '#'; }
  for (let y = 0; y < MAP_H; y++) { grid[y][0] = '#'; grid[y][MAP_W - 1] = '#'; }
  for (let i = 0; i < 26; i++) {
    const x = rng.int(2, MAP_W - 3);
    const y = rng.int(1, MAP_H - 2);
    grid[y][x] = '#';
  }
  const spine = carveTrail(grid, rng);
  scatterTheme(grid, def.theme, rng);
  // Theme may flood or split the spine, never seal it: rock on the spine
  // is cleared, a chasm crossing keeps one old plank (rope makes more).
  for (const [x, y] of spine) {
    if (grid[y][x] === '#') grid[y][x] = '.';
    if (grid[y][x] === 'O') grid[y][x] = '+';
  }
  // Exits: west trail back, east trail onward, plus north/south spurs
  // where the graph bends. Glyphs say which way the trail leads.
  const exits = [];
  const neighbours = REGION_EDGES
    .filter(([a, b]) => a === def.id || b === def.id)
    .map(([a, b]) => (a === def.id ? b : a));
  for (const nid of neighbours) {
    const n = REGION_LAYOUT[nid - 1];
    const dc = n.col - def.col;
    const dr = n.row - def.row;
    let x, y, glyph;
    if (dc > 0) { x = MAP_W - 2; y = Math.floor(MAP_H / 2); glyph = '>'; }
    else if (dc < 0) { x = 1; y = Math.floor(MAP_H / 2); glyph = '<'; }
    else if (dr < 0) { x = Math.floor(MAP_W / 2); y = 1; glyph = '^'; }
    else { x = Math.floor(MAP_W / 2); y = MAP_H - 2; glyph = 'v'; }
    // Wind glyph doubles as a north exit; mark exits by tile, not glyph.
    grid[y][x] = dc !== 0 ? glyph : '.';
    // Every exit joins the spine, so arriving never traps you in rock.
    const midY = Math.floor(MAP_H / 2);
    for (let cy = Math.min(y, midY); cy <= Math.max(y, midY); cy++) {
      if (grid[cy][x] === '#') grid[cy][x] = '.';
      if (grid[cy][x] === 'O') grid[cy][x] = '+';
    }
    exits.push({ x, y, to: nid, dir: dc > 0 ? 'east' : dc < 0 ? 'west' : dr < 0 ? 'north' : 'south' });
  }
  const region = {
    ...def, grid, exits, enemies: [], groundGear: [], fires: [],
    sign: null, shrine: null, visited: false, changed: false,
  };
  // Ordinary encounters, scaled by depth into the pass.
  const kindsByTheme = {
    stream: ['wolf', 'crow'], scree: ['ram', 'wolf'], ice: ['wisp', 'wolf'],
    wind: ['crow', 'ram'], chasm: ['crow', 'wisp'],
  };
  const count = def.id === 1 ? 1 : rng.int(1, 2) + (def.id >= 7 ? 1 : 0);
  for (let i = 0; i < count; i++) {
    const kind = rng.pick(kindsByTheme[def.theme]);
    const x = rng.int(16, MAP_W - 4);
    const y = rng.int(2, MAP_H - 3);
    if (grid[y][x] !== '#') region.enemies.push(makeEnemy(kind, x, y));
  }
  // Gear caches: the pass provides answers, but never all of them.
  const cache = { 2: 'rope', 3: 'crampons', 4: 'oil', 6: 'bell', 7: 'meat', 8: 'oil' }[def.id];
  if (cache) {
    const gx = rng.int(6, 12), gy = rng.int(2, MAP_H - 3);
    grid[gy][gx] = '.';
    region.groundGear.push({ kind: cache, count: cache === 'oil' ? 2 : 1, x: gx, y: gy });
  }
  if (def.id === questRegionId) {
    grid[3][MAP_W - 5] = '.';
    if (questKind === 'relic') region.shrine = { kind: 'relic', x: MAP_W - 5, y: 3, done: false };
    if (questKind === 'curse') region.shrine = { kind: 'curse-stones', x: MAP_W - 5, y: 3, done: false };
    if (questKind === 'beast') region.enemies.push(makeEnemy('beast', MAP_W - 6, Math.floor(MAP_H / 2)));
  }
  return region;
}

// generatePass(seed) → the whole run's world: regions, quest, true clue.
export function generatePass(seed) {
  const rng = makeRng(seed);
  const questKind = rng.pick(['relic', 'curse', 'beast']);
  const questRegionId = questKind === 'beast' ? 9 : rng.pick([8, 9]);
  const regions = REGION_LAYOUT.map((def) =>
    buildRegion(def, makeRng(`${seed}:region${def.id}`), questKind, questRegionId));
  const questRegion = regions[questRegionId - 1];
  const quest = {
    kind: questKind, regionId: questRegionId,
    title: QUESTS[questKind].title, goal: QUESTS[questKind].goal,
    clue: QUESTS[questKind].clue(questRegion), done: false,
  };
  // The true clue, carved where every run starts; a hermit repeats it
  // in region 5 so a player who rushed past still learns the way.
  regions[0].grid[Math.floor(MAP_H / 2)][1] = '<'; // the west gate home
  regions[0].sign = { x: 4, y: Math.floor(MAP_H / 2) - 1, text: `Trail sign: ${quest.clue}.` };
  regions[4].sign = { x: 5, y: 3, text: `Hermit: "True as snowmelt — ${quest.clue}."` };
  return { regions, quest };
}

export function regionById(pass, id) {
  return pass.regions[id - 1];
}

export function tileAt(region, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return '#';
  return region.grid[y][x];
}

export function isWalkable(region, x, y) {
  const t = TERRAIN[tileAt(region, x, y)];
  return Boolean(t && t.walkable);
}
