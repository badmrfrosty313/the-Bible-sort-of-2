# Known Issues & Honest Status

Verified in this build (headless Chromium via Playwright):
- The full Genesis flow completes end-to-end with no runtime errors
  (`tools/autoplay.mjs`: intro → explore → Rock → naming → Jeff → Eve → serpent →
  Fall → leaves → exile → epilogue → credits).
- 60 fps steady at 1920×1080 in the title, Eden and cold open.
- Audio context runs; music peaks ~0.08–0.25 (no clipping); every song loops cleanly.
- Unit/content tests pass (`npm test`).

Not yet verified / known gaps:
- **No human listening test** of the synthesized music and SFX was possible in the
  build environment; levels were measured, but taste was not. Expect tuning.
- **Gamepad** support is implemented against the standard mapping but was not
  tested with physical hardware. Gamepad buttons are not rebindable (keyboard is).
- **Electron wrapper** is provided but was not launched here (no display);
  the web build was verified instead.
- Fullscreen toggle in Options relies on the browser Fullscreen API (F11 in desktop).
- The Rock conversation is canon-length on purpose; pacing has not been checked
  with real players.
- Text is English-only and inline (no localization layer yet).
- God's walk paths in some cutscenes are direct lines; he can briefly overlap
  props when a cutscene is entered from an unusual position.
- The Stage Door and Tree of Life are referenced but the Tree of Life is not
  depicted (by design: it is "somewhere in here").
