# Lantern Vale · 灯谷行

[![Make the best open world game](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000) [![Rank](https://make.fun/badge/best-open-world-game-20261224-0000/toyeerq-glitch/makefun-open-world-game/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000) [![Reward](https://make.fun/badge/best-open-world-game-20261224-0000/toyeerq-glitch/makefun-open-world-game/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

![Willow Crossing with a traveler, a stag and a route to Bell Shrine](../screenshots/01-willow-crossing.jpg)

Five lanterns have gone out in the valley. Pick the first one on the map, call a stag or take a skiff downriver. Each lantern has a carving and three linked dials. Set the arrows to match the carving, then light the wick. When all five lanterns are lit, return to Willow Inn for the festival.

Download the repository, keep the `game` directory together and open [game/index.html](../game/index.html) in a browser. The game runs offline. Switch between English and Chinese in the top bar. Progress stays on this device when local storage is available.

## On the road

| Action | Controls |
| --- | --- |
| Walk or run | WASD or arrow keys, hold Shift to run |
| Travel to a destination | Click the ground, a landmark or the map |
| Follow the suggested route or interact | E or the action button |
| Stop following a route | Move manually or right-click |
| Call the stag or dismount | R |
| Board the skiff or land near an open bank | B |
| Open the map or the journal | M or Q |
| Look around or zoom | Drag or scroll, pinch on touchscreens |
| Wait six hours | T |
| Close a panel, center the view or pause | Esc |

Touch players can use the movement pad and tap the compass to pick a destination. The journal records each place you visit and can lead you to the next firefly. Take twelve to Orchard Fair for a wind chime that makes your stag faster.

![Riding through the wheat fields to Sunwind Mill](../screenshots/02-windmill-trail.jpg)

![Following a water route near Lotus Quay](../screenshots/03-lotus-quay.jpg)

![Lanterns among the pines at Pine Temple](../screenshots/04-pine-temple.jpg)

## Packaging

Run `node main.ts` on Node 22.23.4. The entry copies `game/` and `screenshots/` and writes the canonical `dossier.json` with the supplied `vendor/makefun-game.ts`. Use an empty `MAKEFUN_OUTPUT_DIR` for a local test. It defaults to `/output` when no output directory is configured. Existing game, screenshot or dossier targets are left intact.

The original pixel art is bundled with its map and sprite coordinates under `game/art/`. The HTML, CSS, gameplay modules and packager were written in a fresh session for this edition.
