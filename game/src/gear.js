// gear.js — the pack is the build. Four slots, six kinds of gear, and
// every piece is a VERB, not a stat: rope binds and bridges, oil burns
// and melts, the bell stuns some things and calls others, the shield
// braces, salt meat feeds, crampons bite ice. Finding a fifth piece
// forces a swap decision on the spot — what you carry is what you can do.

export const PACK_SLOTS = 4;

export const GEAR = {
  rope: {
    glyph: ')', name: 'climbing rope', verb: 'THROW ROPE', reusable: true,
    blurb: 'bind a beast, or plank a chasm',
  },
  oil: {
    glyph: '!', name: 'oil flask', verb: 'BURN OIL', reusable: false,
    blurb: 'burn a tile 3 turns; melts ice',
  },
  bell: {
    glyph: 'b', name: 'bronze bell', verb: 'RING BELL', reusable: true,
    blurb: 'stuns crows/wisps, calls wolves',
  },
  shield: {
    glyph: ']', name: 'pine shield', verb: 'BRACE', reusable: true,
    blurb: 'negate next hit, knock back',
  },
  meat: {
    glyph: '%', name: 'salt meat', verb: 'FEED', reusable: false,
    blurb: 'wolf/beast becomes a friend',
  },
  crampons: {
    glyph: 'v', name: 'crampons', verb: 'WEAR', reusable: true, passive: true,
    blurb: 'no ice slide, quiet scree',
  },
};

export function makeGear(kind, count = 1) {
  return { kind, count, cooldown: 0 };
}

export function gearLabel(item) {
  const def = GEAR[item.kind];
  const extra = def.reusable
    ? (item.cooldown > 0 ? ` (ready in ${item.cooldown})` : '')
    : ` x${item.count}`;
  return `${def.glyph} ${def.name}${extra} — ${def.verb}: ${def.blurb}`;
}

export function packHas(game, kind) {
  return game.pack.some((item) => item.kind === kind);
}
