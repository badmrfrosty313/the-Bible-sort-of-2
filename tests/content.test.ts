import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { ACHIEVEMENTS } from '../src/game/state';
import { SONGS } from '../src/game/music';
import { parseChannel, noteFreq } from '../src/engine/audio';
import { _layoutForTests as layout, _parseForTests as parse, SPEAKERS } from '../src/game/dialogue';
import { textWidth } from '../src/engine/font';
import { chapterFlags, CHAPTERS } from '../src/game/scenes/menus';

const src = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => d.isDirectory() ? src(path.join(dir, d.name)) : d.name.endsWith('.ts') ? [path.join(dir, d.name)] : []);
const all = src('src').map((f) => fs.readFileSync(f, 'utf8')).join('\n');

describe('content integrity', () => {
  it('every achieve() call references a defined achievement', () => {
    const ids = new Set(ACHIEVEMENTS.map((a) => a.id));
    const used = [...all.matchAll(/achieve\('([a-z_]+)'\)/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(10);
    for (const u of used) expect(ids.has(u), u).toBe(true);
  });
  it('every say() speaker exists', () => {
    const used = new Set([...all.matchAll(/\bsay\('([a-z]+)',/g)].map((m) => m[1]));
    for (const u of used) expect(SPEAKERS[u], u).toBeDefined();
  });
  it('dialogue markup is balanced in every line', () => {
    const lines = [...all.matchAll(/say\('[a-z]+', '((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]);
    expect(lines.length).toBeGreaterThan(200);
    for (const l of lines) {
      const opens = (l.match(/\[(s|w|r|g|q)\]/g) ?? []).length;
      const closes = (l.match(/\[\/(s|w|r|g|q)\]/g) ?? []).length;
      expect(opens, l).toBe(closes);
    }
  });
  it('the canonical First Jeff menu offers only Jeff', () => {
    expect(all).toContain("['Jeff', 'Jeff', 'Jeff', 'Jeff']");
  });
});

describe('dialogue layout', () => {
  it('parses effects and pauses', () => {
    const g = parse('Hi[p] [s]NO[/s].');
    expect(g.map((x) => x.ch).join('')).toBe('Hi NO.');
    expect(g[1].pause).toBeGreaterThan(0.3);
    expect(g[3].fx).toContain('s');
  });
  it('wraps to width and paginates', () => {
    const text = 'Adam. God. Tree. Apple. Bird. Hand. Sky. Food. Stop. Up. Down. '.repeat(4);
    const pages = layout(parse(text), 200, 3);
    for (const p of pages) {
      expect(p.length).toBeLessThanOrEqual(3);
      for (const ln of p) expect(textWidth(ln.map((g) => g.ch).join('').trimEnd())).toBeLessThanOrEqual(200);
    }
    expect(pages.length).toBeGreaterThan(1);
  });
});

describe('music', () => {
  it('every song parses to real notes and loops cleanly', () => {
    for (const s of Object.values(SONGS)) {
      const lens = s.channels.map((c) => parseChannel(c.notes).length);
      const max = Math.max(...lens);
      for (const c of s.channels) {
        const p = parseChannel(c.notes);
        expect(max % p.length, `${s.id}/${c.inst} length ${p.length} vs ${max}`).toBe(0);
        for (const n of p.notes) if (!['kick', 'snare', 'hat', 'shaker'].includes(c.inst)) expect(n.freq, `${s.id} ${n.tok}`).toBeGreaterThan(20);
      }
    }
  });
  it('computes A4 = 440', () => { expect(noteFreq('A4')).toBeCloseTo(440); expect(noteFreq('C#5')).toBeCloseTo(554.37, 1); });
});

describe('chapters', () => {
  it('later chapters imply earlier progress', () => {
    expect(chapterFlags('exile').jeff).toBe(true);
    expect(chapterFlags('eve').namingDone).toBe(true);
    expect(CHAPTERS.filter((c) => !c.locked).every((c) => c.id === 'coldopen' || !!c.checkpoint)).toBe(true);
  });
});
