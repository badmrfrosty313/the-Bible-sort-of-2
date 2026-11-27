import { G } from '../ctx';
import { Splash, ColdOpen } from './opening';
import { Title, Pause } from './menus';

export function registerScenes() {
  G.scenes = {
    splash: () => new Splash(),
    coldopen: () => new ColdOpen(),
    title: (a) => new Title(a ?? {}),
    pause: () => new Pause(),
  };
}
