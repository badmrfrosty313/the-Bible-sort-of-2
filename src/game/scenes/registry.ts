import { G } from '../ctx';
import { Splash, ColdOpen } from './opening';
import { Title, Pause } from './menus';
import { Theater } from './theater';
import { Creation } from './creation';
import { Eden } from './eden';
import { Epilogue, Credits } from './epilogue';

export function registerScenes() {
  G.scenes = {
    splash: () => new Splash(),
    coldopen: () => new ColdOpen(),
    title: (a) => new Title(a ?? {}),
    pause: () => new Pause(),
    theater: (a) => new Theater(a),
    creation: () => new Creation(),
    eden: (cp) => new Eden(cp ?? 'eden_explore'),
    epilogue: () => new Epilogue(),
    credits: (m) => new Credits(m ?? 'end'),
  };
}
