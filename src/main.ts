import { Game } from './engine/core';
import { Store } from './game/state';
import { G } from './game/ctx';
import { registerScenes } from './game/scenes/registry';
import { runGallery } from './gallery';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('screen') as HTMLCanvasElement;
document.getElementById('boot')?.remove();

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

if (params.has('gallery')) {
  runGallery(canvas, params.get('gallery') || '');
} else {
  const game = new Game(canvas);
  let storage: Storage | ReturnType<typeof memoryStorage>;
  try { localStorage.setItem('tbso.probe', '1'); storage = localStorage; } catch { storage = memoryStorage(); }
  if (params.has('fresh')) storage = memoryStorage();
  G.init(game, new Store(storage));
  G.fast = params.has('fast');
  registerScenes();
  const start = params.get('scene') || 'splash';
  game.setScene(G.scenes[start](params.get('arg') ?? undefined));
  game.start();
  canvas.focus();
  // Test/automation hooks
  (window as any).__game = {
    G, game,
    press: (a: any, on = true) => game.input.press(a, on),
    scene: () => game.scene?.name,
    errors: () => game.errors,
  };
}
