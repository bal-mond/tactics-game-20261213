# ⚑ Glassreef Banner

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/bal-mond/tactics-game-20261213/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/bal-mond/tactics-game-20261213/reward.svg)

Turn-based tactics on a drowned glass reef. Six heroes, three campaign missions
plus a seeded skirmish, and terrain that changes every plan: kelp cover, high
glass, drift bridges, tide shrines, ember vents and deep water.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` statically).
No network, no build step.

- Click a hero: **blue** tiles are movement, **red** is weapon range,
  **gold** is ability targets. Hover a foe to read the **damage forecast** —
  hit %, damage, crit, counter-attack, and every modifier itemised — before
  you click to commit. The battle log explains why every shot missed.
- Keys: `A` attack · `Q` ability · `W` wait · `Space` end turn ·
  `T` enemy threat range · `Tab` next hero · `M` mute · `Esc` cancel.
- Combos: Reefbow **Prism Mark** (+25 hit, pierces cover) → Banneret
  **Banner Shove** foes into ember vents or deep water → Emberwright
  **Vent Ignition** detonates the map → Bulwark **Glass Guard + Overwatch**
  holds the bridge → Tidecaller **Riptide Swap** rescues and heals →
  Skirmisher **Foam Dash** flanks through the shallows.
- Win by defeating every raider; lose if the squad falls. The Drowned Cantor
  in Mission 3 heals its choir — mark it and burst it down.

## Source layout

- `game/src/units.js` — 6 player classes + 6 enemy classes, stats and abilities
- `game/src/maps.js` — terrain rules, 3 campaign missions, seeded skirmish
- `game/src/pathfinding.js` — move ranges, paths, line of sight, threat tiles
- `game/src/combat.js` — itemised damage forecast, resolution, miss reasons
- `game/src/enemy-ai.js` — raider decision scoring and initiative order
- `game/src/render-board.js` — terrain, overlays, unit silhouettes, particles
- `game/src/render-panels.js` — turn-order bar, forecast panel, log, title/end
- `game/src/audio.js` — synthesized WebAudio sound effects (no audio files)
- `game/src/main.js` — input, turn loop, abilities, enemy phase, shot staging

`main.ts` (Node 22) copies `game/` + `screenshots/` to `/output` and writes
`dossier.json` via the vendored `vendor/makefun-game.ts`. Local check:
`MAKEFUN_OUTPUT_DIR=out node main.ts`.

License: 0BSD (see `LICENSE`).
