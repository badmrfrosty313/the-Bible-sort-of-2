# Measured Playtime

Measured with `tools/realtime.mjs`, a bot that plays the real game in real time at a human
pace:
- It reads every line at about 15 characters per second, after the typewriter finishes.
- It pauses 1.5 s at every choice.
- Walking time is estimated from the distance between points of interest at walking speed, plus 30% for wandering.
- It plays as a *moderately curious* player: it pokes 19 optional things (out of about 45) and has the full Rock conversation.
- It makes deliberate choices, including a refusal of the fruit.

The run was split in two because the first full run stalled on a harness bug: the bot didn't close
the burning bush's save menu. The game was not at fault. The second part resumes from the exact
story state at the end of the first.

| Time (min) | Beat | Kind |
|---:|---|---|
| 0.0 | Day Seven cold open (sipping, Adam drops) | interactive cutscene |
| 0.6 | Title screen → New Game | menu |
| 0.9 | Theater: God explains, mug choice, Big Red Button | cutscene + choice |
| 1.5 | **Creation** Days 1–7 (light switch, horizon, land, trees, sun/moon/stars, creature workshop, sculpting Adam) | **interactive (3.6 min)** |
| 5.1 | Adam's introduction, "Five hours", teaching montage | cutscene (1.1 min) |
| 6.2 | Free roam: puddle, Tree, sign, apples, flowers, cow, turtle, stick, hole, mushrooms, boulder | exploration |
| ~8.5 | **The Rock** (full conversation, all three parts) | optional, about 3.5 min |
| 12.3 | Lion, elephant, pond, waterfall, ducks, willow, burning bush, eagle; God calls Adam | exploration |
| 15.2 | **Naming quest** (Wednesday, Moving Rock, Hair Mouth, Kevin, Rock "DON'T", FIRST JEFF) | choices |
| ~17 | Creation of Eve ("And I PUT HIM TO SLEEP") | cutscene |
| 18.2 | **Eve's day**: renaming animals, Adam follows, God leaves through the Stage Door | exploration |
| 19.5 | **The Serpent** (stage door poke, full conversation with refusal loop) | dialogue + choices |
| 22.1 | The Fall, censor bars, **Adam & the leaves** (20 s of wandering before the inventory) | interactive gag |
| ~23 | Consequences: blame, curses, garments, cherub, "Bye, Rock." | cutscene |
| 24.8 | Day Eight epilogue, Noah teaser | cutscene |
| 25.8–26.6 | Curtain call and credits | credits |

**Total: 26.6 minutes. Runtime errors: none.**

## Is it meaningful or padded?

- **About 4.5 minutes are hands-on toys**: Creation, sipping, the Grass Dog fetch, the leaves inventory gag.
- **About 8 minutes are exploration and optional discovery.** Every optional interaction is a
  unique joke that teaches Adam a word. No item or animal asks you to repeat a chore.
- **About 9 minutes are scripted cutscenes and conversations.** The Rock is about 3.5 of those, and is optional. Cutscenes can be
  fast-forwarded by holding C, L-Ctrl or RB.
- **About 5 minutes are menus, walking and credits.**

The remaining risk is the *proportion of reading*. It suits a comedy adventure in the
Undertale and LucasArts tradition, but players who don't enjoy the writing will feel it most in
the intro and the Rock.

Estimated range for other player types:
- A player who rushes the main path, skips the Rock and most optional pokes: **about 17–19 minutes**.
- A completionist who touches all of the roughly 45 interactables and chases the secret achievements: **about 35–40 minutes**.
