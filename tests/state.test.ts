import { describe, it, expect } from 'vitest';
import { Store, newSave, validateSave, ACHIEVEMENTS, SAVE_VERSION, formatTime, DEFAULT_SETTINGS } from '../src/game/state';

function mem() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
}

describe('saves', () => {
  it('round-trips a save slot', () => {
    const ls = mem(); const st = new Store(ls);
    const s = newSave(); s.checkpoint = 'eden_naming'; s.flags.rockDone = true; s.names.eagle = 'Jeff';
    expect(st.saveSlot(1, s)).toBe(true);
    const back = st.loadSlot(1)!;
    expect(back.checkpoint).toBe('eden_naming');
    expect(back.flags.rockDone).toBe(true);
    expect(back.names.eagle).toBe('Jeff');
  });
  it('rejects corrupt or future saves instead of crashing', () => {
    const ls = mem(); const st = new Store(ls);
    ls.setItem('tbso.save.2', '{not json');
    expect(st.loadSlot(2)).toBeNull();
    ls.setItem('tbso.save.3', JSON.stringify({ ...newSave(), version: SAVE_VERSION + 1 }));
    expect(st.loadSlot(3)).toBeNull();
    expect(validateSave({ version: 1 })).toBeNull();
  });
  it('keeps a backup of the previous save and recovers latest from it', () => {
    const ls = mem(); const st = new Store(ls);
    const a = newSave(); a.checkpoint = 'eden_explore';
    st.saveSlot(0, a);
    const b = newSave(); b.checkpoint = 'eve_day';
    st.saveSlot(0, b);
    expect(JSON.parse(ls.getItem('tbso.save.0.bak')!).checkpoint).toBe('eden_explore');
    ls.setItem('tbso.save.0', 'garbage');
    expect(st.latest()?.data.checkpoint).toBe('eden_explore');
  });
  it('latest() picks the most recently saved slot', async () => {
    const ls = mem(); const st = new Store(ls);
    const a = newSave(); a.checkpoint = 'one'; st.saveSlot(1, a);
    await new Promise((r) => setTimeout(r, 5));
    const b = newSave(); b.checkpoint = 'two'; st.saveSlot(2, b);
    expect(st.latest()?.slot).toBe(2);
  });
  it('survives storage that throws', () => {
    const bad = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('full'); }, removeItem: () => {} };
    const st = new Store(bad);
    expect(st.loadSlot(1)).toBeNull();
    expect(st.saveSlot(1, newSave())).toBe(false);
    expect(st.loadSettings().music).toBe(DEFAULT_SETTINGS.music);
  });
});

describe('settings & achievements', () => {
  it('fills missing bindings for forward compatibility', () => {
    const ls = mem(); const st = new Store(ls);
    ls.setItem('tbso.settings', JSON.stringify({ music: 0.1, bindings: { up: ['KeyI'] } }));
    const s = st.loadSettings();
    expect(s.music).toBe(0.1);
    expect(s.bindings.up).toEqual(['KeyI']);
    expect(s.bindings.confirm.length).toBeGreaterThan(0);
  });
  it('unlocks achievements once', () => {
    const st = new Store(mem());
    expect(st.unlock('jeff')).toBe(true);
    expect(st.unlock('jeff')).toBe(false);
  });
  it('has unique achievement ids', () => {
    const ids = ACHIEVEMENTS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('formats play time', () => {
    expect(formatTime(65)).toBe('1m 05s');
    expect(formatTime(3720)).toBe('1h 02m');
  });
});
