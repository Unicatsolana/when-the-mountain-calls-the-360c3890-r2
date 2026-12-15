// main.js — keyboard in, turns out. Arrows/WASD/HJKL move (bump to
// strike), '.' waits, 1-4 spend the pack verb in that slot, N deals a
// new seed. URL params: ?seed=WORD fixes the pass; ?shot=encounter|
// map|pack|return stages a real mid-run moment (same engine, same
// renderer) for the entry screenshots.

import { createGame, playerMove, playerWait, useGear, resolveSwap, log, refreshIntents, applyReturnStorm, currentRegion } from './engine.js';
import { renderGame } from './render.js';
import { makeGear } from './gear.js';
import { makeEnemy } from './enemies.js';

const root = document.getElementById('game');
const params = new URLSearchParams(location.search);
let seedCounter = 1;
let game = createGame(params.get('seed') ?? 'FALCON-97');

function stageShot(name) {
  if (name === 'encounter') {
    // An ordinary fight with three telegraphs and four answers.
    game.regionId = 7;
    const region = currentRegion(game);
    region.visited = true;
    game.player.x = 14; game.player.y = 7; game.player.hp = 9;
    game.pack = [makeGear('shield'), makeGear('oil', 2), makeGear('bell'), makeGear('meat')];
    region.enemies = [
      makeEnemy('wolf', 17, 7),   // aligned: will LUNGE west
      makeEnemy('ram', 14, 3),    // aligned: will CHARGE south
      makeEnemy('crow', 12, 6),   // close: will SWOOP and steal
    ];
    game.turn = 41;
    log(game, 'Wolf Hollow. Three telegraphs, one move: sidestep the lunge, brace the charge, bell the crow — or feed the wolf.');
  } else if (name === 'map') {
    game.player.x = 4; game.player.y = 6;
    log(game, game.pass.regions[0].sign.text);
    log(game, 'Nine regions east, one quest, gear on the way. The sign never lies.');
  } else if (name === 'pack') {
    game.regionId = 6;
    const region = currentRegion(game);
    region.visited = true;
    game.player.x = 11; game.player.y = 7;
    game.pack = [makeGear('shield'), makeGear('rope'), makeGear('oil', 2), makeGear('meat')];
    const found = { kind: 'bell', count: 1, x: 11, y: 7 };
    region.groundGear.push(found);
    game.pendingSwap = { region, found };
    game.turn = 63;
    log(game, 'A bronze bell in the snow — and a full pack. What do you stop being able to do?');
  } else if (name === 'return') {
    game.pass.quest.done = true;
    game.phase = 'return';
    applyReturnStorm(game);
    game.regionId = 4;
    const region = currentRegion(game);
    region.visited = true;
    game.player.x = 20; game.player.y = 7; game.player.hp = 8;
    game.pack = [makeGear('shield'), makeGear('rope'), makeGear('crampons')];
    const tracker = makeEnemy('wolf', 24, 7);
    tracker.tracker = true;
    region.enemies = [tracker, makeEnemy('wisp', 17, 4)];
    game.turn = 118;
    log(game, 'Quest done. Snowfall drifted the high trail shut, ice spread over the tarn, and a wolf is tracking you home.');
  }
  refreshIntents(game);
}

const shot = params.get('shot');
if (shot) stageShot(shot);

function draw() { renderGame(game, root); }
draw();

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};

addEventListener('keydown', (event) => {
  const key = event.key;
  if (key === 'n' || key === 'N') {
    seedCounter += 1;
    game = createGame(`PASS-${seedCounter}-${game.turn}`);
    draw();
    return;
  }
  if (game.pendingSwap && key === 'Escape') { resolveSwap(game, -1); draw(); return; }
  if (MOVES[key]) {
    event.preventDefault();
    playerMove(game, ...MOVES[key]);
  } else if (key === '.' || key === ' ') {
    event.preventDefault();
    playerWait(game);
  } else if (['1', '2', '3', '4'].includes(key)) {
    useGear(game, Number(key) - 1);
  } else {
    return;
  }
  draw();
});
