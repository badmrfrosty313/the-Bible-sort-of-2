// Builds a single self-contained HTML page (bundle inlined) for hosted browser play.
import fs from 'fs';
import path from 'path';
const out = process.argv[2] || 'release/play.html';
const dir = 'dist/assets';
const js = fs.readdirSync(dir).find((f) => f.endsWith('.js'));
let code = fs.readFileSync(path.join(dir, js), 'utf8').replace(/<\/script/gi, '<\\/script');
const html = `<title>The Bible... Sort Of</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
  /* Single dark look: a velvet theater around the game screen. */
  :root { --bg: #0b0710; --ink: #f4ead2; --gold: #e8c060; --dim: #9a8eb0; color-scheme: dark; }
  html, body { height: 100%; }
  body { margin: 0; background: var(--bg); color: var(--ink); overflow: hidden; display: flex; align-items: center; justify-content: center;
         font: 14px/1.4 ui-monospace, Menlo, Consolas, monospace; padding-left: max(0px, env(safe-area-inset-left, 0px)); padding-right: max(0px, env(safe-area-inset-right, 0px)); }
  canvas { image-rendering: pixelated; image-rendering: crisp-edges; display: block; outline: none; max-width: 100%; }
  #gate { position: fixed; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px;
          background: radial-gradient(ellipse at center, rgba(40,14,40,0.85), rgba(11,7,16,0.97)); cursor: pointer; text-align: center; padding: 24px; }
  #gate h1 { margin: 0; font-size: clamp(22px, 5vw, 40px); color: var(--gold); letter-spacing: 0.06em; text-wrap: balance; }
  #gate button { font: inherit; font-size: 16px; color: var(--bg); background: var(--gold); border: 0; padding: 10px 22px; cursor: pointer; }
  #gate button:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
  #gate p { margin: 0; color: var(--dim); max-width: 52ch; }
  #gate kbd { color: var(--ink); }
</style>
<canvas id="screen" width="480" height="270" tabindex="0"></canvas>
<div id="gate" role="dialog" aria-label="Start the game">
  <h1>THE BIBLE... SORT OF</h1>
  <p>Genesis · alpha build · about 25 minutes · headphones recommended</p>
  <button id="play" type="button">Click to play</button>
  <p>Move: <kbd>arrows / WASD</kbd> · Interact: <kbd>Z / Enter / Space</kbd> · Back: <kbd>X</kbd> · Run: <kbd>Shift</kbd> · Inventory: <kbd>I</kbd> · Fast-forward: hold <kbd>C</kbd> · Pause: <kbd>Esc</kbd>. Gamepads work too. Keyboard or gamepad required.</p>
</div>
<script>
  (function () {
    var gate = document.getElementById('gate');
    function start() { gate.hidden = true; var c = document.getElementById('screen'); c.focus(); }
    gate.addEventListener('click', start);
    document.getElementById('play').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') start(); });
  })();
</script>
<script type="module">${code}</script>
`;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(out, (html.length / 1024).toFixed(0) + 'KB');
