# Velocity Grand Prix

[![Competition](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/Alim-14-code/best-racing-game-20261202-2000-r2/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/Alim-14-code/best-racing-game-20261202-2000-r2/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete top-down arcade racer that runs offline in a desktop browser from static files — no build step, no network, no libraries. Built fresh for the make.fun **best-racing-game-20261202-2000** bounty (round 2; round 1 was a single-track racer that finished far outside the prize zone, so this is a new game, not a tweak).

## The game

- **3 circuits** — Ember Loop (technical), Solar Speedway (high speed), Harbor Hairpins (mixed) — each a closed Catmull-Rom loop with its own kerbs, scenery, grandstands and racing line.
- **3 cars that play differently** — Falcon GT (top speed), Rhino X (grip), Comet S (launch/acceleration).
- **6-car field** — you plus 5 rivals with varied skill, mistakes, and rubber-banding so the pack stays close for the whole race.
- **Real racing systems** — 3 laps, sector splits, best/last lap times, live positions, glowing boost pads, nitro/shield pickups, drift with skid marks and a speed trade-off, off-track grass that punishes running wide, car-to-car contact.
- **Game feel** — 3-2-1-GO countdown with start lights, camera that pulls out at speed, speed lines, particles, synthesized WebAudio engine/skid/boost sounds (no audio files), pause, and a results table with times.
- **HUD built to read at a glance** — lap counter, P-position, big km/h speed readout, boost meter, race clock, best lap, and a live minimap.

## How to play

```
node serve.ts            # or any static server over game/
# open http://localhost:8080
```

- **WASD / arrows** — drive · **Space** — drift · **Shift** — boost · **P / Esc** — pause · **M** — mute
- On the title screen, click (or use arrow keys) to pick a track and a car, then **START RACE**.

## Screenshots

Deterministic scenes from the game's own code (`?shot=start|play|end&seed=1`): the title menu over the circuit, a mid-race lap-2 battle with drift marks, and the results table.

## Hand-in

`main.ts` (Node 22, stdlib only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
