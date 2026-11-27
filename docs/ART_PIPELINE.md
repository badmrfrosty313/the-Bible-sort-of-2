# Art & Animation Pipeline

All art is drawn at native resolution by code into `PixelCanvas` buffers
(`src/engine/gfx.ts`), then cached as canvases (`src/art/sprites.ts`). Nothing is
scaled; one pixel grid everywhere.

## Shared rules
- **Hue-shifted shading**: `shade(c, +n)` darkens toward cool purple,
  `lighten(c, n)` brightens toward warm yellow. Light comes from the upper left.
- **Selective outline**: `outline()` inks every sprite with a dark, hue-aware edge
  derived from the neighbouring colour, giving a consistent hand-inked look.
- **Deterministic randomness** (`rng`, `noise2`, `fbm`) so art is identical every boot.
- Palettes per character are defined once (`HumanSpec`) and reused by the field
  sprite and the dialogue portrait.

## Characters (`src/art/human.ts`)
A skeleton-driven rig. Each frame is drawn from a `Pose`:
direction (down/side/up; left is mirrored), walk phase, breathing, eyes, mouth,
action (point, thumbs-up, crouch, sit, chair, hold, cover, shrug, wave,
facepalm, eat/sip, stare-at-hand...), hair sway and held items.

- **Side walk**: thighs swing `A·sin(φ)`, knees bend during the swing phase, the hip
  height is solved so the planted foot always touches the ground (natural bob).
- **Front/back walk**: alternating foot lift, body bob, arm swing foreshortening.
- Secondary motion: hair and beard sway, robe hem sways with the stride.
- Coverage states for Adam & Eve: `mosaic` (pre-Fall "blur"), `censor`, `leaves`,
  `tunic` (garments of skin). There is no uncovered state at all.

To add a character: create a `HumanSpec` (skin, hair colour/style, beard, robe…)
and, if needed, a new hair style branch. All poses and animations come for free.

## Animals (`src/art/animals.ts`)
Shared quadruped rig (diagonal-pair leg cycle, body bob) for cow, lion, elephant,
unicorn, sheep; bespoke rigs for turtle (hide/peek), eagle (perch/screech/fly),
serpent (S-curve, smug lids, four tiny legs — removed in the `cursed` state),
cherub, rabbit, duck, frog, platypus. State strings select reactions
(`moo`, `roar`, `growl`, `trumpet`, `hide`...).

## Portraits (`src/art/portraits.ts`)
48×48 busts with 18 expressions built from parameters (lid closure, brow tilt
per side, pupil direction, mouth shape, sweat/blush/eye-bags) and talking
mouth frames. Animal portraits reuse the field sprite.

## Environment (`src/art/env.ts`)
Trees are clustered canopy blobs with per-cluster normals and noise leaf texture,
4 sway frames each; palms (incl. a large native-resolution variant), the Tree of
Knowledge with glowing fruit, bushes, flowers, rocks (and The Rock, which
sparkles), reeds, lilies, burning bush, stage door, props. Terrain is painted by
`World` (grass noise, paths, auto shorelines) with animated water frames.

## Verifying art
`npm run dev`, then open `?gallery`, `?gallery=animals`, `?gallery=portraits`,
`?gallery=eden` (full map). `tools/shot.mjs` + `tools/zoom.py` produce zoomed
screenshots for inspection.
