# Test results — When the Mountain Calls

Run locally 2026-12-15 (Node 24, headless Chromium screenshots).

## Logic tests (8/8 pass)

- Seed determinism: same seed rebuilds identical region grids and quest;
  60 seeds produce all three quest kinds (relic / curse / beast).
- 9 regions connected: graph BFS reaches all nine; every exit has a
  reciprocal exit in the neighbouring region.
- Quest completable: over 30 seeds the quest target (relic shrine /
  curse-stones / beast) exists in the quest region, the trailhead sign
  carries the true clue verbatim, and every region's exits are reachable
  on walkable tiles (BFS from the trail spine).
- Enemy intent telegraph: an aligned wolf announces "LUNGE west for 3";
  sidestepping off the line avoids it entirely; bracing with the shield
  negates it. The engine executes exactly the announced plan.
- Gear verbs: rope binds a wolf and planks a chasm, bell stuns a crow,
  oil sets a burning tile, salt meat feeds a wolf into a follower.
- Return transformation: snowfall changes every region's grid, drifts
  the region 6→7 high trail shut, spreads ice; a tracker wolf spawns
  behind the player on the way home.
- Death ends the run: HP reaching 0 sets phase `dead`.
- Pack full (4/4) forces a swap choice; choosing a slot swaps the gear
  and clears the pending state.

`node --check` passes on all seven `game/src/*.js` modules.

## Hand-in bundle

- `MAKEFUN_OUTPUT_DIR=/tmp/mtn-out1 node main.ts` and a second run to
  `/tmp/mtn-out2` both succeed; `cmp` shows byte-identical
  `dossier.json` (644,072 bytes, under the 1.5 MiB cap).
- `game/` is 8 files, 48,526 bytes (caps: 993 files / 48 MiB).
- No network references in `game/` (no http(s) URLs, fetch, or XHR).

## Screenshots (1280×480, real game via `?shot=` staging, seed FALCON-97)

| file | bytes | shows |
|---|---|---|
| `1-encounter.jpg` | 115,829 | Wolf lunge + ram charge + crow steal telegraphed at once, red danger tiles, four pack verbs as answers |
| `2-clue-and-pass.jpg` | 100,788 | Trailhead sign with the true clue, nine-region pass map, quest panel |
| `3-pack-full.jpg` | 113,844 | Pack-full swap decision at the chasm, bell vs. rope/oil/meat/shield |
| `4-return-storm.jpg` | 114,310 | Return trip: quest done, snowfall drifts, spread ice, tracker wolf |

All four under the 256 KiB cap; inspected visually for readability.
