// Original soundtrack, written as tracker patterns (16th-note steps).
import type { Song } from '../engine/audio';

const rep = (s: string, n: number) => Array(n).fill(s.trim()).join(' ');
/** Arpeggiate chords: each chord lasts `len` steps; pattern holds chord-tone indices (or '.'). */
function arp(chords: string[], pattern: (number | '.')[], len = 16): string {
  const out: string[] = [];
  for (const ch of chords) {
    const notes = ch.split(' ');
    for (let i = 0; i < len; i++) {
      const p = pattern[i % pattern.length];
      out.push(p === '.' ? '.' : notes[p % notes.length]);
    }
  }
  return out.join(' ');
}
/** Drum line from a compact string: x = hit, . = rest */
function hits(s: string, n = 1): string {
  return rep(s.replace(/\s/g, '').split('').map((c) => (c === 'x' ? 'C4' : '.')).join(' '), n);
}
/** Melody: notes separated by spaces; a trailing _N holds for N steps. */
function mel(s: string): string {
  const out: string[] = [];
  for (const tok of s.trim().split(/\s+/)) {
    const [n, l] = tok.split('_');
    const len = l ? parseInt(l, 10) : 1;
    out.push(n === 'r' ? '.' : n);
    for (let i = 1; i < len; i++) out.push(n === 'r' ? '.' : '-');
  }
  return out.join(' ');
}
const pad = (chords: string[], len = 16) => chords.map((c) => [c.split(' ').join('+'), ...Array(len - 1).fill('-')].join(' ')).join(' ');

// ---------------------------------------------------------------- Beach (Day 7): lazy bossa
const beachChords = ['F3 A3 C4 E4', 'E3 G3 B3 D4', 'D3 F3 A3 C4', 'G3 B3 D4 F4'];
export const BEACH: Song = {
  id: 'beach', bpm: 88, swing: 0.18,
  channels: [
    { inst: 'pluck', vol: 0.7, notes: arp(beachChords, ['.', 0, 2, '.', 1, 3, '.', 2, '.', 0, 2, '.', 3, '.', 1, '.']) },
    { inst: 'bass', vol: 0.8, notes: mel('F2_3 r C3_3 r_2 F2_2 r C3_2 r_2 E2_3 r B2_3 r_2 E2_2 r B2_2 r_2 D2_3 r A2_3 r_2 D2_2 r A2_2 r_2 G2_3 r D3_3 r_2 G2_2 r D3_2 r_2') },
    { inst: 'shaker', vol: 0.6, notes: hits('x.xx x.xx x.xx x.xx', 4) },
    { inst: 'kick', vol: 0.35, notes: hits('x... ...x x... ....', 4) },
    { inst: 'flute', vol: 0.5, notes: mel('r_16 r_8 A4_2 G4_2 F4_2 E4_2 D4_8 r_8 r_16 r_8 C5_2 B4_2 A4_2 G4_2 A4_12 r_4 r_16 r_16') },
  ],
};

// ---------------------------------------------------------------- Title: warmer, with lead
export const TITLE: Song = {
  id: 'title', bpm: 96, swing: 0.15,
  channels: [
    { inst: 'pluck', vol: 0.6, notes: arp(['C3 E3 G3 B3', 'A2 C3 E3 G3', 'F2 A2 C3 E3', 'G2 B2 D3 F3'], [0, 2, 1, 3, 2, 1, 3, 2], 16) },
    { inst: 'bass', vol: 0.8, notes: mel('C2_4 G2_4 C3_4 G2_4 A1_4 E2_4 A2_4 E2_4 F1_4 C2_4 F2_4 C2_4 G1_4 D2_4 G2_2 B2_2 D3_4') },
    { inst: 'lead', vol: 0.55, notes: mel('E5_4 D5_2 C5_2 G4_6 r_2 A4_2 C5_2 E5_4 D5_6 r_2 C5_2 A4_2 F4_6 r_2 G4_2 B4_2 D5_4 C5_2 B4_2 G4_4 r_4') },
    { inst: 'shaker', vol: 0.5, notes: hits('x.x. x.xx x.x. x.xx', 4) },
    { inst: 'kick', vol: 0.4, notes: hits('x... ..x. x... ....', 4) },
    { inst: 'snare', vol: 0.2, notes: hits('.... x... .... x...', 4) },
  ],
};

// ---------------------------------------------------------------- Theater overture: brass + organ
export const THEATER: Song = {
  id: 'theater', bpm: 104,
  channels: [
    { inst: 'organ', vol: 0.6, notes: pad(['C3 G3 C4 E4', 'F3 A3 C4 F4', 'G3 B3 D4 G4', 'C3 G3 C4 E4']) },
    { inst: 'brass', vol: 0.7, notes: mel('G4_2 G4_1 r_1 C5_6 r_2 E5_2 D5_2 C5_4 A4_2 C5_2 F5_6 r_2 E5_2 D5_2 B4_6 r_2 D5_2 B4_2 G4_4 C5_8 C5_4') },
    { inst: 'tri', vol: 0.7, notes: mel('C2_4 G2_4 C2_4 G2_4 F2_4 C3_4 F2_4 C3_4 G2_4 D3_4 G2_4 D3_4 C2_4 G2_4 C3_8') },
    { inst: 'snare', vol: 0.25, notes: hits('.... .... .... x.xx', 4) },
    { inst: 'kick', vol: 0.4, notes: hits('x... x... x... x...', 4) },
  ],
};

// ---------------------------------------------------------------- Creation: choir & bells, awe
export const CREATION: Song = {
  id: 'creation', bpm: 66,
  channels: [
    { inst: 'choir', vol: 0.6, notes: pad(['D3 A3 D4 F#4', 'B2 F#3 B3 D4', 'G2 D3 G3 B3', 'A2 E3 A3 C#4']) },
    { inst: 'bell', vol: 0.6, notes: arp(['D5 F#5 A5', 'B4 D5 F#5', 'G4 B4 D5', 'A4 C#5 E5'], [0, '.', '.', 1, '.', '.', 2, '.', '.', 1, '.', '.', 0, '.', '.', '.']) },
    { inst: 'tri', vol: 0.5, notes: mel('D2_16 B1_16 G1_16 A1_16') },
  ],
};

// ---------------------------------------------------------------- Eden: pastoral, curious
const edenChords = ['G3 B3 D4', 'E3 G3 B3', 'C3 E3 G3', 'D3 F#3 A3', 'G3 B3 D4', 'B2 D3 F#3', 'C3 E3 G3', 'D3 F#3 A3 C4'];
export const EDEN: Song = {
  id: 'eden', bpm: 100,
  channels: [
    { inst: 'pluck', vol: 0.5, notes: arp(edenChords, [0, 1, 2, 1, 0, 1, 2, 1]) },
    { inst: 'bass', vol: 0.7, notes: mel('G2_6 D3_2 G2_8 E2_6 B2_2 E2_8 C2_6 G2_2 C2_8 D2_6 A2_2 D2_4 F#2_4 G2_6 D3_2 G2_8 B1_6 F#2_2 B1_8 C2_6 G2_2 C2_8 D2_4 A2_4 D3_4 C3_4') },
    { inst: 'flute', vol: 0.55, notes: mel('D5_4 B4_2 G4_2 A4_4 B4_4 G4_6 r_2 E4_4 G4_4 E5_4 D5_2 C5_2 B4_4 G4_4 A4_8 r_8 D5_4 B4_2 G4_2 A4_4 B4_4 D5_6 r_2 F#5_4 E5_4 E5_4 D5_2 C5_2 B4_4 A4_4 G4_8 r_8') },
    { inst: 'shaker', vol: 0.35, notes: hits('x.x. x.x. x.x. x.x.', 8) },
    { inst: 'kick', vol: 0.25, notes: hits('x... .... x... ....', 8) },
  ],
};

// ---------------------------------------------------------------- Naming quest: bouncy
export const NAMING: Song = {
  id: 'naming', bpm: 126,
  channels: [
    { inst: 'square', vol: 0.5, notes: arp(['C4 E4 G4', 'A3 C4 E4', 'F3 A3 C4', 'G3 B3 D4'], [0, 1, 2, 1, 0, 2, 1, 2], 16) },
    { inst: 'bass', vol: 0.8, notes: mel('C2_2 r_2 C3_2 r_2 C2_2 r_2 G2_2 r_2 A1_2 r_2 A2_2 r_2 A1_2 r_2 E2_2 r_2 F1_2 r_2 F2_2 r_2 F1_2 r_2 C2_2 r_2 G1_2 r_2 G2_2 r_2 B1_2 r_2 D2_2 r_2') },
    { inst: 'lead', vol: 0.45, notes: mel('G4_2 C5_2 E5_2 G5_2 E5_4 C5_4 A4_2 C5_2 E5_4 C5_8 F4_2 A4_2 C5_2 F5_2 E5_4 C5_4 D5_4 B4_4 G4_8') },
    { inst: 'kick', vol: 0.5, notes: hits('x... x... x... x...', 4) },
    { inst: 'snare', vol: 0.3, notes: hits('.... x... .... x..x', 4) },
    { inst: 'hat', vol: 0.4, notes: hits('..x. ..x. ..x. ..x.', 4) },
  ],
};

// ---------------------------------------------------------------- Serpent: sneaky lounge jazz
export const SERPENT: Song = {
  id: 'serpent', bpm: 108, swing: 0.33,
  channels: [
    { inst: 'slap', vol: 0.8, notes: mel('D2_4 F2_4 G2_4 G#2_4 A2_4 C3_4 D3_4 A2_4 G2_4 F2_4 E2_4 C#2_4 D2_4 A1_4 D2_8') },
    { inst: 'pluck', vol: 0.4, notes: arp(['D3 F3 A3 C4', 'D3 F3 A3 C4', 'G2 B2 F3 A3', 'A2 C#3 G3 Bb3'], ['.', '.', 0, '.', '.', '.', 2, 3, '.', '.', '.', '.', '.', 1, '.', '.']) },
    { inst: 'hat', vol: 0.45, notes: hits('x.xx x.xx x.xx x.xx', 4) },
    { inst: 'kick', vol: 0.3, notes: hits('x... .... ..x. ....', 4) },
    { inst: 'flute', vol: 0.4, notes: mel('r_4 A4_2 C5_2 D5_2 F5_6 E5_2 D5_2 C5_2 A4_6 r_8 G4_2 Bb4_2 D5_4 C#5_4 r_4 A4_8 r_4') },
  ],
};

// ---------------------------------------------------------------- The Fall: somber
export const FALL: Song = {
  id: 'fall', bpm: 58,
  channels: [
    { inst: 'pad', vol: 0.8, notes: pad(['A2 E3 A3 C4', 'F2 C3 F3 A3', 'D3 F3 A3', 'E2 B2 E3 G#3']) },
    { inst: 'bell', vol: 0.4, notes: mel('E5_6 C5_2 B4_8 A4_6 C5_2 F4_8 D5_6 C5_2 A4_8 B4_8 G#4_8') },
  ],
};

// ---------------------------------------------------------------- Credits / curtain call
export const CREDITS: Song = {
  id: 'credits', bpm: 112,
  channels: [
    { inst: 'pluck', vol: 0.5, notes: arp(edenChords, [0, 1, 2, 1, 0, 2, 1, 2]) },
    { inst: 'bass', vol: 0.8, notes: mel('G2_4 D3_4 G2_4 D3_4 E2_4 B2_4 E2_4 B2_4 C2_4 G2_4 C2_4 G2_4 D2_4 A2_4 D2_4 F#2_4 G2_4 D3_4 G2_4 D3_4 B1_4 F#2_4 B1_4 F#2_4 C2_4 G2_4 C2_4 G2_4 D2_4 A2_4 D3_4 C3_4') },
    { inst: 'brass', vol: 0.5, notes: mel('D5_4 B4_2 G4_2 A4_4 B4_4 G4_6 r_2 E4_4 G4_4 E5_4 D5_2 C5_2 B4_4 G4_4 A4_8 r_8 D5_4 B4_2 G4_2 A4_4 B4_4 D5_6 r_2 F#5_4 E5_4 E5_4 D5_2 C5_2 B4_4 A4_4 G4_8 r_8') },
    { inst: 'kick', vol: 0.45, notes: hits('x... x... x... x...', 8) },
    { inst: 'snare', vol: 0.28, notes: hits('.... x... .... x...', 8) },
    { inst: 'shaker', vol: 0.35, notes: hits('x.x. x.x. x.x. x.x.', 8) },
  ],
};

// ---------------------------------------------------------------- Cherub / exile: solemn fanfare
export const EXILE: Song = {
  id: 'exile', bpm: 72,
  channels: [
    { inst: 'organ', vol: 0.6, notes: pad(['A2 E3 A3 C4', 'G2 D3 G3 B3', 'F2 C3 F3 A3', 'E2 B2 E3 G#3']) },
    { inst: 'brass', vol: 0.45, notes: mel('A4_6 B4_2 C5_8 B4_6 A4_2 G4_8 A4_4 C5_4 F5_8 E5_16') },
    { inst: 'tri', vol: 0.6, notes: mel('A1_16 G1_16 F1_16 E1_16') },
  ],
};

export const SONGS = { BEACH, TITLE, THEATER, CREATION, EDEN, NAMING, SERPENT, FALL, CREDITS, EXILE };
