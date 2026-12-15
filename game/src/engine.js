// engine.js — one keyboard turn at a time. You move (or spend a gear
// verb), then every beast executes the intent it telegraphed, then new
// intents are announced. Terrain is a combatant: ice slides you into
// or out of a lunge line, scree wakes the hollow, wind shoves you east,
// a stream ends your move in the open. When the quest is done the pass
// changes for the walk home — snowfall drifts a trail shut, ice spreads,
// and something starts tracking you region to region. Death ends the run.

import { generatePass, regionById, tileAt, isWalkable, MAP_W, MAP_H } from './world.js';
import { GEAR, PACK_SLOTS, makeGear, packHas } from './gear.js';
import { planIntent, makeEnemy, ENEMY_TYPES } from './enemies.js';

export function createGame(seed) {
  const pass = generatePass(seed);
  const game = {
    seed, pass, regionId: 1, turn: 0, phase: 'outbound', // outbound | return | won | dead
    player: { x: 3, y: Math.floor(MAP_H / 2), hp: 12, maxHp: 12, facing: [1, 0], braced: false, slowed: 0 },
    pack: [makeGear('shield'), makeGear('meat')],
    log: [], pendingSwap: null, beastNerve: 3, trackerSpawned: false,
  };
  log(game, `Seed ${seed}. Quest: ${pass.quest.title}. Read the trail sign.`);
  refreshIntents(game);
  return game;
}

export function currentRegion(game) {
  return regionById(game.pass, game.regionId);
}

export function log(game, text) {
  game.log.push(text);
  if (game.log.length > 40) game.log.shift();
}

export function refreshIntents(game) {
  const region = currentRegion(game);
  for (const enemy of region.enemies) enemy.intent = planIntent(game, region, enemy);
}

function enemyAt(region, x, y) {
  return region.enemies.find((e) => e.x === x && e.y === y && e.hp > 0);
}

function hurtPlayer(game, amount, source) {
  const p = game.player;
  if (p.braced) {
    p.braced = false;
    log(game, `Your shield takes the ${source} — no damage, attacker knocked back.`);
    return 'blocked';
  }
  p.hp -= amount;
  log(game, `The ${source} hits you for ${amount}. HP ${Math.max(0, p.hp)}/${p.maxHp}.`);
  if (p.hp <= 0) {
    game.phase = 'dead';
    log(game, 'You fall in the snow. The mountain keeps the pass. Death ends the run — press N for a new seed.');
  }
  return 'hit';
}

function hurtEnemy(game, region, enemy, amount, how) {
  enemy.hp -= amount;
  if (enemy.kind === 'beast' && (how === 'fire' || how === 'bell' || how === 'meat')) {
    game.beastNerve -= 1;
    log(game, `The beast's nerve breaks (${game.beastNerve} left).`);
    if (game.beastNerve <= 0 && !game.pass.quest.done) completeQuest(game, 'The beast flees over the ridge, driven out.');
  }
  if (enemy.hp <= 0) {
    log(game, `The ${ENEMY_TYPES[enemy.kind].name} goes down.`);
    if (enemy.stolen) {
      region.groundGear.push({ kind: enemy.stolen, count: 1, x: enemy.x, y: enemy.y });
      log(game, `It drops your ${enemy.stolen}.`);
    }
    if (enemy.kind === 'beast' && game.pass.quest.kind === 'beast' && !game.pass.quest.done) {
      completeQuest(game, 'The beast is dead. The pass is quiet.');
    }
    region.enemies = region.enemies.filter((e) => e !== enemy);
  }
}

// completeQuest flips the run around: the pass you crossed is not the
// pass you recross. Snowfall, spreading ice, a tracker on your trail.
export function completeQuest(game, how) {
  game.pass.quest.done = true;
  game.phase = 'return';
  log(game, `${how} Quest done — now walk back west out of region 1.`);
  applyReturnStorm(game);
}

export function applyReturnStorm(game) {
  for (const region of game.pass.regions) {
    region.changed = true;
    for (let y = 1; y < MAP_H - 1; y++) {
      for (let x = 1; x < MAP_W - 1; x++) {
        const t = region.grid[y][x];
        if (t === ',' && (x * 7 + y * 13 + region.id) % 5 === 0) region.grid[y][x] = '=';
        if (t === '.' && (x * 3 + y * 11 + region.id) % 17 === 0) region.grid[y][x] = '%';
      }
    }
  }
  // The high shortcut (region 6 ↔ 7) drifts shut; the low road stays.
  const six = regionById(game.pass, 6);
  const exit = six.exits.find((e) => e.to === 7);
  if (exit) { six.grid[exit.y][exit.x] = '%'; exit.blocked = true; }
  log(game, 'Snowfall: drifts block trails, ice spreads, and something picks up your tracks.');
}

// ---- player actions -------------------------------------------------

export function playerMove(game, dx, dy) {
  if (game.phase === 'dead' || game.phase === 'won' || game.pendingSwap) return;
  const region = currentRegion(game);
  const p = game.player;
  p.facing = [dx, dy];
  if (p.slowed > 0) {
    p.slowed -= 1;
    log(game, 'The curse drags at your boots — your step is lost.');
    return endTurn(game);
  }
  const nx = p.x + dx;
  const ny = p.y + dy;
  const target = enemyAt(region, nx, ny);
  if (target) {
    log(game, `You strike the ${target.kind} for 2.`);
    hurtEnemy(game, region, target, 2, 'strike');
    return endTurn(game);
  }
  if (!isWalkable(region, nx, ny)) {
    log(game, tileAt(region, nx, ny) === 'O'
      ? 'A chasm. Throw rope (pack key) to lay a plank.'
      : tileAt(region, nx, ny) === '%'
        ? 'A snowdrift blocks the trail. Find another route.'
        : 'Rock. No way through.');
    return; // bumping rock costs no turn
  }
  p.x = nx; p.y = ny;
  slideOnIce(game, region, dx, dy);
  stepOnTile(game, region);
  endTurn(game);
}

function slideOnIce(game, region, dx, dy) {
  const p = game.player;
  if (packHas(game, 'crampons')) return;
  let slid = 0;
  while (tileAt(region, p.x, p.y) === '=' &&
         isWalkable(region, p.x + dx, p.y + dy) &&
         !enemyAt(region, p.x + dx, p.y + dy)) {
    p.x += dx; p.y += dy; slid++;
  }
  if (slid > 0) log(game, `Ice! You slide ${slid} extra tile${slid > 1 ? 's' : ''}. Crampons would bite.`);
}

function stepOnTile(game, region) {
  const p = game.player;
  const tile = tileAt(region, p.x, p.y);
  if (tile === '~') log(game, 'You wade the stream, exposed in the open.');
  if (tile === ':' && !packHas(game, 'crampons')) {
    log(game, 'Scree rattles underfoot — every beast here turns toward you.');
  }
  if (region.sign && region.sign.x === p.x && region.sign.y === p.y) log(game, region.sign.text);
  const shrine = region.shrine;
  if (shrine && !shrine.done && Math.abs(shrine.x - p.x) + Math.abs(shrine.y - p.y) <= 1) {
    if (shrine.kind === 'relic') {
      shrine.done = true;
      completeQuest(game, 'You lift the Sun Relic from its shrine.');
    } else {
      log(game, 'Curse-stones hum. Burn oil on them or ring the bell beside them.');
    }
  }
  const found = region.groundGear.find((g) => g.x === p.x && g.y === p.y);
  if (found) offerGear(game, region, found);
  const exit = region.exits.find((e) => e.x === p.x && e.y === p.y && !e.blocked);
  if (exit) travelToRegion(game, exit);
}

function offerGear(game, region, found) {
  const existing = game.pack.find((i) => i.kind === found.kind && !GEAR[found.kind].reusable);
  if (existing) {
    existing.count += found.count;
    region.groundGear = region.groundGear.filter((g) => g !== found);
    log(game, `Picked up ${GEAR[found.kind].name} (now x${existing.count}).`);
  } else if (game.pack.length < PACK_SLOTS) {
    game.pack.push(makeGear(found.kind, found.count));
    region.groundGear = region.groundGear.filter((g) => g !== found);
    log(game, `Packed the ${GEAR[found.kind].name}. Verb: ${GEAR[found.kind].verb}.`);
  } else {
    // Pack full: the carry decision IS the decision. Keys 1-4 swap, Esc leaves it.
    game.pendingSwap = { region, found };
    log(game, `Pack full (4/4). Swap something for the ${GEAR[found.kind].name}, or leave it.`);
  }
}

export function resolveSwap(game, slotIndex) {
  const pending = game.pendingSwap;
  if (!pending) return;
  if (slotIndex >= 0 && slotIndex < game.pack.length) {
    const dropped = game.pack[slotIndex];
    pending.region.groundGear.push({ kind: dropped.kind, count: dropped.count, x: game.player.x, y: game.player.y });
    game.pack[slotIndex] = makeGear(pending.found.kind, pending.found.count);
    pending.region.groundGear = pending.region.groundGear.filter((g) => g !== pending.found);
    log(game, `Left the ${GEAR[dropped.kind].name}, packed the ${GEAR[pending.found.kind].name}.`);
  } else {
    log(game, `Left the ${GEAR[pending.found.kind].name} in the snow.`);
  }
  game.pendingSwap = null;
  endTurn(game);
}

function travelToRegion(game, exit) {
  const from = currentRegion(game);
  game.regionId = exit.to;
  const region = currentRegion(game);
  region.visited = true;
  const back = region.exits.find((e) => e.to === from.id);
  if (back) { game.player.x = back.x; game.player.y = back.y; }
  log(game, `Region ${region.id}/9 — ${region.name}${region.changed ? ' (changed by snowfall)' : ''}.`);
  if (game.phase === 'return' && game.regionId !== 1 && !region.enemies.some((e) => e.kind === 'wolf' && e.tracker)) {
    const tracker = makeEnemy('wolf', Math.max(2, game.player.x - 4), game.player.y);
    tracker.tracker = true;
    region.enemies.push(tracker);
    log(game, 'Fresh tracks behind you — the tracker wolf is in this region too.');
  }
  refreshIntents(game);
}

export function playerWait(game) {
  if (game.phase === 'dead' || game.phase === 'won' || game.pendingSwap) return;
  log(game, 'You wait, watching what they telegraphed.');
  endTurn(game);
}

// useGear: the tactical verbs. Each answers some telegraphs and is
// wrong for others — oil stops a wolf but not a crow, the bell stops
// the crow but calls the wolf, meat ends a fight you might need later.
export function useGear(game, slotIndex) {
  if (game.phase === 'dead' || game.phase === 'won') return;
  if (game.pendingSwap) return resolveSwap(game, slotIndex);
  const item = game.pack[slotIndex];
  if (!item) return;
  const region = currentRegion(game);
  const p = game.player;
  const def = GEAR[item.kind];
  if (item.cooldown > 0) { log(game, `The ${def.name} is not ready (${item.cooldown} turns).`); return; }
  const nearest = region.enemies
    .filter((e) => e.hp > 0)
    .sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))[0];
  const dist = nearest ? Math.abs(nearest.x - p.x) + Math.abs(nearest.y - p.y) : 99;

  switch (item.kind) {
    case 'shield':
      p.braced = true;
      log(game, 'You brace behind the pine shield. Next hit: negated, attacker knocked back.');
      break;
    case 'rope': {
      const [fx, fy] = p.facing;
      let planked = false;
      for (let d = 1; d <= 3; d++) {
        if (tileAt(region, p.x + fx * d, p.y + fy * d) === 'O') {
          region.grid[p.y + fy * d][p.x + fx * d] = '+';
          log(game, 'Rope and planks: a crossing over the chasm.');
          planked = true;
          break;
        }
      }
      if (!planked && nearest && dist <= 3) {
        nearest.bound = 2;
        log(game, `Rope flies — the ${nearest.kind} is bound for 2 turns.`);
      } else if (!planked) log(game, 'No chasm or beast within rope range.');
      item.cooldown = 2;
      break;
    }
    case 'oil': {
      const [fx, fy] = p.facing;
      const tx = p.x + fx, ty = p.y + fy;
      const shrine = region.shrine;
      if (shrine && shrine.kind === 'curse-stones' && !shrine.done &&
          Math.abs(shrine.x - p.x) + Math.abs(shrine.y - p.y) <= 2) {
        shrine.done = true;
        item.count -= 1;
        completeQuest(game, 'Oil catches, curse-stones crack and go dark.');
      } else {
        region.fires.push({ x: tx, y: ty, turns: 3 });
        if (tileAt(region, tx, ty) === '=') region.grid[ty][tx] = '~';
        const victim = enemyAt(region, tx, ty);
        if (victim) { victim.burning = 2; hurtEnemy(game, region, victim, 3, 'fire'); }
        log(game, 'Oil burns on the trail for 3 turns. Wolves will not cross it.');
        item.count -= 1;
      }
      if (item.count <= 0) game.pack = game.pack.filter((i) => i !== item);
      break;
    }
    case 'bell': {
      let stunned = 0;
      for (const e of region.enemies) {
        if (e.kind === 'crow' || e.kind === 'wisp') { e.stunned = 2; stunned++; }
        if (e.kind === 'beast') hurtEnemy(game, region, e, 0, 'bell');
      }
      const shrine = region.shrine;
      if (shrine && shrine.kind === 'curse-stones' && !shrine.done &&
          Math.abs(shrine.x - p.x) + Math.abs(shrine.y - p.y) <= 2) {
        shrine.done = true;
        completeQuest(game, 'The bell tolls the curse-stones apart.');
      }
      log(game, `Bell tolls: ${stunned} crow/wisp stunned — but wolves heard it too.`);
      item.cooldown = 3;
      break;
    }
    case 'meat': {
      if (nearest && (nearest.kind === 'wolf' || nearest.kind === 'beast') && dist <= 2) {
        nearest.fed = 6;
        item.count -= 1;
        if (nearest.kind === 'beast') hurtEnemy(game, region, nearest, 0, 'meat');
        log(game, `The ${nearest.kind} eats from your hand. Friend for 6 turns.`);
        if (item.count <= 0) game.pack = game.pack.filter((i) => i !== item);
      } else {
        log(game, 'No wolf or beast close enough to feed.');
        return;
      }
      break;
    }
    case 'crampons':
      log(game, 'Crampons bite: ice will not slide you, scree stays quiet.');
      return; // passive, costs no turn
    default:
      return;
  }
  endTurn(game);
}

// ---- enemy turn: execute exactly what was telegraphed ---------------

function endTurn(game) {
  if (game.phase === 'dead' || game.phase === 'won') { refreshIntents(game); return; }
  const region = currentRegion(game);
  const p = game.player;
  game.turn += 1;

  // Wind shoves before beasts act — position is a resource here.
  if (tileAt(region, p.x, p.y) === '^' && isWalkable(region, p.x + 1, p.y) && !enemyAt(region, p.x + 1, p.y)) {
    p.x += 1;
    log(game, 'A gust shoves you east.');
  }
  // Fire burns down; anything standing in it pays.
  for (const fire of region.fires) {
    fire.turns -= 1;
    const victim = enemyAt(region, fire.x, fire.y);
    if (victim) hurtEnemy(game, region, victim, 2, 'fire');
  }
  region.fires = region.fires.filter((f) => f.turns > 0);

  for (const enemy of [...region.enemies]) {
    if (enemy.hp <= 0 || game.phase === 'dead') continue;
    executeIntent(game, region, enemy);
    if (enemy.bound > 0) enemy.bound -= 1;
    if (enemy.stunned > 0) enemy.stunned -= 1;
    if (enemy.fed > 0) enemy.fed -= 1;
    if (enemy.burning > 0) { enemy.burning -= 1; hurtEnemy(game, region, enemy, 1, 'fire'); }
  }
  for (const item of game.pack) if (item.cooldown > 0) item.cooldown -= 1;

  // Walking out the west gate of region 1 with the quest done wins.
  if (game.phase === 'return' && game.regionId === 1 && p.x <= 1 && p.y === Math.floor(MAP_H / 2)) {
    game.phase = 'won';
    log(game, `You walk out of the pass alive. Quest complete in ${game.turn} turns. Press N for a new seed.`);
  }
  refreshIntents(game);
}

function executeIntent(game, region, enemy) {
  const p = game.player;
  const intent = enemy.intent ?? { act: 'wait' };
  const tryStep = (dx, dy) => {
    const nx = enemy.x + dx, ny = enemy.y + dy;
    if (nx === p.x && ny === p.y) return 'player';
    if (!isWalkable(region, nx, ny) || enemyAt(region, nx, ny)) return 'blocked';
    if (region.fires.some((f) => f.x === nx && f.y === ny) && enemy.kind === 'wolf') return 'fire';
    enemy.x = nx; enemy.y = ny;
    return 'moved';
  };

  switch (intent.act) {
    case 'lunge': {
      // Two tiles down the telegraphed line; empty snow if you sidestepped.
      let hit = false;
      for (let d = 1; d <= 2; d++) {
        const r = tryStep(intent.dx, intent.dy);
        if (r === 'player') { hit = true; break; }
        if (r !== 'moved') break;
      }
      if (hit) {
        const result = hurtPlayer(game, intent.damage, `${enemy.kind} lunge`);
        if (result === 'blocked') tryStep(-intent.dx, -intent.dy);
      } else log(game, `The ${enemy.kind} lunges into empty snow.`);
      break;
    }
    case 'charge': {
      let hit = false, crashed = false;
      for (let d = 0; d < 5; d++) {
        const r = tryStep(intent.dx, intent.dy);
        if (r === 'player') { hit = true; break; }
        if (r === 'blocked') { crashed = true; break; }
      }
      if (hit) hurtPlayer(game, intent.damage, 'ram charge');
      else if (crashed) { enemy.stunned = 2; log(game, 'The ram crashes into rock — stunned 2 turns.'); }
      break;
    }
    case 'steal': {
      if (Math.abs(enemy.x - p.x) + Math.abs(enemy.y - p.y) <= 3 && game.pack.length > 0) {
        const stolen = game.pack[game.pack.length - 1];
        enemy.stolen = stolen.kind;
        game.pack = game.pack.filter((i) => i !== stolen);
        log(game, `The crow snatches your ${GEAR[stolen.kind].name} and flees!`);
      } else log(game, 'The crow swoops at empty air.');
      break;
    }
    case 'curse':
      if (Math.abs(enemy.x - p.x) + Math.abs(enemy.y - p.y) <= 1) {
        hurtPlayer(game, intent.damage, 'curse');
        p.slowed = 1;
      }
      break;
    case 'stalk': case 'graze': case 'circle': case 'drift': {
      if (Math.abs(enemy.x - p.x) + Math.abs(enemy.y - p.y) <= 1 && intent.act === 'stalk') {
        hurtPlayer(game, ENEMY_TYPES[enemy.kind].damage, `${enemy.kind} bite`);
        break;
      }
      // One step toward you, preferring the longer axis; wisps ignore rock.
      const dx = Math.sign(p.x - enemy.x);
      const dy = Math.sign(p.y - enemy.y);
      const horizontalFirst = Math.abs(p.x - enemy.x) >= Math.abs(p.y - enemy.y);
      const steps = horizontalFirst ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
      for (const [sx, sy] of steps) {
        if (sx === 0 && sy === 0) continue;
        if (enemy.kind === 'wisp') {
          const nx = enemy.x + sx, ny = enemy.y + sy;
          if (!(nx === p.x && ny === p.y)) { enemy.x = nx; enemy.y = ny; }
          break;
        }
        if (tryStep(sx, sy) === 'moved') break;
      }
      break;
    }
    case 'flee': {
      const dx = Math.sign(enemy.x - p.x) || 1;
      tryStep(dx, 0);
      break;
    }
    case 'follow': {
      if (Math.abs(enemy.x - p.x) + Math.abs(enemy.y - p.y) > 2) {
        tryStep(Math.sign(p.x - enemy.x), 0) === 'moved' ||
          tryStep(0, Math.sign(p.y - enemy.y));
      }
      break;
    }
    default:
      break; // bound / stunned / wait: the telegraph was the point
  }
}
