# Known Issues & Honest Status (v0.2 alpha)

## Verified in this build
- Unit tests (25) and end-to-end tests (22) pass locally and in CI. The CI run is on GitHub Actions,
  Ubuntu with Chromium.
- The full automated playthrough completes with no runtime errors, from the intro through the credits.
- The Windows portable `.exe` and `.zip` are built by CI on a real Windows runner and attached to the
  `genesis-alpha` prerelease.
- The Electron desktop wrapper boots the game to the title with no errors. This was checked on Linux
  under a virtual display; the Windows build was **not launched by me** (see below).
- 60 fps with ≤ 3 ms CPU per frame at 1920×1080 in Chromium; JS heap around 10 MB.
- Audio levels were measured (no clipping, no silence) in the title, Eden, naming, Fall and epilogue.

## Not verified / known gaps
- **The Windows executable has not been run on a Windows machine.** It is built on a Windows CI
  runner, but nobody has launched it on real hardware. It is unsigned, so SmartScreen will warn
  on first run.
- **GitHub Pages must be enabled once** in the repository settings (*Settings → Pages → Deploy from a
  branch → `gh-pages`*). CI publishes the build to that branch on every push, but I cannot change
  repository settings with my tools, and the site does not serve until this is done.
- **No human has listened to the music or sound effects.** Levels were measured, but not taste.
- **Gamepads** follow the standard mapping, but were not tested with physical hardware. Gamepad buttons
  are not rebindable (keyboard keys are).
- **There are no touch controls.** On a phone or tablet the game shows but cannot be played without a
  keyboard or gamepad.
- **The art is procedural, not hand-authored.** See `docs/QA_REVIEW.md` for a candid comparison with
  commercial pixel-art games. Character faces at field scale are simple, and animals have one side-on
  view.
- Most of the play is walking, interacting and reading. The Creation days and the stick are the only
  real "toys". There is no fail state.
- Naming choices change labels, Eve's lines, the credits and one event (the Grass Dog fetches). They
  don't branch the story further.
- English only; strings are inline, with no localization layer.
- In a few cutscenes God walks in a straight line and can briefly overlap a prop or a character.
- The Tree of Life is mentioned but never shown, by design.
