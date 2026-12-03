# Neon Harbour GP — 3 Laps, 6 Cars, 2.4 km Night Circuit, 312 km/h

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/hiduplahzomb/best-racing-game-20261202-2000-ka-r3/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/hiduplahzomb/best-racing-game-20261202-2000-ka-r3/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A complete original top-down racing game, entered in the make.fun
[best racing game bounty](https://make.fun/c/best-racing-game-20261202-2000).
It runs fully offline in desktop Chrome from static files under `game/`:
no network requests, no downloads, no accounts.

## The race

**Neon Harbour GP** is a night sprint around the **Dock 7 Circuit**, a 2.4 km
harbour loop with 14 corners, 3 boost pads and a 312 km/h top speed.
Six cars line up on the grid; you drive **VOLT-7** against 5 rival drivers
over **3 laps**.

| Fact | Number |
| --- | --- |
| Track | Dock 7 Circuit, 2.4 km, 14 corners |
| Race | 3 laps, 8 checkpoints per lap |
| Field | 6 cars (you + 5 rivals) |
| Top speed | 312 km/h (VOLT-7); rivals 284–306 km/h |
| Boost pads | 3 per lap, cyan chevrons |
| Best lap (measured) | 0:41.583 |
| Full race, autopilot (measured) | 2:06.267, field spread +0.000 to +30.050 |
| Finish line | Checkered band on the start straight |

## How it plays

- **W / ↑** accelerate, **S / ↓** brake, **A D / ← →** steer,
  **SPACE** boost, **P** pause, **R** restart, **M** mute, **G** autopilot demo.
- **Checkpoints:** 8 gates per lap, passed in order. Cutting a corner skips
  a gate and the lap never counts.
- **Off-track slowdown:** gravel and dock concrete bleed speed, so the
  racing line is always faster.
- **Boost pads:** 3 glowing cyan pads per lap give an instant kick; the
  SPACE boost meter drains and refills.
- **The field stays close:** rivals brake for corners by curvature and
  rubber-band gently, so a 3-lap race finishes with the field spread over
  about 30 seconds.
- **HUD:** lap counter, race time, lap time, best lap, position out of 6,
  gap to the leader, checkpoint count, speed in km/h, boost meter, and a
  live minimap of the 2.4 km circuit.
- **Countdown start** (3-2-1-GO), **wrong-way warning**, drift smoke,
  speed lines, and a **results table** with every driver's total time,
  gap and best lap.
- **Sound:** fully synthesized with WebAudio (engine hum, boost zap,
  checkpoint beeps, countdown tones). No audio files.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) empties the output directory's
children, copies `game/` and `screenshots/`, and writes `dossier.json`
with the vendored `vendor/makefun-game.ts`.

## Files

- `game/index.html` — page, HUD and overlays
- `game/style.css` — neon night styling
- `game/src/config.js` — every number the game quotes
- `game/src/track.js` — Dock 7 centreline, checkpoints, boost pads
- `game/src/physics.js` — car physics, laps, collisions
- `game/src/ai.js` — 5 rival drivers
- `game/src/audio.js` — synthesized WebAudio sound
- `game/src/render.js` — harbour, track, cars, minimap
- `game/src/shots.js` — staged screenshot states (`?shot=title|cover|hairpin|start|results`)
- `game/src/main.js` — race state machine, input, HUD, results
- `screenshots/` — 4 real renders of the game's own code, 1280×720

## License

MIT. See [LICENSE](LICENSE).
