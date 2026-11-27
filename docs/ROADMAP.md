# Roadmap

## Milestone 1 — Genesis vertical slice (this build) ✅
Cold open, title, theater, interactive Creation, Eden through the Fall and the
exile, epilogue, curtain call. Menus, saves, options, rebinding, achievements,
accessibility options, automated tests and playthrough harness.

## Milestone 1.1 — Polish (next)
- Real-time playtest pass with human testers: pacing of the Rock conversation,
  discoverability of the God-calls-you trigger and the eagle-last rule.
- More idle life: Adam sits/looks at his hand when idle; rabbits flee when you run;
  grass-rustle particles; footstep dust; God idles (looks around, stretches).
- Per-scene ambient soundscapes (birdsong in Eden, surf variations, theater murmur).
- Gamepad glyph art in prompts; on-screen rebinding for gamepad buttons.
- Steam Deck / controller-only verification; text-size tuning for handhelds.
- Localization hooks (all strings are inline today).
- Dialogue log (history is already recorded in `Dialogue.history`).

## Milestone 2 — Noah's Ark
Animal logistics under a rising waterline. Seeded gags: the unicorns, the
platypus, "two of EVERY animal?". Reuses the quadruped rig; needs boat/rain art.

## Milestone 3 — Tower of Babel
Falling-block builder with a desk button that scrambles controls and speech.

## Milestone 4 — Jonah
Side-scrolling dungeon crawl inside the whale.

## Distribution
- Desktop: Electron wrapper (`electron/main.cjs`) → Steamworks integration
  (achievements map 1:1 to `ACHIEVEMENTS` ids; cloud saves map to the slot files).
- Web build for itch.io / demo.

## Known issues / honest status
See `docs/KNOWN_ISSUES.md`.
