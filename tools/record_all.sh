#!/usr/bin/env bash
# Records representative clips into docs/media (needs the dev server on :5173).
set -e
M=docs/media; mkdir -p $M
TP='(()=>{const s=window.__game.game.scene;s.player.x=%X%;s.player.y=%Y%;s.world.snapCamera();})()'
tp() { echo "${TP//%X%/$1}" | sed "s/%Y%/$2/"; }
# 1. Character movement: Adam walks in all four directions, runs, then idles (breathing, blinking, fidget)
node tools/record.mjs "?scene=eden&arg=eden_explore&fresh" $M/adam-walk-run-idle 12 "[{\"at\":0.5,\"eval\":\"$(tp 600 470)\"},{\"at\":1,\"press\":\"right\",\"hold\":1200},{\"at\":2.4,\"press\":\"down\",\"hold\":900},{\"at\":3.5,\"press\":\"left\",\"hold\":1200},{\"at\":4.9,\"press\":\"up\",\"hold\":900},{\"at\":6,\"press\":\"run\",\"hold\":1500},{\"at\":6,\"press\":\"right\",\"hold\":1500}]" --mp4 --scale=2
# 2. Environment: waterfall, river, plateau, butterflies, dappled light
node tools/record.mjs "?scene=eden&arg=eden_explore&fresh" $M/eden-waterfall 8 "[{\"at\":0.3,\"eval\":\"$(tp 800 250)\"}]" --mp4 --scale=2
# 3. Tree of Knowledge: god rays, motes, flowers, swaying canopy
node tools/record.mjs "?scene=eden&arg=eden_explore&fresh" $M/eden-tree-of-knowledge 6 "[{\"at\":0.3,\"eval\":\"$(tp 520 440)\"}]" --mp4 --scale=2
# 4. Cold open: sips, rustles, Adam drops into the vines
node tools/record.mjs "?scene=coldopen&fresh&fast" $M/coldopen 9 "[{\"at\":1,\"eval\":\"window.__game.G.fast=false\"},{\"at\":1.2,\"press\":\"confirm\"},{\"at\":3,\"press\":\"confirm\"}]" --mp4 --scale=2 --nogif
# 5. Eve's day: Adam follows Eve with hearts; reactive animals
node tools/record.mjs "?scene=eden&arg=eve_day&fresh" $M/eve-adam-follows 9 "[{\"at\":0.5,\"eval\":\"$(tp 300 470)\"},{\"at\":1,\"press\":\"left\",\"hold\":1500},{\"at\":2.6,\"press\":\"down\",\"hold\":1200},{\"at\":4,\"press\":\"right\",\"hold\":1800}]" --mp4 --scale=2
# 6. The leaves: God nags from the theater cam
node tools/record.mjs "?scene=eden&arg=leaves&fresh" $M/leaves-theater-cam 12 "[]" --mp4 --scale=2 --nogif
# 7. Creation: raise land and plant trees
node tools/record.mjs "?scene=creation&fresh&fast" $M/creation-land-and-trees 14 "[{\"at\":2.5,\"press\":\"confirm\"},{\"at\":3.5,\"press\":\"cancel\"},{\"at\":5,\"press\":\"confirm\"},{\"at\":6.5,\"press\":\"confirm\",\"hold\":1800},{\"at\":8.5,\"press\":\"right\",\"hold\":500},{\"at\":9.1,\"press\":\"confirm\",\"hold\":1500},{\"at\":10.8,\"press\":\"cancel\"},{\"at\":12,\"press\":\"confirm\"},{\"at\":12.4,\"press\":\"confirm\"},{\"at\":12.8,\"press\":\"confirm\"}]" --mp4 --scale=2 --nogif
ls -la $M
