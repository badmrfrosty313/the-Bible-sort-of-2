import { describe, it, expect } from 'vitest';
import { Input, DEFAULT_BINDINGS, keyLabel } from '../src/engine/input';

function fakeWindow() {
  const t = new EventTarget();
  const key = (type: string, code: string) => { const e = new Event(type) as any; e.code = code; e.preventDefault = () => {}; t.dispatchEvent(e); };
  return { t: t as unknown as Window, down: (c: string) => key('keydown', c), up: (c: string) => key('keyup', c) };
}

describe('input', () => {
  it('maps default keys to actions with pressed/held/released edges', () => {
    const w = fakeWindow(); const inp = new Input(w.t);
    w.down('KeyZ'); inp.update(1 / 60);
    expect(inp.pressed('confirm')).toBe(true);
    inp.update(1 / 60);
    expect(inp.pressed('confirm')).toBe(false);
    expect(inp.held('confirm')).toBe(true);
    w.up('KeyZ'); inp.update(1 / 60);
    expect(inp.released('confirm')).toBe(true);
  });
  it('a tap shorter than one frame still registers as a press', () => {
    const w = fakeWindow(); const inp = new Input(w.t);
    w.down('KeyZ'); w.up('KeyZ');
    inp.update(1 / 60);
    expect(inp.pressed('confirm')).toBe(true);
    inp.update(1 / 60);
    expect(inp.held('confirm')).toBe(false);
  });
  it('normalises diagonal movement', () => {
    const w = fakeWindow(); const inp = new Input(w.t);
    w.down('ArrowRight'); w.down('ArrowDown'); inp.update(1 / 60);
    expect(Math.hypot(inp.axis.x, inp.axis.y)).toBeCloseTo(1, 5);
  });
  it('rebinding captures the next key instead of acting on it', () => {
    const w = fakeWindow(); const inp = new Input(w.t);
    let captured = '';
    inp.captureNext = (c) => { captured = c; inp.bindings.confirm = [c]; };
    w.down('KeyK'); inp.update(1 / 60);
    expect(captured).toBe('KeyK');
    expect(inp.pressed('confirm')).toBe(false); // the capture key itself did not fire an action
    w.up('KeyK'); inp.update(1 / 60);
    w.down('KeyK'); inp.update(1 / 60);
    expect(inp.pressed('confirm')).toBe(true);
    w.down('KeyZ'); inp.update(1 / 60);
    expect(inp.bindings.confirm).toEqual(['KeyK']);
  });
  it('menu key-repeat fires after a delay', () => {
    const w = fakeWindow(); const inp = new Input(w.t);
    w.down('ArrowDown');
    let fires = 0;
    for (let i = 0; i < 60; i++) { inp.update(1 / 60); if (inp.nav('down')) fires++; }
    expect(fires).toBeGreaterThan(2);
    expect(fires).toBeLessThan(15);
  });
  it('clears held keys when the window loses focus', () => {
    const w = fakeWindow(); const inp = new Input(w.t);
    w.down('KeyD'); inp.update(1 / 60); expect(inp.held('right')).toBe(true);
    (w.t as unknown as EventTarget).dispatchEvent(new Event('blur')); inp.update(1 / 60);
    expect(inp.held('right')).toBe(false);
  });
  it('has labels for every default binding', () => {
    for (const keys of Object.values(DEFAULT_BINDINGS)) for (const k of keys) expect(keyLabel(k).length).toBeGreaterThan(0);
  });
});
