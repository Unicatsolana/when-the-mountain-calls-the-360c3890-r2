// render.js — the map reads at a glance or the game fails. One screen:
// ASCII region on the left (you are @, telegraphed danger tiles burn
// red with !), and on the right everything a decision needs — seed,
// region x/9, quest and its true clue, the nine-region pass map, your
// pack as numbered verbs, and every beast's announced next move.
// No hidden numbers: if it can hurt you, it is written on screen first.

import { MAP_W, MAP_H, REGION_LAYOUT } from './world.js';
import { GEAR, gearLabel, PACK_SLOTS } from './gear.js';
import { ENEMY_TYPES } from './enemies.js';
import { currentRegion } from './engine.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const TILE_CLASS = {
  '#': 'rock', '.': 'trail', ',': 'snow', '~': 'stream', ':': 'scree',
  '=': 'ice', '^': 'wind', 'O': 'chasm', '%': 'drift', '+': 'plank',
  '>': 'exit', '<': 'exit',
};

function dangerTiles(region) {
  // Tiles a telegraphed lunge/charge will cross: shown, not implied.
  const danger = new Set();
  for (const e of region.enemies) {
    const intent = e.intent;
    if (!intent || (intent.act !== 'lunge' && intent.act !== 'charge')) continue;
    const reach = intent.act === 'lunge' ? 2 : 5;
    for (let d = 1; d <= reach; d++) {
      const x = e.x + intent.dx * d;
      const y = e.y + intent.dy * d;
      if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) break;
      danger.add(`${x},${y}`);
      if (region.grid[y][x] === '#') break;
    }
  }
  return danger;
}

function renderMap(game, region) {
  const danger = dangerTiles(region);
  const cells = new Map();
  for (const exit of region.exits) {
    const glyph = { east: '>', west: '<', north: '^', south: 'v' }[exit.dir];
    cells.set(`${exit.x},${exit.y}`, { glyph: exit.blocked ? '%' : glyph, cls: exit.blocked ? 'drift' : 'exit' });
  }
  if (region.sign) cells.set(`${region.sign.x},${region.sign.y}`, { glyph: '?', cls: 'sign' });
  if (region.shrine && !region.shrine.done) {
    cells.set(`${region.shrine.x},${region.shrine.y}`,
      { glyph: region.shrine.kind === 'relic' ? '$' : 'X', cls: 'shrine' });
  }
  for (const g of region.groundGear) {
    cells.set(`${g.x},${g.y}`, { glyph: GEAR[g.kind].glyph, cls: 'gear' });
  }
  for (const f of region.fires) cells.set(`${f.x},${f.y}`, { glyph: 'F', cls: 'fire' });
  for (const e of region.enemies) {
    cells.set(`${e.x},${e.y}`, { glyph: ENEMY_TYPES[e.kind].glyph, cls: `enemy ${e.fed > 0 ? 'fed' : ''}` });
  }
  cells.set(`${game.player.x},${game.player.y}`, { glyph: '@', cls: 'player' });

  let html = '';
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const cell = cells.get(`${x},${y}`);
      const tile = region.grid[y][x];
      const isDanger = danger.has(`${x},${y}`) && !(x === game.player.x && y === game.player.y);
      if (cell) {
        html += `<span class="${cell.cls}${isDanger ? ' danger' : ''}">${esc(cell.glyph)}</span>`;
      } else if (isDanger) {
        html += '<span class="danger">!</span>';
      } else {
        html += `<span class="${TILE_CLASS[tile] ?? 'snow'}">${esc(tile)}</span>`;
      }
    }
    html += '\n';
  }
  return html;
}

function renderPassMap(game) {
  // The nine regions as a switchback: @ = you, $ = quest, digits = region.
  const rows = [[], []]; // two switchback rows: high trail, low trail
  for (const def of REGION_LAYOUT) {
    const mark = def.id === game.regionId ? '@'
      : def.id === game.pass.quest.regionId && !game.pass.quest.done ? '$'
      : String(def.id);
    rows[def.row][def.col] = mark;
  }
  return rows.map((row) => {
    let line = '';
    for (let c = 0; c < 6; c++) line += row[c] ? `[${row[c]}]` : '   ';
    return line;
  }).join('\n');
}

export function renderGame(game, root) {
  const region = currentRegion(game);
  const quest = game.pass.quest;
  const p = game.player;
  const phaseText = game.phase === 'return' ? 'RETURN — the pass has changed'
    : game.phase === 'won' ? 'YOU CROSSED THE PASS' : game.phase === 'dead' ? 'DEAD'
    : 'OUTBOUND';
  const packLines = game.pack.map((item, i) =>
    `<div class="pack"><b>[${i + 1}]</b> ${esc(gearLabel(item))}</div>`).join('')
    + Array.from({ length: PACK_SLOTS - game.pack.length },
      () => '<div class="pack empty">[ ] empty slot</div>').join('');
  const intentLines = region.enemies.length
    ? region.enemies.map((e) =>
      `<div class="intent"><b>${ENEMY_TYPES[e.kind].glyph} ${esc(e.kind)}</b> HP ${e.hp} — ${esc(e.intent?.text ?? '')}</div>`).join('')
    : '<div class="intent calm">No beasts here. The wind, then.</div>';
  const swapBanner = game.pendingSwap
    ? `<div class="swap">PACK FULL 4/4 — press 1-4 to swap that slot for the ` +
      `${esc(GEAR[game.pendingSwap.found.kind].name)} (${esc(GEAR[game.pendingSwap.found.kind].verb)}), Esc leaves it.</div>`
    : '';
  const endBanner = game.phase === 'won'
    ? `<div class="end win">QUEST COMPLETE in ${game.turn} turns — seed ${esc(game.seed)}. Press N for a new pass.</div>`
    : game.phase === 'dead'
      ? `<div class="end dead">DEATH ENDS THE RUN — turn ${game.turn}, region ${region.id}/9. Press N for a new seed.</div>`
      : '';

  root.innerHTML = `
  <header>
    <span class="title">WHEN THE MOUNTAIN CALLS</span>
    <span>seed <b>${esc(game.seed)}</b></span>
    <span>region <b>${region.id}/9 ${esc(region.name)}</b></span>
    <span>HP <b>${Math.max(0, p.hp)}/${p.maxHp}</b>${p.braced ? ' <b class="braced">BRACED</b>' : ''}</span>
    <span>turn ${game.turn}</span>
    <span class="phase">${phaseText}</span>
  </header>
  <main>
    <section class="mapwrap">
      <pre id="map">${renderMap(game, region)}</pre>
      <div class="legend">@ you · w wolf · r ram · c crow · * wisp · B beast · ! telegraphed danger · ~ stream · : scree · = ice · ^ wind · O chasm · % drift · ? clue sign · $ relic · X curse-stones</div>
      <div class="log">${game.log.slice(-2).map((l) => `<div>${esc(l)}</div>`).join('')}</div>
    </section>
    <aside>
      <div class="quest"><b>QUEST:</b> ${esc(quest.title)}${quest.done ? ' — DONE, get home' : ''}<br>
      <span class="clue">True clue: ${esc(quest.clue)}.</span></div>
      <div class="passmap"><b>THE PASS</b> (@ you, $ quest)<pre>${esc(renderPassMap(game))}</pre></div>
      <div class="packbox"><b>PACK ${game.pack.length}/${PACK_SLOTS}</b> — number keys use the verb${packLines}</div>
      <div class="intents"><b>THEY WILL:</b>${intentLines}</div>
      ${swapBanner}${endBanner}
      <div class="keys">Arrows/WASD move · bump = strike · . wait · 1-4 gear · N new seed<br>
      <span class="credits">Original ASCII roguelike, no libraries — the glyphs are the art.</span></div>
    </aside>
  </main>`;
}
