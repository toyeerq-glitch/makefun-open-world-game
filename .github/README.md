# Lantern Vale

[![Make the best open world game](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000) [![Rank](https://make.fun/badge/best-open-world-game-20261224-0000/toyeerq-glitch/makefun-open-world-game/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000) [![Reward](https://make.fun/badge/best-open-world-game-20261224-0000/toyeerq-glitch/makefun-open-world-game/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

![A traveler holding a lantern at Willow Crossing, with a route across the red bridge to Bell Shrine](../screenshots/01-willow-crossing.jpg)

Five lanterns have gone dark across the valley. Pick a route through the orchards, ride a stag across the wheat fields, or launch a skiff from the riverbank. When every light is burning, return to Willow Inn for the festival.

## Play offline

Open [game/index.html](../game/index.html) in desktop Chrome with the rest of the `game` folder beside it. There is no installation step. Click **中** for Chinese or **EN** for English.

| Action | Controls |
| --- | --- |
| Walk or steer | WASD, arrow keys, or drag |
| Follow a route | Click the ground, a landmark or a destination on the map |
| Take over movement | Press a direction key, right-click or press Esc |
| Run | Hold Shift |
| Talk, light a lantern or enter the inn | E or Space |
| Ride or dismount | R |
| Launch a skiff or land near the shore | B |
| Open the map or journal | M or Q |
| Change time of day | T |
| Zoom | Mouse wheel, + or −. Press 0 to reset |
| Pause, reduce motion or restart | ? or Esc |

The journal lets you choose any lantern first. Blue dots mark docks, and green dots lead to twelve fireflies. Bring the fireflies to Orchard Fair to earn a jade charm. The game saves progress locally when the browser permits it.

![Riding through the wheat fields toward Sunwind Mill](../screenshots/02-windmill-trail.jpg)

![A skiff on the water outside Lotus Quay](../screenshots/03-lotus-quay.jpg)

![The path to Pine Temple at dusk](../screenshots/04-pine-temple.jpg)

## Package the entry

Run `node main.ts` with Node 22.18 or newer. The program copies `game/` and `screenshots/` to `/output` and writes `dossier.json` using the competition kit's unmodified `vendor/makefun-game.ts`. For a local build, set `MAKEFUN_OUTPUT_DIR` to a fresh directory.

The original project carries the [MIT license](../LICENSE).
