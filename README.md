# The Bible... Sort Of

An irreverent (but not malicious) anthology retelling of biblical stories, staged
by an exhausted God in His own private theater. Each chapter changes genre.

**Chapter 1: Genesis** is playable: from God's interrupted day off, through an
interactive Creation, the Garden of Eden, the unnecessarily long conversation with
a rock, naming the animals (FIRST JEFF), Eve, a serpent with tiny legs, the Fall,
an inventory full of leaves, and the way out. About 20–30 minutes.

![Title](docs/screens/title.png)

## Play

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
npm run typecheck
node tools/autoplay.mjs out/   # automated full playthrough (dev server running)
```
Jump anywhere: `?scene=eden&arg=eden_naming`, `?scene=creation`, `?scene=title`;
add `&fast` to accelerate and `&fresh` for throwaway storage. Art galleries:
`?gallery`, `?gallery=animals`, `?gallery=portraits`, `?gallery=eden`.

## Docs
- [Game design](docs/GDD.md) · [Narrative: canon vs new](docs/NARRATIVE.md)
- [Technical overview](docs/TECHNICAL.md) · [Art & animation pipeline](docs/ART_PIPELINE.md)
- [Roadmap](docs/ROADMAP.md) · [Known issues](docs/KNOWN_ISSUES.md)
- Original script (reference): [docs/reference](docs/reference/)

All art, music and sound in this repository are generated procedurally by the code
in `src/` and are original to the project.
