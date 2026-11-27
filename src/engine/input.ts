// Action-based input: keyboard + standard gamepads, rebindable keyboard layout.

export const ACTIONS = ['up', 'down', 'left', 'right', 'confirm', 'cancel', 'menu', 'inventory', 'run', 'skip'] as const;
export type Action = (typeof ACTIONS)[number];

export const ACTION_LABEL: Record<Action, string> = {
  up: 'Move Up', down: 'Move Down', left: 'Move Left', right: 'Move Right',
  confirm: 'Interact / Confirm', cancel: 'Back / Cancel', menu: 'Pause Menu',
  inventory: 'Inventory', run: 'Run', skip: 'Fast-Forward (hold)',
};

export type Bindings = Record<Action, string[]>;
export const DEFAULT_BINDINGS: Bindings = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  confirm: ['KeyZ', 'Enter', 'Space', 'KeyE'],
  cancel: ['KeyX', 'Backspace'],
  menu: ['Escape', 'KeyP'],
  inventory: ['KeyI', 'Tab'],
  run: ['ShiftLeft', 'ShiftRight'],
  skip: ['KeyC', 'ControlLeft'],
};

// Standard mapping gamepad buttons
const PAD: Record<Action, number[]> = {
  up: [12], down: [13], left: [14], right: [15],
  confirm: [0], cancel: [1], menu: [9], inventory: [3], run: [2, 7], skip: [5],
};

export function keyLabel(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  const m: Record<string, string> = {
    ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
    ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl',
    Escape: 'Esc', Backspace: 'Bksp', Enter: 'Enter', Space: 'Space', Tab: 'Tab',
  };
  return m[code] ?? code;
}

export class Input {
  bindings: Bindings = structuredClone(DEFAULT_BINDINGS);
  private keys = new Set<string>();
  /** keys pressed since the last update, so taps shorter than a frame are never lost */
  private tapped = new Set<string>();
  private down = new Set<Action>();
  private prev = new Set<Action>();
  private repeatT = new Map<Action, number>();
  lastDevice: 'keyboard' | 'gamepad' = 'keyboard';
  /** When set, the next key press is captured for rebinding instead of acting. */
  captureNext: ((code: string) => void) | null = null;
  axis = { x: 0, y: 0 };
  anyPressed = false;
  private virtual = new Set<Action>(); // for automated tests

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      if (this.captureNext) {
        e.preventDefault();
        const f = this.captureNext;
        this.captureNext = null;
        f(e.code);
        return;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab', 'Backspace'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      this.tapped.add(e.code);
      this.lastDevice = 'keyboard';
    });
    target.addEventListener('keyup', (e) => this.keys.delete(e.code));
    target.addEventListener('blur', () => this.keys.clear());
  }

  press(a: Action, on = true) {
    if (on) this.virtual.add(a);
    else this.virtual.delete(a);
  }

  update(dt: number) {
    this.prev = this.down;
    this.down = new Set();
    for (const a of ACTIONS) {
      if (this.bindings[a].some((k) => this.keys.has(k) || this.tapped.has(k))) this.down.add(a);
      if (this.virtual.has(a)) this.down.add(a);
    }
    this.tapped.clear();
    let ax = 0, ay = 0;
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      for (const a of ACTIONS)
        if (PAD[a].some((b) => p.buttons[b]?.pressed)) { this.down.add(a); this.lastDevice = 'gamepad'; }
      const x = p.axes[0] ?? 0, y = p.axes[1] ?? 0;
      if (Math.hypot(x, y) > 0.3) {
        ax = x; ay = y; this.lastDevice = 'gamepad';
        if (x < -0.5) this.down.add('left');
        if (x > 0.5) this.down.add('right');
        if (y < -0.5) this.down.add('up');
        if (y > 0.5) this.down.add('down');
      }
    }
    if (!ax && !ay) {
      ax = (this.down.has('right') ? 1 : 0) - (this.down.has('left') ? 1 : 0);
      ay = (this.down.has('down') ? 1 : 0) - (this.down.has('up') ? 1 : 0);
    }
    const l = Math.hypot(ax, ay);
    this.axis = l > 1 ? { x: ax / l, y: ay / l } : { x: ax, y: ay };
    this.anyPressed = [...this.down].some((a) => !this.prev.has(a));
    for (const a of ['up', 'down', 'left', 'right'] as Action[]) {
      if (this.down.has(a)) this.repeatT.set(a, (this.repeatT.get(a) ?? 0) + dt);
      else this.repeatT.delete(a);
    }
  }
  held(a: Action) { return this.down.has(a); }
  pressed(a: Action) { return this.down.has(a) && !this.prev.has(a); }
  released(a: Action) { return !this.down.has(a) && this.prev.has(a); }
  /** Pressed, with key-repeat for menu navigation. */
  nav(a: Action) {
    if (this.pressed(a)) return true;
    const t = this.repeatT.get(a);
    if (t === undefined || t < 0.38) return false;
    const before = t - 1 / 60;
    return Math.floor((t - 0.38) / 0.09) !== Math.floor((before - 0.38) / 0.09);
  }
  /** Swallow current presses (e.g. after a scene change) so they don't double-trigger. */
  consume() { this.prev = new Set(this.down); }
  label(a: Action): string {
    if (this.lastDevice === 'gamepad') {
      const m: Partial<Record<Action, string>> = { confirm: 'A', cancel: 'B', menu: 'Start', inventory: 'Y', run: 'X', skip: 'RB' };
      return m[a] ?? a;
    }
    return keyLabel(this.bindings[a][0] ?? '?');
  }
}
