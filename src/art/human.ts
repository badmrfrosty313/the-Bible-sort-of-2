// Procedural human rig. Every frame of Adam, Eve and God is drawn from the same
// skeleton + part functions, so identity stays consistent across all animations.

import { PixelCanvas, hex, shade, mix, RGBA } from '../engine/gfx';

export type Dir = 'down' | 'up' | 'side';
export type Coverage = 'mosaic' | 'censor' | 'leaves' | 'robe' | 'tunic';
export type Action =
  | 'none' | 'point' | 'thumbsup' | 'armsup' | 'crouch' | 'sit' | 'hold' | 'cover' | 'shrug'
  | 'wave' | 'facepalm' | 'sip' | 'eat' | 'hands' | 'kneel' | 'stare-hand' | 'chair' | 'chair-sip' | 'lie';
export type Eyes = 'open' | 'closed' | 'wide' | 'happy' | 'tired' | 'angry' | 'sad' | 'side';
export type Mouth = 'closed' | 'open' | 'smile' | 'frown' | 'o' | 'grin';

export interface HumanSpec {
  id: string;
  skin: string;
  hair: string;
  hairStyle: 'adam' | 'eve' | 'god';
  beard?: string;
  coverage: Coverage;
  robe?: string;
  sash?: string;
  trim?: string;
  tall?: number; // extra px of height
  eye?: string;
}

export interface Pose {
  dir: Dir;
  phase: number; // walk phase radians
  walking: boolean;
  breathe: number; // 0..1 idle breathing
  eyes: Eyes;
  mouth: Mouth;
  action: Action;
  hairSway: number; // -1..1 secondary motion
  look?: number; // side-eye in front view: -1 left, 1 right
  holdColor?: string;
}

export const SPR_W = 32;
export const SPR_H = 48;
const OUTLINE = hex('#22142c');

interface Pal {
  skin: RGBA; skinD: RGBA; skinL: RGBA;
  hair: RGBA; hairD: RGBA; hairL: RGBA;
  beard: RGBA; beardD: RGBA;
  robe: RGBA; robeD: RGBA; robeL: RGBA;
  sash: RGBA; sashD: RGBA; trim: RGBA;
  eye: RGBA;
}
function pal(s: HumanSpec): Pal {
  const skin = hex(s.skin), hair = hex(s.hair), robe = hex(s.robe ?? '#efe4cc'), sash = hex(s.sash ?? '#b8322c');
  const beard = hex(s.beard ?? s.hair);
  return {
    skin, skinD: shade(skin, 0.28), skinL: shade(skin, -0.25),
    hair, hairD: shade(hair, 0.35), hairL: shade(hair, -0.3),
    beard, beardD: shade(beard, 0.3),
    robe, robeD: shade(robe, 0.25), robeL: shade(robe, -0.3),
    sash, sashD: shade(sash, 0.3), trim: hex(s.trim ?? '#e0b04a'),
    eye: hex(s.eye ?? '#2a1a30'),
  };
}

const LEAF = hex('#4f9a3a'), LEAF_D = hex('#2f6a2c'), LEAF_L = hex('#86c45a');

export function drawHuman(spec: HumanSpec, pose: Pose): PixelCanvas {
  const pc = new PixelCanvas(SPR_W, SPR_H);
  const p = pal(spec);
  const tall = spec.tall ?? 0;
  const cx = 16;
  const ground = 46;
  const isGod = spec.hairStyle === 'god';
  const crouch = pose.action === 'crouch' || pose.action === 'kneel';
  const chair = pose.action === 'chair' || pose.action === 'chair-sip';
  const sit = pose.action === 'sit' || chair;

  // ---------------- legs (side view uses real IK-ish stride) -------------
  const L1 = 7.5 + tall * 0.4, L2 = 7.5 + tall * 0.4;
  type Leg = { hip: [number, number]; knee: [number, number]; ankle: [number, number]; near: boolean };
  let hipY = ground - (L1 + L2) - 1;
  const legs: Leg[] = [];
  let bob = 0;

  if (pose.dir === 'side') {
    const A = pose.walking ? 0.55 : 0;
    const angles = [0, Math.PI].map((off) => {
      const ph = pose.phase + off;
      const th = A * Math.sin(ph);
      const bend = pose.walking ? 0.9 * Math.max(0, Math.cos(ph)) : 0;
      return { th, bend };
    });
    // compute ankle offsets
    const pts = angles.map(({ th, bend }) => {
      const kx = Math.sin(th) * L1, ky = Math.cos(th) * L1;
      const ax = kx + Math.sin(th - bend) * L2, ay = ky + Math.cos(th - bend) * L2;
      return { kx, ky, ax, ay };
    });
    const maxAy = Math.max(pts[0].ay, pts[1].ay);
    hipY = ground - 1 - maxAy;
    if (crouch) hipY += 5;
    if (sit) hipY = chair ? ground - 10 : ground - 4;
    pts.forEach((q, i) => {
      if (sit) {
        if (chair) legs.push({ hip: [cx, hipY], knee: [cx + 7, hipY - 1 - i], ankle: [cx + 9 + i * 2, ground - 1], near: i === 0 });
        else legs.push({ hip: [cx, hipY], knee: [cx + 6, hipY - 2], ankle: [cx + 11, hipY + 1], near: i === 0 });
      } else if (crouch) {
        legs.push({ hip: [cx, hipY], knee: [cx + 5, hipY - 1 + i], ankle: [cx + 2 - i * 2, ground - 1], near: i === 0 });
      } else legs.push({ hip: [cx, hipY], knee: [cx + q.kx, hipY + q.ky], ankle: [cx + q.ax, hipY + q.ay], near: i === 0 });
    });
  } else {
    const lift = (ph: number) => (pose.walking ? Math.max(0, Math.sin(ph)) * 3.2 : 0);
    bob = pose.walking ? -Math.round(Math.abs(Math.sin(pose.phase)) * 1.4) : 0;
    const off = [-2.5, 2.5];
    if (crouch) hipY += 5;
    if (sit) hipY = ground - 6;
    off.forEach((dx, i) => {
      const lf = lift(pose.phase + i * Math.PI);
      const hx = cx + dx;
      if (sit) legs.push({ hip: [hx, hipY], knee: [hx + dx * 0.6, hipY + 3], ankle: [hx + dx * 0.8, hipY + 6], near: true });
      else if (crouch) legs.push({ hip: [hx, hipY], knee: [hx + dx * 1.2, hipY + 4], ankle: [hx + dx * 0.6, ground - 1], near: true });
      else legs.push({ hip: [hx, hipY + bob], knee: [hx, hipY + bob + L1 - lf * 0.5], ankle: [hx + (pose.walking ? Math.cos(pose.phase + i * Math.PI) * 0.4 : 0), ground - 1 - lf], near: true });
    });
  }
  const bodyBob = (pose.dir === 'side' ? 0 : bob) + (pose.walking ? 0 : (pose.breathe > 0.5 ? 1 : 0) * 0);
  const breatheUp = !pose.walking && pose.breathe > 0.5 ? 0 : 0;
  void breatheUp;

  const breath = !pose.walking && pose.breathe > 0.5 && !sit ? 1 : 0; // inhale: chest and head rise 1px
  const sideBob = pose.dir === 'side' && pose.walking ? -Math.round(Math.abs(Math.cos(pose.phase)) * 1) : 0;
  const shoulderY = hipY - 10 - tall * 0.4 + bodyBob - breath + sideBob;
  const headCy = shoulderY - 6.5;

  const drawLeg = (lg: Leg, col: RGBA, colD: RGBA) => {
    pc.stroke(lg.hip[0], lg.hip[1], lg.knee[0], lg.knee[1], 1.6, col);
    pc.stroke(lg.knee[0], lg.knee[1], lg.ankle[0], lg.ankle[1], 1.4, col);
    // shading line on the back of leg
    pc.stroke(lg.knee[0] - 0.8, lg.knee[1], lg.ankle[0] - 0.8, lg.ankle[1] - 1, 0.5, colD);
    // foot
    const fy = Math.round(lg.ankle[1]);
    if (pose.dir === 'side') {
      const fx = Math.round(lg.ankle[0]);
      pc.rect(fx - 1, fy, 4, 2, isGod ? hex('#7a4a28') : colD);
      if (isGod) pc.rect(fx - 1, fy - 1, 3, 1, col);
    } else {
      const fx = Math.round(lg.ankle[0]);
      pc.rect(fx - 1, fy, 3, 2, isGod ? hex('#7a4a28') : colD);
      if (isGod) { pc.px(fx, fy, col); }
    }
  };

  // ---------------- arms ----------------
  type Arm = { sh: [number, number]; el: [number, number]; hand: [number, number]; near: boolean };
  const arms: Arm[] = [];
  const shY = shoulderY + 2;
  const swing = pose.walking ? 0.5 : 0;
  const AL1 = 5, AL2 = 5;
  const mkArm = (sx: number, ang: number, elbow: number, near: boolean, dir = 1): Arm => {
    const el: [number, number] = [sx + Math.sin(ang) * AL1 * dir, shY + Math.cos(ang) * AL1];
    const a2 = ang + elbow;
    const hand: [number, number] = [el[0] + Math.sin(a2) * AL2 * dir, el[1] + Math.cos(a2) * AL2];
    return { sh: [sx, shY], el, hand, near };
  };
  if (pose.dir === 'side') {
    const sw = -swing * Math.sin(pose.phase);
    const act = pose.action;
    // near arm (i=0) swings opposite to near leg
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? sw : -sw;
      let ang = s, elbow = 0.25 + Math.max(0, s) * 0.6;
      if (act === 'point' && i === 0) { ang = 1.45; elbow = 0.05; }
      if (act === 'armsup') { ang = 2.7 - i * 0.2; elbow = 0.1; }
      if (act === 'hold' && i === 0) { ang = 2.6; elbow = 0.3; }
      if (act === 'wave' && i === 0) { ang = 2.4 + Math.sin(pose.phase * 3) * 0.3; elbow = 0.5; }
      if (act === 'thumbsup' && i === 0) { ang = 1.0; elbow = 1.4; }
      if (act === 'cover') { ang = 0.5; elbow = 1.6; }
      if (act === 'shrug') { ang = 0.6; elbow = 1.8; }
      if (act === 'facepalm' && i === 0) { ang = 0.5; elbow = 2.5; }
      if ((act === 'sip' || act === 'eat' || act === 'chair-sip') && i === 0) { ang = 0.6; elbow = 2.2; }
      if (act === 'chair' && i === 0) { ang = 0.9; elbow = 0.5; }
      if (act === 'chair' && i === 1) { ang = -0.6; elbow = 0.6; }
      if (act === 'stare-hand' && i === 0) { ang = 0.9; elbow = 1.6; }
      if (crouch) { ang = 0.9; elbow = 0.5; }
      arms.push(mkArm(cx + (i === 0 ? 0 : 1), ang, elbow, i === 0));
    }
  } else {
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1; // -1: screen-left
      const sw = swing * Math.sin(pose.phase + i * Math.PI);
      const sx = cx + side * 5 + (pose.walking ? Math.round(Math.sin(pose.phase)) * 0 : 0);
      let ang = 0.18, elbow = 0.05;
      let dir = side;
      const act = pose.action;
      // in front view, "swing" shortens arm (moving toward/away from camera)
      let shorten = Math.abs(sw) * 1.2;
      if (act === 'armsup') { ang = 2.6; elbow = 0.2; }
      if (act === 'point' && i === 1) { ang = 1.4; elbow = 0; }
      if (act === 'hold') { ang = 2.6; elbow = 0.4; }
      if (act === 'wave' && i === 1) { ang = 2.5 + Math.sin(pose.phase * 3) * 0.35; elbow = 0.4; }
      if (act === 'thumbsup' && i === 1) { ang = 0.8; elbow = 1.6; }
      if (act === 'cover') { ang = 0.4; elbow = -1.3; }
      if (act === 'shrug') { ang = 1.2; elbow = 1.4; }
      if (act === 'hands') { ang = 0.5; elbow = -0.9; }
      if (act === 'facepalm' && i === 1) { ang = 0.4; elbow = -2.4; }
      if ((act === 'sip' || act === 'eat') && i === 1) { ang = 0.4; elbow = -2.2; }
      if (act === 'stare-hand' && i === 1) { ang = 0.5; elbow = -1.9; }
      if (crouch) { ang = 0.4; elbow = -0.5; }
      if (sit) { ang = 0.3; elbow = -0.6; }
      const a = mkArm(sx, ang, elbow, true, dir);
      if (pose.walking && act === 'none') {
        // forward swing: hand rises and comes in front; back swing: hand drops slightly behind the hip
        const fwd = Math.sin(pose.phase + i * Math.PI);
        a.hand[1] -= Math.max(0, fwd) * 3.2 - Math.max(0, -fwd) * 0.6;
        a.hand[0] += side * (Math.max(0, fwd) * 0.6 + Math.max(0, -fwd) * 1.2);
        a.el[1] -= Math.max(0, fwd) * 1.0;
      }
      void shorten;
      arms.push(a);
    }
  }

  const armColor = isGod ? p.robe : p.skin;
  const armColorD = isGod ? p.robeD : p.skinD;
  const drawArm = (a: Arm, back: boolean) => {
    const c = back ? shade(armColor, 0.18) : armColor;
    const line = shade(armColor, 0.32);
    if (!back) {
      pc.stroke(a.sh[0], a.sh[1] + 1, a.el[0], a.el[1], (isGod ? 1.7 : 1.25) + 0.75, line);
      pc.stroke(a.el[0], a.el[1], a.hand[0], a.hand[1], (isGod ? 1.5 : 1.1) + 0.75, line);
      pc.disc(a.hand[0], a.hand[1], 2.0, line);
    }
    pc.stroke(a.sh[0], a.sh[1], a.el[0], a.el[1], isGod ? 1.7 : 1.25, c);
    pc.stroke(a.el[0], a.el[1], a.hand[0], a.hand[1], isGod ? 1.5 : 1.1, c);
    if (!back) pc.stroke(a.el[0] + 0.5, a.el[1] + 0.5, a.hand[0] + 0.5, a.hand[1] - 0.5, 0.4, armColorD);
    const hc = back ? p.skinD : p.skin;
    pc.disc(a.hand[0], a.hand[1], 1.3, hc);
  };

  // ---------------- torso ----------------
  const drawTorso = () => {
    const top = Math.round(shoulderY + 1), bot = Math.round(hipY + 1);
    if (isGod && sit && pose.dir === 'side') {
      const hemY = ground - 3;
      pc.poly([[cx - 4.5, top], [cx + 3.5, top], [cx + 4, hipY - 3], [cx + 10, hipY - 4], [cx + 11, hemY - 1], [cx + 7, hemY], [cx + 6, hipY + 1], [cx - 5, hipY + 1]], p.robe);
      pc.hline(cx - 4, cx + 12, hipY - 4, p.robeL);
      for (let y = top; y < hipY; y++) pc.px(cx + 3, y, p.robeD);
      pc.hline(cx - 5, cx + 8, hipY + 1, p.robeD);
      for (let y = hipY - 3; y <= hemY; y++) pc.px(cx + 10, y, p.robeD);
      pc.hline(cx + 7, cx + 11, hemY, p.trim);
      pc.rect(cx - 3, top, 4, 9, p.sash); pc.rect(cx, top, 1, 9, p.sashD);
      pc.rect(cx - 5, hipY - 3, 9, 1, p.trim);
      return;
    }
    if (isGod) {
      // full-length robe: trapezoid from shoulders to ankles with swaying hem
      const sway = pose.walking ? Math.sin(pose.phase * 2) * 1 : 0;
      const halfTop = pose.dir === 'side' ? 4.5 : 6.5;
      const halfBot = pose.dir === 'side' ? 6.5 : 8;
      const hemY = ground - 2;
      const pts: [number, number][] = [
        [cx - halfTop, top], [cx + halfTop, top],
        [cx + halfBot + sway, hemY], [cx - halfBot + sway, hemY],
      ];
      pc.poly(pts, p.robe);
      // fold shading
      for (let y = top; y <= hemY; y++) {
        const t = (y - top) / (hemY - top);
        const hw = halfTop + (halfBot - halfTop) * t;
        const xr = cx + hw + sway * t;
        pc.px(xr - 1, y, p.robeD);
        pc.px(xr - 2, y, p.robeD);
        if (pose.dir !== 'side') {
          const fx = cx + 1 + Math.round(Math.sin(y * 0.5 + (pose.walking ? pose.phase : 0)) * 0.6 + sway * t);
          if (y > hipY - 2) pc.px(fx, y, p.robeD);
        } else if (y > hipY - 3) pc.px(cx - 1 + Math.round(sway * t) + (Math.sin(pose.phase) > 0 ? 1 : 0), y, p.robeD);
        const xl = cx - hw + sway * t;
        if (y % 3 === 0) pc.px(xl + 1, y, p.robeL);
      }
      // gold trim at hem
      for (let x = Math.round(cx - halfBot + sway); x <= Math.round(cx + halfBot + sway); x++) pc.px(x, hemY, p.trim);
      for (let x = Math.round(cx - halfBot + sway) + 1; x <= Math.round(cx + halfBot + sway) - 1; x += 2) pc.px(x, hemY - 1, shade(p.trim, -0.2));
      // red sash over left shoulder
      if (pose.dir === 'down') {
        for (let i = 0; i < 13; i++) { for (let k = 0; k < 3; k++) pc.px(cx - 6 + i * 0.85 + k, top + i, k === 2 ? p.sashD : p.sash); }
      } else if (pose.dir === 'up') {
        for (let i = 0; i < 12; i++) { pc.px(cx + 3 - i * 0.7, top + i, p.sash); pc.px(cx + 2 - i * 0.7, top + i, p.sashD); }
      } else {
        pc.rect(cx - 3, top, 4, 12, p.sash); pc.rect(cx, top, 1, 12, p.sashD); pc.rect(cx - 4, top + 11, 6, 2, p.sashD);
      }
      // belt
      pc.rect(Math.round(cx - halfTop - 1), Math.round(hipY - 3), Math.round(halfTop * 2 + 2), 1, p.trim);
      return;
    }
    // bare torso (Adam/Eve)
    const half = pose.dir === 'side' ? 3.5 : 5;
    const waist = pose.dir === 'side' ? 3 : (spec.hairStyle === 'eve' ? 3.5 : 4);
    const pts: [number, number][] = [
      [cx - half, top + 1], [cx - half + 1, top], [cx + half - 1, top], [cx + half, top + 1],
      [cx + waist, bot - 3], [cx + waist + (spec.hairStyle === 'eve' ? 1 : 0.5), bot], [cx - waist - (spec.hairStyle === 'eve' ? 1 : 0.5), bot], [cx - waist, bot - 3],
    ];
    pc.poly(pts, p.skin);
    // shading: right side darker
    for (let y = top; y <= bot; y++) {
      for (let x = cx; x < cx + half + 2; x++) {
        if (pc.get(x, y) === p.skin && pc.get(x + 1, y) === 0) { pc.px(x, y, p.skinD); }
      }
    }
    if (pose.dir === 'down' && spec.hairStyle === 'adam') {
      // subtle pec/abdomen definition
      pc.px(cx - 2, top + 4, p.skinD); pc.px(cx + 1, top + 4, p.skinD);
      pc.px(cx, top + 7, p.skinD);
    }
    if (pose.dir !== 'up') pc.px(cx - half + 1, top + 1, p.skinL);
  };

  const drawCoverage = () => {
    if (isGod) return;
    const hipTop = Math.round(hipY - 2);
    const eve = spec.hairStyle === 'eve';
    const t = pose.phase;
    if (spec.coverage === 'mosaic') {
      // Shimmering pixel mosaic — the pre-Fall "blur".
      const zones: [number, number, number, number][] = [[cx - 4, hipTop, 8, 6]];
      if (eve && pose.dir !== 'up') zones.push([cx - 4, Math.round(shoulderY + 3), 8, 4]);
      for (const [zx, zy, zw, zh] of zones)
        for (let y = 0; y < zh; y += 2)
          for (let x = 0; x < zw; x += 2) {
            const k = ((x * 13 + y * 7 + Math.floor(t * 2)) % 4);
            const c = [shade(p.skin, 0.12), mix(p.skin, hex('#f2d0b0'), 0.6), shade(p.skin, -0.15), mix(p.skin, hex('#ffe6d0'), 0.8)][k];
            pc.rect(zx + x, zy + y, 2, 2, c);
          }
    } else if (spec.coverage === 'censor') {
      const bar = hex('#0c0a10');
      pc.rect(cx - 5, hipTop, 10, 5, bar);
      if (eve && pose.dir !== 'up') pc.rect(cx - 5, Math.round(shoulderY + 3), 10, 3, bar);
    } else if (spec.coverage === 'tunic') {
      const fur = hex('#8a5a34'), furD = hex('#6a3e22'), furL = hex('#b0804e');
      const top = Math.round(shoulderY + 2), bot = hipTop + 7;
      const half = pose.dir === 'side' ? 4 : 5;
      pc.poly([[cx - half + 1, top], [cx + half - 1, top], [cx + half + 1, bot], [cx - half - 1, bot]], fur);
      for (let y = top; y <= bot; y++) { pc.px(cx + half - 1 + (y - top) / (bot - top) * 2, y, furD); if (y % 3 === 0) pc.px(cx - 1 + ((y * 5) % 3), y, furL); }
      for (let x = cx - half - 1; x <= cx + half + 1; x += 2) pc.px(x, bot + 1, furD);
      if (pose.dir !== 'side') { pc.px(cx - 3, top, hex('#e0c080')); pc.px(cx + 3, top + 1, hex('#e0c080')); }
    } else if (spec.coverage === 'leaves') {
      // leaf skirt
      const y0 = hipTop;
      for (let i = -5; i <= 5; i += 2) {
        const sw = pose.walking ? Math.sin(t * 2 + i) * 0.5 : 0;
        pc.poly([[cx + i - 1.5, y0], [cx + i + 1.5, y0], [cx + i + 0.6 + sw, y0 + 6], [cx + i - 0.6 + sw, y0 + 6.5]], (i + 7) % 4 === 0 ? LEAF_D : LEAF);
        pc.px(cx + i, y0 + 1, LEAF_L);
      }
      pc.rect(cx - 5, y0, 11, 1, hex('#6b4a2a'));
      if (eve && pose.dir !== 'up') {
        const by = Math.round(shoulderY + 3);
        pc.ellipse(cx - 2, by + 1.5, 2.4, 1.8, LEAF);
        pc.ellipse(cx + 2.5, by + 1.5, 2.4, 1.8, LEAF_D);
        pc.px(cx - 3, by + 1, LEAF_L);
        pc.rect(cx - 4, by - 1, 9, 1, hex('#6b4a2a'));
      }
    }
  };

  // ---------------- head ----------------
  const drawHead = () => {
    const hy = Math.round(headCy) - breath * 0;
    const side = pose.dir === 'side';
    const hx = side ? cx + 1 : cx;
    const rx = 5.6, ry = 6;
    if (pose.dir === 'up') drawHairBack(pc, spec, p, pose, hx, hy, shoulderY);
    // ears
    if (!side) { pc.px(hx - 6, hy + 1, p.skin); pc.px(hx + 6, hy + 1, p.skinD); }
    // face
    pc.ellipse(hx + 0.5, hy + 0.5, rx, ry, p.skin, 0.22, 0.12);
    // neck
    if (pose.dir !== 'up') pc.rect(cx - 1, hy + 6, 3, 2, p.skinD);
    if (side) {
      // nose and chin
      pc.px(hx + 6, hy + 2, p.skin);
    }
    if (spec.beard) drawBeard(pc, spec, p, pose, hx, hy);
    drawHairFront(pc, spec, p, pose, hx, hy);
    if (pose.dir !== 'up') drawFace(pc, spec, p, pose, hx, hy);
    if (side) pc.px(hx - 2, hy + 1, p.skinD); // ear
  };

  // ---------------- assemble with correct depth ----------------
  const legCol = p.skin, legColD = p.skinD;
  const backHair = () => drawHairBack(pc, spec, p, pose, pose.dir === 'side' ? cx + 1 : cx, Math.round(headCy), shoulderY);
  if (pose.dir === 'side') {
    const far = arms[1], near = arms[0];
    backHair();
    drawArm(far, true);
    const farLeg = legs[1], nearLeg = legs[0];
    if (!isGod) { drawLeg(farLeg, shade(legCol, 0.2), legColD); drawLeg(nearLeg, legCol, legColD); }
    else { drawLeg(farLeg, p.robeD, p.robeD); drawLeg(nearLeg, p.robeD, p.robeD); }
    drawTorso();
    drawCoverage();
    drawHead();
    drawArm(near, false);
    drawHeld(pc, pose, near.hand);
  } else if (pose.dir === 'down') {
    backHair();
    if (!isGod) legs.forEach((l) => drawLeg(l, legCol, legColD));
    else legs.forEach((l) => drawLeg(l, p.robeD, p.robeD));
    drawTorso();
    drawCoverage();
    const armsInFront = ['cover', 'hands', 'facepalm', 'sip', 'eat', 'stare-hand', 'thumbsup'].includes(pose.action);
    if (!armsInFront) arms.forEach((a) => drawArm(a, false));
    drawHead();
    if (armsInFront) arms.forEach((a) => drawArm(a, false));
    if (spec.hairStyle === 'eve') drawEveFrontLocks(pc, p, pose, cx, Math.round(headCy), shoulderY);
    drawHeld(pc, pose, arms[1].hand);
  } else {
    if (!isGod) legs.forEach((l) => drawLeg(l, legCol, legColD));
    else legs.forEach((l) => drawLeg(l, p.robeD, p.robeD));
    drawTorso();
    if (!isGod) drawCoverage();
    arms.forEach((a) => drawArm(a, false));
    drawHead();
  }

  pc.outline(0.75);
  return pc;
}

function drawHeld(pc: PixelCanvas, pose: Pose, hand: [number, number]) {
  if (!pose.holdColor) return;
  if (pose.holdColor === 'mug') {
    const hx = Math.round(hand[0]), hy = Math.round(hand[1]);
    pc.rect(hx - 1, hy - 4, 4, 5, hex('#fbf6ee')); pc.px(hx + 3, hy - 3, hex('#fbf6ee')); pc.px(hx + 3, hy - 1, hex('#fbf6ee'));
    pc.rect(hx, hy - 3, 2, 2, hex('#d84a3a')); pc.hline(hx - 1, hx + 2, hy - 4, hex('#6a4430'));
    return;
  }
  const c = hex(pose.holdColor);
  pc.ellipse(hand[0] + 0.5, hand[1] - 1.5, 2, 2, c, 0.3, 0.3);
  pc.px(hand[0], hand[1] - 4, hex('#5a3a1a'));
}

function drawFace(pc: PixelCanvas, spec: HumanSpec, p: Pal, pose: Pose, hx: number, hy: number) {
  const side = pose.dir === 'side';
  const ey = hy + 1;
  const eyes: number[] = side ? [hx + 3] : [hx - 2, hx + 3];
  const look = side ? 0 : Math.round(pose.look ?? 0);
  const white = hex('#fbf6ee');
  for (const exx of eyes) {
    const ex = exx + look;
    switch (pose.eyes) {
      case 'closed': case 'happy':
        pc.px(ex - 1, ey + 1, p.eye); pc.px(ex, ey + (pose.eyes === 'happy' ? 0 : 1), p.eye); if (!side) pc.px(ex + 1, ey + 1, p.eye); break;
      case 'wide':
        pc.rect(ex - 1, ey - 1, 2, 3, white); pc.px(ex, ey, p.eye); pc.px(ex, ey + 1, p.eye); break;
      case 'tired':
        pc.px(ex, ey + 1, p.eye); pc.px(ex - 1, ey, p.skinD); pc.px(ex, ey, p.skinD); pc.px(ex + (side ? 0 : 1), ey, p.skinD); break;
      case 'angry':
        pc.px(ex, ey, p.eye); pc.px(ex, ey + 1, p.eye);
        pc.px(exx === eyes[0] ? ex - 1 : ex + 1, ey - 2, p.hairD); pc.px(ex, ey - 1, p.hairD); break;
      case 'sad':
        pc.px(ex, ey, p.eye); pc.px(ex, ey + 1, p.eye);
        pc.px(exx === eyes[0] ? ex + 1 : ex - 1, ey - 2, p.hairD); break;
      default:
        pc.px(ex, ey, p.eye); pc.px(ex, ey + 1, p.eye);
    }
  }
  // blush
  if (spec.hairStyle === 'eve' && !side) { pc.px(hx - 3, hy + 3, mix(p.skin, hex('#e07a6a'), 0.25)); pc.px(hx + 4, hy + 3, mix(p.skin, hex('#e07a6a'), 0.25)); }
  if (spec.hairStyle === 'god') {
    const brow = hex('#ffffff');
    if (!side) { pc.rect(hx - 3, hy - 1, 3, 1, brow); pc.rect(hx + 2, hy - 1, 3, 1, brow); pc.px(hx, hy + 2, p.skinD); }
    else { pc.rect(hx + 2, hy - 1, 4, 1, brow); }
  }
  // mouth (God's mouth is mostly hidden by beard; drawn in beard)
  if (spec.beard && spec.hairStyle === 'god') return;
  const my = hy + 4;
  const mx = side ? hx + 4 : hx;
  const mc = hex('#7a2e2e');
  switch (pose.mouth) {
    case 'open': case 'o': pc.rect(mx, my, side ? 1 : 2, 2, mc); break;
    case 'smile': case 'grin': pc.px(mx - 1, my, mc); pc.px(mx, my + 1, mc); pc.px(mx + 1, my + 1, mc); if (!side) pc.px(mx + 2, my, mc); break;
    case 'frown': pc.px(mx - 1, my + 1, mc); pc.px(mx, my, mc); pc.px(mx + 1, my, mc); if (!side) pc.px(mx + 2, my + 1, mc); break;
    default: pc.rect(mx, my, side ? 1 : 2, 1, mc);
  }
}

function drawHairBack(pc: PixelCanvas, spec: HumanSpec, p: Pal, pose: Pose, hx: number, hy: number, shoulderY: number) {
  const s = spec.hairStyle;
  const side = pose.dir === 'side';
  const sway = Math.round(pose.hairSway);
  if (s === 'eve') {
    // long hair down the back to the waist
    const len = 15;
    const bx = side ? hx - 3 : hx;
    const w0 = side ? 4 : 6.5;
    const pts: [number, number][] = [
      [bx - w0, hy - 2], [bx + w0, hy - 2],
      [bx + w0 + 0.5 - (side ? 0 : 0), hy + len - 2], [bx + w0 - 1.5 - sway, hy + len], [bx - w0 + 1.5 - sway, hy + len], [bx - w0 - 0.5, hy + len - 2],
    ];
    pc.poly(pts, p.hairD);
    for (let y = hy; y < hy + len; y += 3) pc.px(bx - 2 + ((y * 3) % 5) - sway, y, p.hair);
  } else if (s === 'god') {
    const bx = side ? hx - 2.5 : hx;
    const w0 = side ? 5 : 7;
    pc.poly([[bx - w0, hy - 2], [bx + w0, hy - 2], [bx + w0 + 0.5, hy + 8], [bx - w0 - 0.5 - sway, hy + 9]], p.hairD);
  } else if (s === 'adam' && pose.dir === 'up') {
    // nothing extra
  }
  void shoulderY;
}

function drawHairFront(pc: PixelCanvas, spec: HumanSpec, p: Pal, pose: Pose, hx: number, hy: number) {
  const s = spec.hairStyle;
  const dir = pose.dir;
  const capRx = 6.2, capRy = 4.6;
  const capCy = hy - 2;
  for (let y = Math.floor(capCy - capRy - 1); y <= hy + 8; y++)
    for (let x = Math.floor(hx - capRx - 1); x <= Math.ceil(hx + capRx + 1); x++) {
      const dx = (x + 0.5 - (hx + 0.5)) / capRx, dy = (y + 0.5 - capCy) / capRy;
      const inCap = dx * dx + dy * dy <= 1;
      let draw = false;
      if (dir === 'up') {
        // back of head: hair covers almost all of the head ellipse
        const ex = (x + 0.5 - (hx + 0.5)) / 5.9, ey = (y + 0.5 - (hy + 0.5)) / 6.3;
        draw = inCap || (ex * ex + ey * ey <= 1 && y < hy + (s === 'adam' ? 4 : 6));
      } else if (dir === 'side') {
        // hair covers back half and top
        const ex = (x + 0.5 - (hx + 0.5)) / 5.9, ey = (y + 0.5 - (hy + 0.5)) / 6.3;
        const back = x < hx - 1 && ex * ex + ey * ey <= 1.05 && y < hy + (s === 'adam' ? 3 : 6);
        draw = (inCap && y < hy - 1 - (x > hx + 3 ? 0 : 0)) || back;
        if (inCap && x >= hx + 4 && y >= hy - 2) draw = false;
      } else {
        // fringe with jagged edge
        const edge = hy - 2 + ((x * 5 + 3) % 3 === 0 ? 1 : 0) + (s === 'god' ? -1 : 0);
        draw = inCap && y <= edge;
        // side locks
        if (!draw && (x <= hx - 5 || x >= hx + 6) && y <= hy + (s === 'adam' ? 1 : 4) && y >= hy - 4) {
          const ex = (x + 0.5 - (hx + 0.5)) / 6.6, ey = (y + 0.5 - (hy + 0.5)) / 6.6;
          draw = ex * ex + ey * ey <= 1.15;
        }
      }
      if (!draw) continue;
      const shadeN = dx * 0.55 + dy * 0.85;
      let c = p.hair;
      if (shadeN > 0.5) c = p.hairD;
      // a crisp highlight arc on the crown (light from the upper left)
      const arc = Math.hypot(dx + 0.25, dy + 0.35);
      if (arc > 0.42 && arc < 0.62 && dx < 0.35 && dy < 0.1) c = p.hairL;
      // a clean dark line along the bottom edge of the fringe / locks
      if (dir === 'down' && !pc.get(x, y + 1) === false && y >= hy - 3 && pc.get(x, y + 1) === p.skin) c = p.hairD;
      pc.px(x, y, c);
    }
  // tufts
  if (s === 'adam') {
    pc.px(hx - 1, capCy - capRy - 1, p.hair); pc.px(hx + 2, capCy - capRy - 0.5, p.hair); pc.px(hx + 3, capCy - capRy - 1, p.hairD);
    if (dir === 'side') { pc.px(hx - 5, hy - 3, p.hair); pc.px(hx - 6, hy - 1, p.hairD); }
  }
  if (s === 'god') {
    // bushy eyebrows
    if (dir === 'down') { pc.rect(hx - 3, hy - 1, 3, 1, p.hairL); pc.rect(hx + 2, hy - 1, 3, 1, p.hairL); }
    if (dir === 'side') pc.rect(hx + 2, hy - 1, 4, 1, p.hairL);
  }
}

function drawEveFrontLocks(pc: PixelCanvas, p: Pal, pose: Pose, cx: number, hy: number, shoulderY: number) {
  // two locks over the shoulders that fall over the chest
  const sway = pose.hairSway * 0.5;
  for (const sx of [-5, 5]) {
    pc.stroke(cx + sx, hy + 1, cx + sx * 0.9 + sway, shoulderY + 7, 1.3, p.hair);
    pc.px(cx + sx * 0.9 + sway, shoulderY + 7, p.hairD);
  }
}

function drawBeard(pc: PixelCanvas, spec: HumanSpec, p: Pal, pose: Pose, hx: number, hy: number) {
  const god = spec.hairStyle === 'god';
  const dir = pose.dir;
  if (dir === 'up') {
    if (god) { pc.px(hx - 6, hy + 4, p.beard); pc.px(hx + 6, hy + 4, p.beardD); }
    return;
  }
  const talk = pose.mouth === 'open' || pose.mouth === 'o';
  const mc = hex('#6a2a2a');
  if (god) {
    const sway = pose.hairSway * 0.6;
    if (dir === 'down') {
      const pts: [number, number][] = [[hx - 5.5, hy + 0.5], [hx - 4, hy + 3], [hx + 5, hy + 3], [hx + 6.5, hy + 0.5], [hx + 6.5, hy + 7], [hx + 3 + sway, hy + 14], [hx - 2 + sway, hy + 14], [hx - 5.5, hy + 7]];
      pc.poly(pts, p.beard);
      for (let y = hy + 4; y < hy + 14; y += 2) pc.px(hx + 3 + ((y >> 1) % 2), y, p.beardD);
      for (let y = hy + 5; y < hy + 13; y += 3) pc.px(hx - 2, y, p.beardD);
      pc.rect(hx - 3, hy + 3, 8, 1, p.beardD); // moustache shadow
      if (talk) pc.rect(hx, hy + 4, 2, 2, mc);
      else if (pose.mouth === 'smile' || pose.mouth === 'grin') { pc.px(hx - 1, hy + 4, mc); pc.px(hx + 2, hy + 4, mc); pc.rect(hx, hy + 5, 2, 1, mc); }
      else if (pose.mouth === 'frown') { pc.rect(hx, hy + 4, 2, 1, mc); pc.px(hx - 1, hy + 5, mc); pc.px(hx + 2, hy + 5, mc); }
      else pc.rect(hx, hy + 4, 2, 1, p.beardD);
    } else {
      const pts: [number, number][] = [[hx - 1.5, hy + 0.5], [hx + 1, hy + 3], [hx + 7, hy + 3], [hx + 6.5, hy + 8], [hx + 3 + sway, hy + 14], [hx - 0.5 + sway, hy + 12], [hx - 2, hy + 6]];
      pc.poly(pts, p.beard);
      for (let y = hy + 5; y < hy + 12; y += 2) pc.px(hx + 1, y, p.beardD);
      pc.rect(hx + 3, hy + 3, 4, 1, p.beardD);
      if (talk) pc.rect(hx + 5, hy + 4, 1, 2, mc);
    }
  } else {
    // Adam: scruffy jaw beard; mouth row stays clear
    if (dir === 'down') {
      for (let x = hx - 4; x <= hx + 5; x++) {
        pc.px(x, hy + 5, (x & 1) ? p.beard : p.beardD);
        if (x > hx - 3 && x < hx + 4) pc.px(x, hy + 6, p.beardD);
      }
      for (const x of [hx - 5, hx + 6]) { pc.px(x, hy + 3, p.beardD); pc.px(x, hy + 4, p.beard); }
      pc.px(hx - 4, hy + 4, p.beardD); pc.px(hx + 5, hy + 4, p.beardD);
    } else {
      for (let x = hx - 1; x <= hx + 5; x++) pc.px(x, hy + 5, (x & 1) ? p.beard : p.beardD);
      for (let x = hx; x <= hx + 3; x++) pc.px(x, hy + 6, p.beardD);
      pc.px(hx - 1, hy + 4, p.beardD); pc.px(hx - 1, hy + 3, p.beardD);
    }
  }
}

// ---------------------------------------------------------------------------
// Cast definitions

export const ADAM: HumanSpec = { id: 'adam', skin: '#d99a6c', hair: '#5b3420', beard: '#4a2a1a', hairStyle: 'adam', coverage: 'mosaic' };
export const EVE: HumanSpec = { id: 'eve', skin: '#e3ad84', hair: '#a63e26', hairStyle: 'eve', coverage: 'mosaic', eye: '#2a3a2a' };
export const GOD: HumanSpec = { id: 'god', skin: '#e9b08a', hair: '#f4f0f6', beard: '#fbf8fb', hairStyle: 'god', coverage: 'robe', robe: '#e2cfa6', sash: '#b8322c', trim: '#e0b04a', tall: 2 };
