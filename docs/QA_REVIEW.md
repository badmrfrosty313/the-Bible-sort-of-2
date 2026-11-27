# QA, Art & Gameplay Review — Genesis alpha (v0.2)

An honest evaluation of the Genesis slice. It's compared against commercially
released pixel-art indies (Stardew Valley, Eastward, Sea of Stars, Undertale,
Celeste), and against the v0.1 internal alpha. Screenshots of every scene are in
[`docs/screens/`](screens/) and recordings are in [`docs/media/`](media/).

## 1. Visual quality

### Where v0.1 fell short (and what was done)

| Area | v0.1 problem | v0.2 change | Status vs. commercial indies |
|---|---|---|---|
| **Grass/terrain** | Per-pixel noise read as "camouflage" and 1-px speckle; a flat field | Rewritten terrain painter: broad soft light/shade regions, hand-placed-looking blade clusters, flower *clumps* rather than noise | Much better. Still procedural-looking up close: no hand-authored tile variety (edge tiles, worn patches, wild-grass textures) |
| **Composition** | Even sprinkle of identical trees, no landmarks or elevation, empty middle | New layout: northern cliff plateau, animated **waterfall** feeding the river, stepping-stone fords, willow pond, lion's lookout, hidden unicorn glade above the falls, Rock hollow, Tree-of-Knowledge meadow with light shafts | Zones now read as distinct places. The centre-west meadow is still open and could use more mid-scale features |
| **Paths** | Thin "string" paths | Wider paths with a dark rim, pebbles, grass blades overhanging the edge | Good |
| **Rocks** | Grey blobs; **The Rock** indistinguishable from other rocks | Faceted three-plane rocks with cracks; The Rock is larger, wears a moss "hat", sparkles, and sits in its own soft spotlight | Good, and now funny on sight |
| **Lighting** | Flat | Drifting dappled sunlight, god rays and golden motes over the Tree of Knowledge, waterfall spray, a post-Fall overcast mood with wind-blown leaves | Good atmosphere. No dynamic shadows or real light sources |
| **Characters** | Idle breathing was computed but never applied (frozen idles); noisy hair texture; weak front-view walk | Breathing idle (chest/head rise), clean hair with a highlight arc, clear forward/back arm swing, side-walk head bob | Readable and alive, but simpler than commercial sprites: faces are 1×2 dots at field scale, and silhouettes rely on hair colour |
| **Portraits** | Flat purple backdrop; Adam's hair read as a ring of circles; heads floated above the shoulders | Per-character animated backdrops (God's rays, the serpent's scales, leaves), spiky swept hair for Adam, smoother hair for Eve, connected necks/busts | Expressive and on-model; less refined than hand-painted portraits |
| **Staging** | The dialogue box covered God in the Theater and on the beach, and covered the cast in the exile | Scenes can talk from the top; in the world the box moves up automatically when the speaker is low on screen | Fixed |
| **Creation** | Flat gradient sky | Drifting clouds, horizon glow, sun reflection on the sea | Charming diorama; still the simplest-looking scene |

### Remaining honest gaps
- **No hand-authored pixel art.** Everything is rule-generated. That keeps it consistent, but it lacks the deliberate pixel clusters, sub-pixel animation and
  hand-picked palettes of games like Eastward. The biggest remaining step-change
  would be hand-drawn heads and key poses for Adam, Eve and God (a 16×16 head
  template per direction), layered onto the procedural body rig.
- Characters are small (about 38 px tall) and their facial expressions are mostly carried by
  the portraits, not the field sprites.
- Animals use one side-on view, mirrored. They have no front or back walk.
- There are no particle-rich "juice" moments on big beats beyond a screen shake and a flash, for example at the Fall itself.

## 2. Gameplay evaluation

**Pacing.** The Rock conversation is long on purpose. It's canon, optional,
resumable, and the joke *is* its length. The canonical intro cutscene and the
teaching montage run about 2 minutes, and can be fast-forwarded by holding C, Ctrl or RB.

**Repetition fixes made:**
- The elephant replayed its full counting routine on every talk. It now has short repeat lines.
- The turtle's pre-Rock scene replayed in full. It now has short repeats.
- Eagle, cow: repeat lines rotate instead of repeating one line.

**Engagement and agency added:**
- **Adam's Words**: about 45 one-time words are learned by poking things, with a toast, a word list in the inventory, an achievement at 25, and an epilogue line that quotes the count. Curiosity now has a visible, on-theme reward.
- **A reactive garden**: the lion growls when you get close, ducks quack, the cow and elephant vocalise, rabbits bolt if you run at them, grass rustles and kicks up blades as you walk, and butterflies scatter.
- **Wayfinding**: an edge-of-screen pointer appears when God calls, when the serpent appears, and when the eagle is ready to be named. The first five interactables are labelled "[Z] Talk / Look".
- **Reachability fixes**: the ducks and frog used to swim out of reach. They are now reachable from the shore, and this is verified by a reachability test.

**Remaining weaknesses:**
- Most interaction is still *walk up, press, read*. The Creation days are the only real "toys". Adding small physical play in Eden would help a lot: throwing the stick, herding the sheep, a hide-and-seek with the turtle.
- Naming choices persist (labels, Eve's day, credits), but don't change any later *events*.
- There is no fail state or challenge. That suits the tone, but it limits replay value.

## 3. Playtime: meaningful or padded?

Measured by `tools/realtime.mjs`, a bot that plays the full game at human pace:
it reads at about 15 characters per second, pauses 1.5 s at each choice, spends walking time
between points of interest, and pokes a typical curious player's share of the optional objects.
**Result: 26.6 minutes, no runtime errors.** The full beat-by-beat timeline is in
[`PLAYTIME.md`](PLAYTIME.md). Roughly: 4.5 min of hands-on toys, 8 min of exploration and
discovery, 9 min of cutscenes and conversations (3.5 of them the optional Rock), and 5 min of
menus, walking and credits. A player who rushes the main path takes about 17–19 min; a completionist takes about 35–40.
The weakest point is the proportion of reading, which the vocabulary rewards, the reactive garden and the
stick toy only partly offset.

Total authored dialogue is about 12,000 characters (about 500 lines). A single playthrough
sees roughly 65–75% of it, because branches are mutually exclusive.

## 4. Testing

- **Unit tests (vitest, 25):** saves (round trip, backups, corrupt and future-version saves, storage that throws), settings migration, achievements, dialogue markup and layout, music data integrity, input edges, sub-frame taps and rebinding capture.
- **End-to-end tests (Playwright, 22):** every scene and checkpoint boots; title → new game → theater → creation; pause; autosave + Continue restores names, labels and phase; manual slot save and load; corrupt saves; achievement persistence; every naming option for cow, lion and elephant; Rock-aware turtle options; eagle ordering and the four Jeffs; Rock resume at both LEAVE points; the serpent refusal loop; leaves → epilogue; collision bounds in four directions; **BFS reachability of every interactable**; rebinding through the real Controls menu (and the new key really drives the game); option persistence; vocabulary; naming the cow Grass Dog changes a later event (fetch).
- **Full automated playthrough** (`tools/autoplay.mjs`): runs in CI on every push.
- **Bugs found by the new tests and fixed:** key taps shorter than a frame were dropped; entering a chapter didn't record its checkpoint, so a manual save stored the wrong chapter; the ducks and frog were unreachable.

## 5. Performance

Measured CPU time per frame at 1920×1080 in headless Chromium (`tools/perf2.mjs`):

| Scene | update | render (avg / p95) |
|---|---|---|
| Title | 0.02 ms | 1.6 / 2.5 ms |
| Eden (exploring) | 0.17 ms | 1.5 / 2.6 ms |
| Eden (post-Fall) | 0.15 ms | 1.7 / 3.0 ms |

That is well inside the 16.7 ms budget, with a JS heap of about 10 MB. Building Eden's terrain
(about 0.5 s) used to stall every transition into Eden. The terrain is now cached and
pre-built while the player is on the title screen or in Creation, so entering Eden takes **21 ms**.
