# The Bible... Sort Of

An irreverent (but not malicious) anthology retelling of biblical stories, staged
by an exhausted God in His own private theater. Each chapter changes genre.

**Chapter 1: Genesis** is playable: from God's interrupted day off, through an
interactive Creation, the Garden of Eden, the unnecessarily long conversation with
a rock, naming the animals (FIRST JEFF), Eve, a serpent with tiny legs, the Fall,
an inventory full of leaves, and the way out. About 20–30 minutes.

![Title](docs/screens/04-title.png)

## Play it now

- **In the browser:** https://badmrfrosty313.github.io/the-Bible-sort-of-2/ (built and published automatically
  to the `gh-pages` branch on every push; requires GitHub Pages to be enabled once, see *Deployment*).
- **Windows:** download `TheBibleSortOf-Portable.exe` (no install) or the `.zip` from the
  [Genesis alpha prerelease](https://github.com/badmrfrosty313/the-Bible-sort-of-2/releases/tag/genesis-alpha).
  The build is unsigned, so SmartScreen may warn: choose *More info → Run anyway*.

| | |
|---|---|
| ![Cold open](docs/screens/03-coldopen-adam.png) | ![Waterfall](docs/screens/12-eden-waterfall.png) |
| ![FIRST JEFF](docs/screens/17-eden-first-jeff.png) | ![Theater cam](docs/screens/21-eden-fall-theater-cam.png) |

More: [all scene screenshots](docs/screens/) · [recordings](docs/media/) · [QA review](docs/QA_REVIEW.md)

## Build from source

```bash
npm install
npm run dev
```
Open http://127.0.0.1:5173 . For a static build: `npm run build` (output in `dist/`,
playable from any static web host). Desktop: `npm run desktop` (Electron).

### Controls (rebindable in Options → Controls)

| Action | Keyboard | Gamepad |
|---|---|---|
| Move | Arrows / WASD | D-pad / left stick |
| Interact / confirm / advance text | Z, Enter, Space, E | A |
| Back / cancel | X, Backspace | B |
| Run | Shift | X / RT |
| Inventory | I, Tab | Y |
| Fast-forward cutscenes (hold) | C, L-Ctrl | RB |
| Pause | Esc, P | Start |

Options include separate master/music/SFX/voice volume, text speed (incl. instant),
auto-advance, large dialogue text, screen shake and flash reduction, fullscreen.
Saves: autosave at every checkpoint plus three manual slots (Pause → Save, or stare
into the burning bush).

## Development

```bash
npm test             # unit + content-integrity tests (vitest)
npm run e2e          # 21 end-to-end tests in Chromium (builds and serves dist/)
npm run typecheck
node tools/autoplay.mjs out/   # automated full playthrough (dev server running)
```
Jump anywhere: `?scene=eden&arg=eden_naming`, `?scene=creation`, `?scene=title`;
add `&fast` to accelerate and `&fresh` for throwaway storage. Art galleries:
`?gallery`, `?gallery=animals`, `?gallery=portraits`, `?gallery=eden`.

## Deployment

`.github/workflows/build.yml` runs on every push: typecheck → unit tests → production build →
21 end-to-end tests and a full automated playthrough in Chromium → publish `dist/` to the
`gh-pages` branch → build the Windows portable `.exe` and `.zip` on a Windows runner and attach them
to the `genesis-alpha` prerelease.

**One-time setup for the browser link:** in the repository on GitHub, open *Settings → Pages*,
set *Source* to *Deploy from a branch*, choose `gh-pages` and `/ (root)`, and save. After that,
every push updates https://badmrfrosty313.github.io/the-Bible-sort-of-2/ automatically.

## Docs
- [Game design](docs/GDD.md) · [Narrative: canon vs new](docs/NARRATIVE.md)
- [Technical overview](docs/TECHNICAL.md) · [Art & animation pipeline](docs/ART_PIPELINE.md)
- [QA, art & gameplay review](docs/QA_REVIEW.md) · [Measured playtime](docs/PLAYTIME.md)
- [Roadmap](docs/ROADMAP.md) · [Known issues](docs/KNOWN_ISSUES.md)
- Original script (reference): [docs/reference](docs/reference/)

All art, music and sound in this repository are generated procedurally by the code
in `src/` and are original to the project.
