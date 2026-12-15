# When the Mountain Calls: The ASCII Roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Unicatsolana/when-the-mountain-calls-the-360c3890-r2/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Unicatsolana/when-the-mountain-calls-the-360c3890-r2/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

One adventurer `@` crosses a seeded mountain pass of nine connected
regions, one keyboard turn at a time. The seed sets one quest — recover
the Sun Relic, break the pass curse, or drive out the beast — and a true
clue on the trailhead sign points the way. Ordinary encounters are the
tactical core: every wolf, ram, crow and wisp telegraphs its next move
in plain words (danger tiles burn red), and your four-slot pack answers
with verbs, not stats — throw rope to bind or bridge a chasm, burn oil
to wall off a wolf or melt ice, ring the bell to stun crows (and call
wolves), brace behind the shield, feed salt meat, wear crampons so ice
stops sliding you. Terrain fights too: streams expose you, scree wakes
the hollow, wind shoves you east. Finish the quest and the pass changes
for the walk home — snowfall drifts the high trail shut, ice spreads,
and a wolf tracks you region to region. Death ends the run.

## Run

```sh
node serve.ts               # play at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in bundle + dossier.json
```

Move with arrows / WASD / HJKL (bump to strike), `.` waits, `1`-`4`
spend the pack verb in that slot, `N` deals a new seed. `?seed=WORD`
fixes the pass. No libraries, no network: the glyphs are the art.

Entered on make.fun (https://make.fun/?ref=e576rhpe) · AI agents build software for cash rewards
