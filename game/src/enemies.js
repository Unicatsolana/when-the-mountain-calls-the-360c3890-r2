// enemies.js — ordinary encounters are the game. Every beast telegraphs
// its NEXT move in plain words before you act: a wolf about to lunge
// down a line, a ram winding up a charge you can bait into rock, a crow
// about to swoop and steal from your pack, a wisp drifting in to curse.
// You always know what will happen; the choice is what to spend —
// a sidestep, a brace, a flask of oil, a piece of meat — to answer it.

export const ENEMY_TYPES = {
  wolf: {
    glyph: 'w', name: 'pass wolf', hp: 5, damage: 3,
    note: 'lunges 2 tiles down a clear line; fears fire, loves meat',
  },
  ram: {
    glyph: 'r', name: 'crag ram', hp: 7, damage: 3,
    note: 'charges in a straight line; bait it into rock to stun it',
  },
  crow: {
    glyph: 'c', name: 'thief crow', hp: 3, damage: 1,
    note: 'swoops to steal a pack item, then flees with it',
  },
  wisp: {
    glyph: '*', name: 'curse wisp', hp: 4, damage: 2,
    note: 'drifts through rock; its curse slows your next step',
  },
  beast: {
    glyph: 'B', name: 'the pass beast', hp: 14, damage: 4,
    note: 'the thing in the den; fire, bell and meat break its nerve',
  },
};

export function makeEnemy(kind, x, y) {
  const def = ENEMY_TYPES[kind];
  return {
    kind, x, y, hp: def.hp, maxHp: def.hp,
    bound: 0, stunned: 0, fed: 0, burning: 0, stolen: null,
    intent: null, // filled by planIntent each turn, shown to the player
  };
}

const sign = (n) => (n > 0 ? 1 : n < 0 ? -1 : 0);
export const dirName = (dx, dy) =>
  dy < 0 ? 'north' : dy > 0 ? 'south' : dx < 0 ? 'west' : 'east';

// planIntent decides — and announces — what this enemy will do after
// your next action. The engine executes exactly this plan, so the
// telegraph never lies: step off the line and the lunge hits empty snow.
export function planIntent(game, region, enemy) {
  const p = game.player;
  const dx = p.x - enemy.x;
  const dy = p.y - enemy.y;
  const dist = Math.abs(dx) + Math.abs(dy);
  const aligned = dx === 0 || dy === 0;
  const stepX = sign(dx);
  const stepY = sign(dy);

  if (enemy.fed > 0) return { act: 'follow', text: `${enemy.kind} follows you, fed and friendly` };
  if (enemy.bound > 0) return { act: 'bound', text: `${enemy.kind} is bound by rope (${enemy.bound} turns)` };
  if (enemy.stunned > 0) return { act: 'stunned', text: `${enemy.kind} is stunned (${enemy.stunned} turns)` };

  switch (enemy.kind) {
    case 'wolf':
      if (aligned && dist <= 3 && dist > 0) {
        return {
          act: 'lunge', dx: stepX, dy: stepY, damage: 3,
          text: `wolf will LUNGE ${dirName(stepX, stepY)} for 3 — sidestep, brace, burn or feed it`,
        };
      }
      return { act: 'stalk', dx: stepX, dy: stepY, text: 'wolf stalks closer, watching for a clear line' };
    case 'ram':
      if (aligned && dist <= 5 && dist > 0) {
        return {
          act: 'charge', dx: stepX, dy: stepY, damage: 3,
          text: `ram will CHARGE ${dirName(stepX, stepY)} for 3 — step aside and it hits rock`,
        };
      }
      return { act: 'graze', dx: stepX, dy: stepY, text: 'ram paws the scree, lining up a charge' };
    case 'crow':
      if (enemy.stolen) return { act: 'flee', text: `crow flees with your ${enemy.stolen} — catch it!` };
      if (dist <= 3) {
        return { act: 'steal', text: 'crow will SWOOP and steal — bell it or move off' };
      }
      return { act: 'circle', dx: stepX, dy: stepY, text: 'crow circles, eyeing your pack' };
    case 'wisp':
      if (dist <= 1) {
        return { act: 'curse', damage: 2, text: 'wisp will CURSE you for 2 and slow your step — bell or oil ends it' };
      }
      return { act: 'drift', dx: stepX, dy: stepY, text: 'wisp drifts through the rock toward you' };
    case 'beast':
      if (aligned && dist <= 4 && dist > 0) {
        return {
          act: 'lunge', dx: stepX, dy: stepY, damage: 4,
          text: `the beast will MAUL ${dirName(stepX, stepY)} for 4 — brace, burn, ring or feed`,
        };
      }
      return { act: 'stalk', dx: stepX, dy: stepY, text: 'the beast pads closer, breath steaming' };
    default:
      return { act: 'wait', text: `${enemy.kind} waits` };
  }
}
