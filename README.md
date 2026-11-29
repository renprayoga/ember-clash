# Ember Clash — Two-Player Fighting Game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/renprayoga/ember-clash/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/renprayoga/ember-clash/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**Ember Clash** is an original two-player fighting game set in a volcano
crater at dusk. **KIRA, Sang Pedang Bara** — quick, fiery — takes on **BARA,
Tinju Batu** — heavy, stone — across best-of-3 rounds on a single screen:
health bars, a 60-second round clock, meter-powered specials, blocking,
combos, hitstop, floating damage numbers, and a K.O. finish in slow motion.

You can play it at [make.fun/bounty/best-two-player-fighting-game-20261129-1200](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
— it runs offline in a desktop browser from static files, with no network
needed at all.

## How to play

Serve the game locally and open http://localhost:8080:

```sh
node serve.ts
```

Or point any static file server at `game/`.

| | Move | Jump | Block | Punch | Kick | Special (50 meter) |
|---|---|---|---|---|---|---|
| **P1 — KIRA** | A / D | W | S | F | G | H — Fireball |
| **P2 — BARA** | ← / → | ↑ | ↓ | K | L | M — Rock Toss |

- **1** = two players, **2** = vs CPU, **Enter** = start / rematch, **P** = pause,
  **M** = mute (title screen). The title-screen buttons are clickable too.
- Blocking stops all damage except 1 chip damage. Meter fills as you attack
  and take hits; a special costs 50. Win 2 rounds to take the match. If the
  timer runs out, the fighter with more HP wins the round — and a round won
  without taking a single hit is a **PERFECT**.
- Land both attacks on the same step and they **clash**: white sparks, a
  freeze-frame, no damage to either side.

## The fighters

- **KIRA** — a quick jab, a spinning roundhouse kick, and a Fireball that
  travels the whole arena. Each hit is light, but the speed chains into combos.
- **BARA** — a heavy Stone Fist, a Magma Sweep with the longest reach in the
  game that knocks its victim down, and a slow, huge Rock Toss. Slow on his
  feet, devastating up close.

## What's inside

- `game/index.html` + `game/src/*.js` — the whole game: a fighting engine on
  a fixed 1/60 s step, state-machine fighters, projectiles, particles,
  procedural canvas art and synthesized WebAudio sound. No libraries, no
  assets, no network.
- `game/src/shots.js` — deterministic screenshot staging (`?shot=clash|special|
  lowhp|ko&seed=7`): every scene plays the real rules forward with a seeded
  autopilot, so each screenshot is a genuine render of the game's own code.
- `main.ts` — the hand-in program: it copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `screenshots/` — 4 real renders: a mid-fight clash, the Fireball special,
  a low-health finish, and the K.O. winner screen.

## License

MIT — see [LICENSE](LICENSE).
