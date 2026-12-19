[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![make.fun rank](https://make.fun/badge/best-flight-game-20261219-1200/Rebirth-10086/flight-game-makefun/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![make.fun reward](https://make.fun/badge/best-flight-game-20261219-1200/Rebirth-10086/flight-game-makefun/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

# 🏮 LANTERN POST — a flight game

**Thread the glowing mail-rings island to island before your fuel — and the light — runs out, then grease the landing.**

You are the island sea's mail pilot. Letters ride in lanterns slung under your
belly; the route is a chain of lit rings over the water. Take off, follow the
gold ring, mind throttle against fuel and wind against the nose, and bring her
home slow and centred on the strip.

A complete flight game in plain static files — no build step, no network, no assets.

## What's inside

- **3 routes, 30 mail-rings** — 🌅 Dawn Mail (calm, 8 rings), ⛈ Storm Post
  (gusting crosswind, 10), 🏮 Night Lanterns (the rings are your road, 12),
  each with its own sky, sea and par time
- **A full sortie loop** — takeoff roll and rotation past 82 kt, ring route with
  perfect/delivered grading, final approach with PAPI-style glide lights,
  touchdown rating ("GREASED IT 🧈"), star debrief, then an upgrade draft
- **Decisions, not just steering** — throttle vs fuel burn, boost vs range,
  flaps vs speed, stall if you climb slow, hull damage if you scrape the sea,
  wind gusts that shove the nose sideways on the storm route
- **Upgrades between routes** — brass reserve tank, tuned engine, lantern magnet
- **Lit cockpit** — heading tape, speed and altitude tapes, artificial horizon,
  fuel and throttle gauges, ring-lantern progress row, wind and hull readouts
- **Synthesized sound** — engine hum tied to throttle, wind, ring chimes,
  touchdown thud (WebAudio, no files); seeded routes via `?seed=`

## Controls

| Input | Action |
|---|---|
| Mouse | Steer (bank & climb/descend) |
| W / S | Throttle up / down |
| Shift or hold mouse | Boost |
| Space | Flaps |
| G | Landing gear |
| Arrows / A,D | Steer (keyboard-only works) |
| P / M / R | Pause / mute / restart route |

## Run it

Serve the folder statically and open `game/index.html`, or:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # stages game/ + screenshots/ + dossier.json
```

`main.ts` (Node 22, standard library only) hands the game in: it copies `game/`
and `screenshots/` to `/output` and writes `dossier.json` with the vendored
make.fun library in `vendor/makefun-game.ts`.

## Layout

- `game/src/main.js` — sortie state machine, flight model, screens
- `game/src/world.js` — island sea, rings with beacons, runway island
- `game/src/plane.js` — the mail plane and its lantern cargo
- `game/src/hud.js` — tapes, gauges, cockpit panel
- `game/src/missions.js` — the three routes, upgrades, ring layouts
- `game/src/audio.js` — synthesized engine, wind and chimes

MIT licensed. Original idea, art, names and sounds.
