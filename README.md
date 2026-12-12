# 🏮 Lantern Depths

A complete, original maze game that plays **offline in a desktop browser** from its own static files. No network requests, no dependencies, no build step to play.

Carry the last lantern through the drowned maze. Gather **three moon shards** to wake the gate in the far corner, collect gems for score, and outrun the purple wisps that drink lantern light.

![Gameplay](screenshots/play.png)

## Play

Open `game/index.html` in Chrome (or any desktop browser). That's it.

Or build the `out/` copy with Node 22.18+:

```sh
node main.ts
```

## How it plays

- **A maze you can see** — a procedurally generated 31×21 labyrinth (seeded per depth), bevelled stone walls, torches, gems, moon shards and a glowing exit gate, all drawn on canvas with synthesized WebAudio sound.
- **A way out worth finding** — the gate stays sealed until you collect 3 moon shards scattered far from the start; then it lights up and the run becomes a race home.
- **A map that fills as you go** — fog of war hides the maze beyond your lantern; every corridor you explore is inked onto the sidebar minimap, with shards and the EXIT marked once seen.
- **A run that is timed and counted** — live timer, step counter, shard count, hearts and score in the HUD and sidebar; clearing a depth pays a time/steps/hearts bonus and saves your best time.
- **Wisps** patrol the maze and hunt you through corridors (real BFS pathfinding) when you stray close. Three hearts; a bite knocks out your light briefly.
- **Endless depths** — each cleared gate descends to a larger-feeling, re-seeded maze in a new palette (Drowned Teal, Ember Vault, Violet Hollow, Moss Crypt) with more, faster wisps.
- **Three difficulties** — Gentle / Classic / Abyssal (wisp count & speed, fog depth).

## Controls

| Input | Action |
|---|---|
| WASD / arrow keys | Move |
| Shift | Sprint (stamina bar) |
| Mouse click | Walk to that corridor (pathfinding) |
| H | Hint: lantern-light path to the next shard/gate (−25 score) |
| P / Esc | Pause |
| R | Restart depth |
| M | Mute |

## Screenshots

| Menu | Exploring | Hint path | Gate opens |
|---|---|---|---|
| ![Menu](screenshots/menu.png) | ![Exploring](screenshots/play.png) | ![Hint](screenshots/hint.png) | ![Win](screenshots/win.png) |

## Layout

- `game/index.html` — the whole game (HTML/CSS/JS, canvas, WebAudio), offline
- `main.ts` — Node 22 entrypoint: copies `game/` to `out/`, checks deliverables
- `vendor/makefun-game.ts` — make.fun kit file (see note in file)
- `screenshots/` — 4 screenshots
- `tools_shots.py` — preview screenshot renderer mirroring the game's seeded maze

## License

MIT — see `LICENSE`.

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) [![rank](https://make.fun/badge/best-maze-game-20261212-1200/tensuns888/makefun-lantern-depths/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) [![reward](https://make.fun/badge/best-maze-game-20261212-1200/tensuns888/makefun-lantern-depths/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
