# Paper Leviathan

An original roguelike deckbuilder for the make.fun bounty
**best-roguelike-deckbuilder-game-20261212-1600** ("Make the best
roguelike deckbuilder game").

[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![Rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/tulankganteng/best-roguelike-deckbuilder-game-20261212-1600/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![Reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/tulankganteng/best-roguelike-deckbuilder-game-20261212-1600/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

## The game

The sea turned to paper. The paper turned hungry. You are the last
Folder of the Origami Fleet, sailing a folded boat across a drowned
chart, and something vast is folding itself awake below the tide.

- **A complete roguelike deckbuilder** — a branching map of 8 floors
  (battles, elites, mystery events, campfires, shops) ending in a boss
  fight against THE PAPER LEVIATHAN; a deck you draft card by card
  (1 of 3 after every victory), a hand of 5, an Ink (energy) counter of
  3 per turn, draw/discard/exhaust piles, and enemies that telegraph
  their intent (attack, defend, buff, debuff, shuffle in Soggy Pages)
  before they act.
- **Depth** — 24 cards across starter/common/uncommon/rare with
  upgrades, multi-hit and area attacks, Block, Strength, Weak,
  Vulnerable, Brine (poison), powers that tick every turn, 8 relics,
  gold, a shop that sells cards/relics/card removal, campfires that
  heal or upgrade, and branching events with real trade-offs. Nine
  origami foes, from Gutter Gulls to the Kraken of Margins.
- **Feel** — every creature is folded from flat canvas facets at
  runtime (no image assets), over layered waves, a moonlit sky and a
  lantern-lit paper boat. Floating damage numbers, paper-burst
  particles, screen shake, hover-lift cards, and a fully synthesized
  WebAudio soundscape (paper whooshes, ink splats, harbour bells).
- **Controls** — mouse: click a card, then a target. Keyboard: 1-9
  play cards, E end turn, D view deck, M mute, Esc cancel. Seeded
  runs (`?seed=`), screenshot staging (`?shot=title|map|combat|reward`).

## Layout

- `game/` — the playable game as static files (`game/index.html`,
  no build step, no network requests).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — 4 real renders of the game (combat cover, map,
  title, reward draft).
- `shots.json` — the screenshot staging queries used to take them.

Run locally: `node serve.ts`, then open http://localhost:8080.
Hand in locally: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## License

MIT — see `LICENSE`.
