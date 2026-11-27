# Technical Overview

## Why this stack

The previous attempts (Godot) stalled on art production: hand-drawn and AI-generated
sprites were inconsistent between frames, and there was no way to iterate on
animation quickly. This rebuild chooses:

- **TypeScript + HTML5 Canvas 2D**, bundled by **Vite**. Zero runtime dependencies.
- **Everything procedural**: sprites, portraits, tiles, music and sound effects are
  generated in code at boot. Every asset is original and redistributable, and a
  character's identity can't drift between frames because every frame is drawn by
  the same rig.
- **Headless verification**: Playwright drives the real game in Chromium for
  screenshots, full automated playthroughs, performance and audio-level checks.
- **Distribution**: the static `dist/` build runs in any browser; `electron/main.cjs`
  wraps it as a desktop app (the path to Steam via Steamworks bindings later).

## Layout

```
src/
  engine/      core loop & transitions, input (keyboard+gamepad, rebinding),
               audio synth + sequencer, bitmap font, pixel raster (gfx)
  art/         procedural art: human rig, animals, portraits, environment
  game/        context, saves/settings/achievements, dialogue, actors, world,
               story-scene scripting base, UI widgets, soundtrack
  game/scenes/ splash, cold open, title & menus, theater, creation, eden
               (map / talk / scene), epilogue & credits
tests/         vitest unit + content-integrity tests
tools/         playtest & screenshot harnesses (Playwright), image utilities
electron/      desktop wrapper
docs/          design, narrative, art pipeline, roadmap
```

## Core ideas

- **Fixed 60 Hz update**, render every animation frame; logical 480×270 canvas,
  integer CSS scaling with `image-rendering: pixelated`.
- **Scenes** implement `update/draw`; overlays (pause/options) stack on top.
  Transitions: fade, iris, white flash, theater curtain.
- **Cutscenes are async functions**. `StoryScene` provides a scene-scoped `Clock` so
  `await this.wait(1)`, `await this.say(...)`, `await this.choose([...])`,
  `await actor.walkTo(x, y)` read like a screenplay. Cancelling the clock on scene
  exit makes transitions safe mid-script. Holding **Fast-Forward** time-scales
  cutscenes 3× and skips typing.
- **World**: painted terrain (fbm grass, dirt paths, sand shores via distance
  transform), pre-rendered animated water frames, y-sorted props and actors,
  circle/box collision with corner sliding, smooth camera, ambient life
  (butterflies, pollen, petals, cloud shadows), lighting and tint overlays.
- **Saves**: localStorage JSON, versioned and validated, autosave slot 0 at every
  checkpoint plus three manual slots; each write keeps a `.bak` of the previous
  save, and corrupt/future-version saves are rejected rather than crashing.
  Storage failures degrade gracefully (in-memory).
- **Errors** in update/draw are caught and reported (`window.__game.errors()`),
  so a bug in one frame doesn't kill the game loop.

## Commands

```bash
npm install
npm run dev          # http://127.0.0.1:5173
npm test             # unit + content-integrity tests
npm run typecheck
npm run build        # static build in dist/
node tools/autoplay.mjs out/   # full automated Genesis playthrough (needs dev server)
```

## Tooling

| Tool | Purpose |
|---|---|
| `tests/e2e/suite.mjs` | 22 end-to-end tests in Chromium (saves, branches, collision/reachability, rebinding...) |
| `tools/autoplay.mjs` | fast full playthrough, screenshots at key beats (runs in CI) |
| `tools/realtime.mjs` | human-pace playthrough to measure honest play length |
| `tools/capture_all.mjs` | 1920×1080 screenshots of every major scene → `docs/screens/` |
| `tools/record.mjs` | frame-exact canvas recorder → crisp GIF/MP4 (nearest-neighbour) |
| `tools/perf2.mjs` | CPU ms per frame (update/render, avg & p95) per scene |
| `tools/make_icon.mjs` | renders the app icon from the game's own God portrait |
| `tools/make_artifact.mjs` | single-file HTML build (bundle inlined) for hosted browser play |

## Desktop build

`electron/main.cjs` serves `dist/` over a privileged `app://` scheme, so ES modules and localStorage
(saves) work exactly as on the web. F11 or Alt+Enter toggles fullscreen. `npm run dist:win` builds
a portable `.exe` and a `.zip` with electron-builder. CI does this on a Windows runner.

## Terrain cache

`World` caches painted terrain (ground canvas, water frames, masks) by seed. The title screen and
Creation pre-build Eden in the background (`prewarm`), so entering Eden takes about 20 ms instead of about 500 ms.

Dev URL parameters: `?scene=eden&arg=eden_naming` (jump to a scene/checkpoint),
`?fast` (accelerate text and waits), `?fresh` (in-memory storage),
`?gallery`, `?gallery=animals|portraits|portraits2|eden` (art galleries / full map).
