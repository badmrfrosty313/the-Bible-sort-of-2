// Fully synthesised audio: a small tracker-style sequencer plus procedural SFX.
// No external audio files — everything is original and redistributable.

export type Inst = 'lead' | 'square' | 'tri' | 'bass' | 'pluck' | 'pad' | 'flute' | 'organ' | 'bell' | 'kick' | 'snare' | 'hat' | 'shaker' | 'choir' | 'brass' | 'slap';

export interface Channel { inst: Inst; vol?: number; notes: string; oct?: number }
export interface Song { id: string; bpm: number; swing?: number; channels: Channel[]; loop?: boolean }

const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function noteFreq(tok: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(tok);
  if (!m) return 0;
  let n = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  const oct = parseInt(m[3], 10);
  const midi = (oct + 1) * 12 + n;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface ParsedNote { step: number; len: number; freq: number; tok: string }
export function parseChannel(s: string): { notes: ParsedNote[]; length: number } {
  const toks = s.replace(/\|/g, ' ').trim().split(/\s+/).filter(Boolean);
  const notes: ParsedNote[] = [];
  toks.forEach((t, i) => {
    if (t === '.' || t === '-') {
      if (t === '-' && notes.length && notes[notes.length - 1].step + notes[notes.length - 1].len === i) notes[notes.length - 1].len++;
      return;
    }
    // chords: C4+E4+G4
    for (const part of t.split('+')) notes.push({ step: i, len: 1, freq: noteFreq(part), tok: part });
  });
  // merge sustain for chord members
  const byStep = new Map<number, ParsedNote[]>();
  for (const n of notes) { const a = byStep.get(n.step) ?? []; a.push(n); byStep.set(n.step, a); }
  for (const [, group] of byStep) { const L = Math.max(...group.map((g) => g.len)); group.forEach((g) => (g.len = L)); }
  return { notes, length: toks.length };
}

export class Audio {
  ctx: AudioContext | null = null;
  master!: GainNode;
  musicBus!: GainNode;
  sfxBus!: GainNode;
  voiceBus!: GainNode;
  reverb!: ConvolverNode;
  reverbSend!: GainNode;
  vol = { master: 0.8, music: 0.6, sfx: 0.8, voice: 0.7 };
  private noiseBuf: AudioBuffer | null = null;
  private song: { def: Song; parsed: { ch: Channel; notes: ParsedNote[]; len: number }[]; length: number; start: number; nextStep: number; gain: GainNode } | null = null;
  private fading: GainNode[] = [];
  currentSong = '';
  muted = false;

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC() as AudioContext;
    } catch { this.ctx = null; return; }
    const c = this.ctx!;
    this.master = c.createGain();
    this.master.connect(c.destination);
    this.musicBus = c.createGain(); this.musicBus.connect(this.master);
    this.sfxBus = c.createGain(); this.sfxBus.connect(this.master);
    this.voiceBus = c.createGain(); this.voiceBus.connect(this.master);
    this.reverb = c.createConvolver();
    this.reverb.buffer = this.impulse(1.8);
    this.reverbSend = c.createGain(); this.reverbSend.gain.value = 0.22;
    this.reverbSend.connect(this.reverb); this.reverb.connect(this.musicBus);
    const len = c.sampleRate;
    this.noiseBuf = c.createBuffer(1, len, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
    if (this.pendingSong) { const s = this.pendingSong; this.pendingSong = null; this.play(s); }
  }
  private pendingSong: Song | null = null;

  private impulse(sec: number) {
    const c = this.ctx!;
    const len = Math.floor(c.sampleRate * sec);
    const b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    return b;
  }

  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : this.vol.master, t, 0.02);
    this.musicBus.gain.setTargetAtTime(this.vol.music * 0.55, t, 0.02);
    this.sfxBus.gain.setTargetAtTime(this.vol.sfx * 0.7, t, 0.02);
    this.voiceBus.gain.setTargetAtTime(this.vol.voice * 0.5, t, 0.02);
  }

  // ---------- instruments ----------
  private env(g: GainNode, t: number, a: number, d: number, s: number, r: number, dur: number, peak: number) {
    const p = g.gain;
    p.setValueAtTime(0.0001, t);
    p.linearRampToValueAtTime(peak, t + a);
    p.linearRampToValueAtTime(peak * s, t + a + d);
    p.setValueAtTime(peak * s, t + Math.max(a + d, dur));
    p.exponentialRampToValueAtTime(0.0001, t + Math.max(a + d, dur) + r);
  }
  private osc(type: OscillatorType, f: number, t: number, end: number, dest: AudioNode, detune = 0) {
    const o = this.ctx!.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    o.connect(dest); o.start(t); o.stop(end + 0.05);
    return o;
  }
  private noise(t: number, dur: number, dest: AudioNode) {
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noiseBuf; s.connect(dest); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
    return s;
  }

  playNote(inst: Inst, f: number, t: number, dur: number, vol: number, dest: AudioNode) {
    const c = this.ctx!;
    const g = c.createGain();
    g.connect(dest);
    const send = (amt: number) => { const s = c.createGain(); s.gain.value = amt; g.connect(s); s.connect(this.reverbSend); };
    switch (inst) {
      case 'lead': {
        this.env(g, t, 0.01, 0.1, 0.6, 0.12, dur, vol * 0.18);
        const o = this.osc('square', f, t, t + dur + 0.2, g);
        const lfo = c.createOscillator(); lfo.frequency.value = 5.5; const lg = c.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.012, t + 0.25);
        lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 0.3); send(0.4); break;
      }
      case 'square': this.env(g, t, 0.005, 0.05, 0.5, 0.06, dur, vol * 0.13); this.osc('square', f, t, t + dur + 0.1, g); break;
      case 'tri': this.env(g, t, 0.005, 0.08, 0.7, 0.08, dur, vol * 0.35); this.osc('triangle', f, t, t + dur + 0.1, g); break;
      case 'bass': {
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(g);
        this.env(g, t, 0.005, 0.12, 0.55, 0.06, dur, vol * 0.32);
        this.osc('triangle', f, t, t + dur + 0.1, lp); this.osc('square', f, t, t + dur + 0.1, lp).detune.value = 3;
        break;
      }
      case 'slap': {
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(300, t + 0.2); lp.connect(g);
        this.env(g, t, 0.002, 0.15, 0.25, 0.05, dur, vol * 0.4); this.osc('sawtooth', f, t, t + dur + 0.1, lp); break;
      }
      case 'pluck': {
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(5000, t); lp.frequency.exponentialRampToValueAtTime(600, t + 0.3); lp.connect(g);
        this.env(g, t, 0.002, 0.25, 0.0, 0.2, Math.min(dur, 0.3), vol * 0.25);
        this.osc('sawtooth', f, t, t + 0.6, lp); this.osc('triangle', f * 2, t, t + 0.4, lp); send(0.5); break;
      }
      case 'bell': {
        this.env(g, t, 0.002, 0.6, 0.0, 0.6, 0.2, vol * 0.16);
        this.osc('sine', f, t, t + 1.4, g); this.osc('sine', f * 2.76, t, t + 0.6, g); this.osc('sine', f * 5.4, t, t + 0.3, g); send(0.9); break;
      }
      case 'pad': {
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1300; lp.connect(g);
        this.env(g, t, 0.35, 0.3, 0.8, 0.7, dur, vol * 0.07);
        this.osc('sawtooth', f, t, t + dur + 0.8, lp, -8); this.osc('sawtooth', f, t, t + dur + 0.8, lp, 8); send(1); break;
      }
      case 'choir': {
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.2; bp.connect(g);
        const bp2 = c.createBiquadFilter(); bp2.type = 'bandpass'; bp2.frequency.value = 2600; bp2.Q.value = 3; bp2.connect(g);
        this.env(g, t, 0.4, 0.2, 0.85, 0.9, dur, vol * 0.55);
        for (const d of [-12, 0, 11]) { this.osc('sawtooth', f, t, t + dur + 1, bp, d); this.osc('sawtooth', f, t, t + dur + 1, bp2, d * 0.5); }
        send(1.2); break;
      }
      case 'flute': {
        this.env(g, t, 0.06, 0.1, 0.8, 0.15, dur, vol * 0.22);
        const o = this.osc('sine', f, t, t + dur + 0.2, g); this.osc('triangle', f * 2, t, t + dur + 0.2, g).detune.value = 2;
        const lfo = c.createOscillator(); lfo.frequency.value = 5; const lg = c.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.01, t + 0.3);
        lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 0.3);
        const ng = c.createGain(); ng.gain.value = 0.02 * vol; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 4000; this.noise(t, 0.08, hp); hp.connect(ng); ng.connect(g);
        send(0.7); break;
      }
      case 'organ': {
        this.env(g, t, 0.02, 0.05, 0.9, 0.12, dur, vol * 0.08);
        for (const m of [1, 2, 3, 4]) this.osc('sine', f * m, t, t + dur + 0.2, g); send(0.8); break;
      }
      case 'brass': {
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(2600, t + 0.08); lp.frequency.linearRampToValueAtTime(1400, t + 0.3); lp.connect(g);
        this.env(g, t, 0.04, 0.1, 0.75, 0.12, dur, vol * 0.16);
        this.osc('sawtooth', f, t, t + dur + 0.2, lp, -5); this.osc('sawtooth', f, t, t + dur + 0.2, lp, 5); send(0.6); break;
      }
      case 'kick': {
        this.env(g, t, 0.001, 0.12, 0, 0.05, 0.05, vol * 0.7);
        const o = this.osc('sine', 150, t, t + 0.25, g); o.frequency.exponentialRampToValueAtTime(40, t + 0.15); break;
      }
      case 'snare': {
        const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500; hp.connect(g);
        this.env(g, t, 0.001, 0.12, 0, 0.05, 0.05, vol * 0.3); this.noise(t, 0.2, hp);
        const o = this.osc('triangle', 220, t, t + 0.08, g); o.frequency.exponentialRampToValueAtTime(120, t + 0.08); send(0.3); break;
      }
      case 'hat': {
        const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000; hp.connect(g);
        this.env(g, t, 0.001, 0.03, 0, 0.02, 0.02, vol * 0.18); this.noise(t, 0.06, hp); break;
      }
      case 'shaker': {
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 5000; bp.connect(g);
        this.env(g, t, 0.01, 0.04, 0, 0.03, 0.03, vol * 0.14); this.noise(t, 0.08, bp); break;
      }
    }
  }

  // ---------- music ----------
  play(def: Song | null, fade = 0.6) {
    if (!def) { this.pendingSong = null; this.stopMusic(fade); return; }
    if (this.currentSong === def.id && (this.song || !this.ctx)) return;
    if (!this.ctx) { this.pendingSong = def; this.currentSong = def.id; return; }
    this.stopMusic(fade);
    this.currentSong = def.id;
    const c = this.ctx;
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, c.currentTime);
    gain.gain.linearRampToValueAtTime(1, c.currentTime + Math.max(0.05, fade));
    gain.connect(this.musicBus);
    const parsed = def.channels.map((ch) => ({ ch, ...parseChannel(ch.notes) }));
    const length = Math.max(...parsed.map((p) => p.length));
    this.song = { def, parsed: parsed.map((p) => ({ ch: p.ch, notes: p.notes, len: Math.max(1, p.length) })), length, start: c.currentTime + 0.08, nextStep: 0, gain };
  }
  stopMusic(fade = 0.6) {
    if (!this.ctx || !this.song) { this.song = null; this.currentSong = ''; return; }
    const g = this.song.gain;
    const t = this.ctx.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(0.0001, t + Math.max(0.05, fade));
    setTimeout(() => g.disconnect(), (fade + 2) * 1000);
    this.song = null;
    this.currentSong = '';
  }
  /** Called every frame: schedules notes ~0.25s ahead. */
  tick() {
    const s = this.song;
    if (!this.ctx || !s) return;
    const stepDur = 60 / s.def.bpm / 4;
    const horizon = this.ctx.currentTime + 0.25;
    while (true) {
      const loopIdx = Math.floor(s.nextStep / s.length);
      const local = s.nextStep % s.length;
      if (loopIdx > 0 && s.def.loop === false) { this.song = null; return; }
      let t = s.start + s.nextStep * stepDur;
      if (s.def.swing && local % 2 === 1) t += stepDur * s.def.swing;
      if (t > horizon) break;
      for (const p of s.parsed)
        for (const n of p.notes)
          if (n.step === s.nextStep % p.len && (n.freq || ['kick', 'snare', 'hat', 'shaker'].includes(p.ch.inst)))
            this.playNote(p.ch.inst, n.freq * Math.pow(2, p.ch.oct ?? 0), t, n.len * stepDur * 0.95, p.ch.vol ?? 1, s.gain);
      s.nextStep++;
    }
  }

  // ---------- sfx ----------
  sfx(name: string, opt: { pitch?: number; vol?: number } = {}) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime, d = this.sfxBus;
    const p = opt.pitch ?? 1, v = opt.vol ?? 1;
    const g = c.createGain(); g.connect(d);
    const quick = (type: OscillatorType, f0: number, f1: number, dur: number, peak: number) => {
      const gg = c.createGain(); gg.connect(g);
      gg.gain.setValueAtTime(peak * v, t); gg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const o = this.osc(type, f0 * p, t, t + dur, gg); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * p), t + dur);
    };
    const noiseBurst = (f: number, q: number, dur: number, peak: number, type: BiquadFilterType = 'bandpass', at = 0) => {
      const bp = c.createBiquadFilter(); bp.type = type; bp.frequency.value = f; bp.Q.value = q;
      const gg = c.createGain(); gg.gain.setValueAtTime(peak * v, t + at); gg.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
      bp.connect(gg); gg.connect(g); this.noise(t + at, dur, bp);
    };
    switch (name) {
      case 'cursor': quick('square', 880, 990, 0.05, 0.12); break;
      case 'select': quick('square', 660, 1320, 0.09, 0.14); break;
      case 'back': quick('square', 600, 300, 0.09, 0.12); break;
      case 'deny': quick('square', 160, 120, 0.15, 0.15); break;
      case 'step': noiseBurst(900 + Math.random() * 300, 1.5, 0.05, 0.08); break;
      case 'grass': noiseBurst(3000, 0.8, 0.12, 0.06); break;
      case 'thud': quick('sine', 120, 40, 0.25, 0.6); noiseBurst(400, 1, 0.15, 0.3, 'lowpass'); break;
      case 'crash': for (let i = 0; i < 6; i++) noiseBurst(600 + Math.random() * 2000, 2, 0.12, 0.25, 'bandpass', i * 0.07); quick('sine', 90, 35, 0.4, 0.5); break;
      case 'rustle': for (let i = 0; i < 4; i++) noiseBurst(2500 + Math.random() * 2000, 1, 0.08, 0.08, 'bandpass', i * 0.06); break;
      case 'snap': noiseBurst(2000, 3, 0.04, 0.4); quick('square', 300, 100, 0.04, 0.1); break;
      case 'splash': noiseBurst(1200, 0.7, 0.4, 0.25); break;
      case 'pickup': { [0, 0.06, 0.12].forEach((dt, i) => { const gg = c.createGain(); gg.connect(g); gg.gain.setValueAtTime(0.12 * v, t + dt); gg.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.12); this.osc('square', [660, 880, 1320][i] * p, t + dt, t + dt + 0.12, gg); }); break; }
      case 'achievement': {
        const notes = [523, 659, 784, 1047, 1319];
        notes.forEach((f, i) => { const gg = c.createGain(); gg.connect(g); const tt = t + i * 0.08; gg.gain.setValueAtTime(0.0001, tt); gg.gain.linearRampToValueAtTime(0.14 * v, tt + 0.01); gg.gain.exponentialRampToValueAtTime(0.0001, tt + 0.5); this.osc('square', f, tt, tt + 0.5, gg); this.osc('triangle', f * 2, tt, tt + 0.5, gg); });
        break;
      }
      case 'moo': {
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(1100, t + 0.4); lp.frequency.linearRampToValueAtTime(500, t + 1.1); lp.connect(g);
        const gg = c.createGain(); gg.gain.setValueAtTime(0.0001, t); gg.gain.linearRampToValueAtTime(0.4 * v, t + 0.15); gg.gain.linearRampToValueAtTime(0.0001, t + 1.2); gg.connect(lp);
        const o = this.osc('sawtooth', 110 * p, t, t + 1.2, gg); o.frequency.linearRampToValueAtTime(140 * p, t + 0.4); o.frequency.linearRampToValueAtTime(95 * p, t + 1.2);
        g.gain.value = 1; break;
      }
      case 'roar': {
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(g);
        const gg = c.createGain(); gg.gain.setValueAtTime(0.0001, t); gg.gain.linearRampToValueAtTime(0.6 * v, t + 0.1); gg.gain.linearRampToValueAtTime(0.0001, t + 1.3); gg.connect(lp);
        const o = this.osc('sawtooth', 90 * p, t, t + 1.3, gg); o.frequency.linearRampToValueAtTime(140 * p, t + 0.3); o.frequency.linearRampToValueAtTime(60 * p, t + 1.3);
        const ng = c.createGain(); ng.gain.setValueAtTime(0.5 * v, t); ng.gain.linearRampToValueAtTime(0.0001, t + 1.2); ng.connect(lp); this.noise(t, 1.3, ng);
        const lfo = c.createOscillator(); lfo.frequency.value = 30; const lg = c.createGain(); lg.gain.value = 0.3; lfo.connect(lg); lg.connect(gg.gain); lfo.start(t); lfo.stop(t + 1.3);
        break;
      }
      case 'growl': {
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; lp.connect(g);
        const gg = c.createGain(); gg.gain.setValueAtTime(0.0001, t); gg.gain.linearRampToValueAtTime(0.35 * v, t + 0.1); gg.gain.linearRampToValueAtTime(0.0001, t + 0.8); gg.connect(lp);
        this.osc('sawtooth', 70 * p, t, t + 0.8, gg);
        const lfo = c.createOscillator(); lfo.frequency.value = 22; const lg = c.createGain(); lg.gain.value = 0.25; lfo.connect(lg); lg.connect(gg.gain); lfo.start(t); lfo.stop(t + 0.8); break;
      }
      case 'trumpet': {
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(800, t); lp.frequency.linearRampToValueAtTime(3000, t + 0.2); lp.connect(g);
        const gg = c.createGain(); gg.gain.setValueAtTime(0.0001, t); gg.gain.linearRampToValueAtTime(0.3 * v, t + 0.06); gg.gain.linearRampToValueAtTime(0.2 * v, t + 0.7); gg.gain.linearRampToValueAtTime(0.0001, t + 0.9); gg.connect(lp);
        const o = this.osc('sawtooth', 300 * p, t, t + 0.9, gg); o.frequency.linearRampToValueAtTime(520 * p, t + 0.15); o.frequency.linearRampToValueAtTime(480 * p, t + 0.9);
        const o2 = this.osc('square', 302 * p, t, t + 0.9, gg); o2.frequency.linearRampToValueAtTime(525 * p, t + 0.15); break;
      }
      case 'screech': {
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2800; bp.Q.value = 2; bp.connect(g);
        const gg = c.createGain(); gg.gain.setValueAtTime(0.0001, t); gg.gain.linearRampToValueAtTime(0.5 * v, t + 0.03); gg.gain.linearRampToValueAtTime(0.0001, t + 0.6); gg.connect(bp);
        const o = this.osc('sawtooth', 2200 * p, t, t + 0.6, gg); o.frequency.linearRampToValueAtTime(3000 * p, t + 0.1); o.frequency.linearRampToValueAtTime(1600 * p, t + 0.6);
        const lfo = c.createOscillator(); lfo.frequency.value = 40; const lg = c.createGain(); lg.gain.value = 300; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + 0.6); break;
      }
      case 'hiss': noiseBurst(5000, 2, 0.6, 0.18); break;
      case 'chirp': quick('sine', 2400, 3600, 0.08, 0.08); quick('sine', 3000, 4000, 0.06, 0.05); break;
      case 'ribbit': for (let i = 0; i < 2; i++) { const gg = c.createGain(); gg.connect(g); const tt = t + i * 0.12; gg.gain.setValueAtTime(0.2 * v, tt); gg.gain.exponentialRampToValueAtTime(0.0001, tt + 0.09); this.osc('square', 180 * p, tt, tt + 0.09, gg).frequency.exponentialRampToValueAtTime(300 * p, tt + 0.09); } break;
      case 'quack': { const lp = c.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = 1200; lp.Q.value = 3; lp.connect(g); const gg = c.createGain(); gg.gain.setValueAtTime(0.3 * v, t); gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); gg.connect(lp); this.osc('sawtooth', 420 * p, t, t + 0.2, gg).frequency.linearRampToValueAtTime(320 * p, t + 0.18); break; }
      case 'sparkle': for (let i = 0; i < 6; i++) { const gg = c.createGain(); gg.connect(g); const tt = t + i * 0.05; gg.gain.setValueAtTime(0.06 * v, tt); gg.gain.exponentialRampToValueAtTime(0.0001, tt + 0.3); this.osc('sine', (1500 + Math.random() * 2500) * p, tt, tt + 0.3, gg); } break;
      case 'whoosh': noiseBurst(800, 0.6, 0.45, 0.25); break;
      case 'boom': quick('sine', 80, 25, 1.4, 0.9); noiseBurst(200, 0.5, 1.2, 0.6, 'lowpass'); break;
      case 'thunder': for (let i = 0; i < 5; i++) noiseBurst(150 + Math.random() * 200, 0.4, 0.9, 0.5, 'lowpass', i * 0.12); quick('sine', 60, 25, 2, 0.6); break;
      case 'chomp': noiseBurst(1500, 1.5, 0.07, 0.45); noiseBurst(1100, 1.5, 0.07, 0.35, 'bandpass', 0.13); break;
      case 'ding': { const gg = c.createGain(); gg.connect(g); gg.gain.setValueAtTime(0.2 * v, t); gg.gain.exponentialRampToValueAtTime(0.0001, t + 1.2); this.osc('sine', 1568 * p, t, t + 1.2, gg); this.osc('sine', 3136 * p, t, t + 0.5, gg); break; }
      case 'rimshot': noiseBurst(2500, 1, 0.08, 0.4, 'highpass'); { const gg = c.createGain(); gg.connect(g); gg.gain.setValueAtTime(0.25, t + 0.2); gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.9); this.osc('triangle', 300, t + 0.2, t + 0.9, gg); } noiseBurst(6000, 0.5, 0.6, 0.15, 'highpass', 0.2); break;
      case 'sip': noiseBurst(3200, 4, 0.25, 0.08); break;
      case 'curtain': noiseBurst(400, 0.4, 1.4, 0.18, 'lowpass'); break;
      case 'applause': for (let i = 0; i < 60; i++) noiseBurst(1500 + Math.random() * 3000, 3, 0.04, 0.05 + Math.random() * 0.05, 'bandpass', Math.random() * 2.2); break;
      case 'gasp': for (let i = 0; i < 12; i++) noiseBurst(1800 + Math.random() * 1000, 2, 0.4, 0.04, 'bandpass', Math.random() * 0.15); break;
      case 'buzz': quick('sawtooth', 110, 105, 0.5, 0.2); break;
      case 'pop': quick('sine', 400, 1200, 0.07, 0.2); break;
      case 'bonk': quick('square', 420, 140, 0.12, 0.2); quick('sine', 900, 500, 0.1, 0.15); break;
      case 'zap': quick('sawtooth', 1600, 80, 0.3, 0.2); break;
      case 'light': quick('sine', 220, 880, 0.6, 0.2); break;
      case 'drumroll': for (let i = 0; i < 24; i++) noiseBurst(1800, 1, 0.05, 0.08 + i * 0.006, 'highpass', i * 0.045); break;
    }
  }
  /** Character voice blip (Undertale-style). */
  blip(pitch: number, wave: OscillatorType = 'square', vol = 1) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    const g = c.createGain(); g.connect(this.voiceBus);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.09 * vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    const f = pitch * (0.94 + Math.random() * 0.12);
    this.osc(wave, f, t, t + 0.07, g);
  }
}
