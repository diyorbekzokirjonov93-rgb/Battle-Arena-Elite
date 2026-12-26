import { Mesh, mat, PAT } from '../core/geometry.js';
import { M, damp, lerp, rng } from '../core/math.js';

export const TEAMS = [
  { name: 'KOBALT', css: '#2f8cff', main: 0x1b4fa8, glow: 0x37b6ff },
  { name: 'AMBER', css: '#ff8a2a', main: 0xb8501a, glow: 0xffb13b },
];
const SKINS = [0xc68f6a, 0x8d5a3c, 0xe0ac86, 0xa9734f, 0xd29b74, 0x6f452f];
const HAIR = [0x1c130d, 0x3b2414, 0x0e0d0d, 0x6a4a28];

// Procedural human: one mesh per bone, posed by a small joint hierarchy every frame.
export function buildHuman(renderer, team, variant) {
  const t = TEAMS[team], r = rng(variant * 97 + team * 13 + 5);
  const suit = mat(t.main, {p:PAT.FABRIC, r:0.9}), pants = mat(team ? 0x3b302a : 0x1f2b3f, {p:PAT.FABRIC}),
    armor = mat(0x20262e, {r:0.45, m:0.5}), glow = mat(t.glow, {e:2.2}), skin = mat(SKINS[(r()*SKINS.length)|0], {r:0.6}),
    hair = mat(HAIR[(r()*HAIR.length)|0], {r:0.9}), eyeW = mat(0xe8e4dc, {r:0.3}), eye = mat(0x1a120c, {r:0.2}),
    lip = mat(0x8a4a42, {r:0.5}), boot = mat(0x14161a, {r:0.5}), glove = mat(0x262a31, {r:0.7}), shell = mat(t.main, {r:0.3, m:0.45});
  const part = (fn) => { const m = new Mesh(); fn(m); return renderer.upload(m); };
  // limb hanging downwards from its joint
  const limb = (m, len, r0, r1, material) => {
    m.tube(M.trs(0, -len, 0), r1, r0, len, material, 10, false);
    m.ellipsoid(0, 0, 0, r0, r0, r0, material, 10, 6); m.ellipsoid(0, -len, 0, r1, r1, r1, material, 10, 6);
  };
  const P = {};
  P.pelvis = part(m => { m.ellipsoid(0, 0.02, 0, 0.17, 0.12, 0.12, pants); m.box(0, 0.09, 0, 0.33, 0.07, 0.23, armor, 0.03);
    m.box(0.17, 0, 0, 0.07, 0.13, 0.11, armor, 0.02); m.box(-0.17, 0, 0, 0.07, 0.13, 0.11, armor, 0.02); });
  P.torso = part(m => {
    m.tube(M.trs(0, 0.05, 0), 0.145, 0.19, 0.3, suit, 12);
    m.ellipsoid(0, 0.36, 0, 0.215, 0.17, 0.13, suit, 14, 9);
    m.box(0, 0.31, -0.095, 0.3, 0.27, 0.09, armor, 0.04); m.box(0, 0.3, 0.11, 0.28, 0.3, 0.09, armor, 0.04);
    m.box(0, 0.39, -0.145, 0.16, 0.035, 0.015, glow, 0.004); m.box(0, 0.31, -0.145, 0.05, 0.08, 0.015, glow, 0.004);
    m.box(0, 0.36, 0.158, 0.18, 0.04, 0.012, glow, 0.003);
    for (const x of [-0.09, 0, 0.09]) m.box(x, 0.2, -0.14, 0.072, 0.09, 0.045, armor, 0.012);
    for (const s of [-1, 1]) m.ellipsoid(s*0.235, 0.43, 0, 0.085, 0.07, 0.09, shell);
    m.tube(M.trs(0, 0.47, 0), 0.062, 0.055, 0.09, skin, 10, false);
  });
  P.head = part(m => {
    m.ellipsoid(0, 0.11, 0, 0.1, 0.125, 0.11, skin, 18, 12);
    m.ellipsoid(0, 0.055, -0.022, 0.078, 0.06, 0.085, skin, 14, 8);
    m.ellipsoid(0, 0.092, -0.11, 0.017, 0.03, 0.022, skin, 8, 6);
    for (const s of [-1, 1]) {
      m.ellipsoid(s*0.036, 0.125, -0.097, 0.019, 0.011, 0.011, eyeW, 8, 6);
      m.ellipsoid(s*0.036, 0.125, -0.108, 0.008, 0.008, 0.005, eye, 8, 4);
      m.box(s*0.037, 0.146, -0.104, 0.042, 0.009, 0.012, hair, 0.002);
      m.ellipsoid(s*0.1, 0.105, 0.005, 0.018, 0.032, 0.022, skin, 8, 6);
    }
    m.box(0, 0.052, -0.103, 0.05, 0.012, 0.012, lip, 0.004);
    m.ellipsoid(0, 0.16, 0.022, 0.108, 0.093, 0.112, hair, 14, 8);
    m.ellipsoid(0, 0.196, 0.008, 0.122, 0.085, 0.132, shell, 18, 8);
    m.box(0, 0.193, -0.11, 0.13, 0.022, 0.05, glow, 0.006);
    for (const s of [-1, 1]) m.box(s*0.116, 0.12, 0.012, 0.028, 0.07, 0.055, armor, 0.01);
  });
  P.upperArm = part(m => { limb(m, 0.29, 0.07, 0.054, suit); m.tube(M.trs(0, -0.17, 0), 0.066, 0.068, 0.04, glow, 10, false); });
  P.foreArm = part(m => { limb(m, 0.26, 0.055, 0.038, suit); m.tube(M.trs(0, -0.23, 0), 0.047, 0.052, 0.12, armor, 10); });
  P.hand = part(m => {
    m.box(0, -0.045, 0, 0.066, 0.08, 0.036, glove, 0.012);
    for (let i = 0; i < 4; i++) {
      m.box(-0.025 + i*0.0167, -0.102, -0.004, 0.0145, 0.045, 0.018, glove, 0.006);
      m.box(-0.025 + i*0.0167, -0.133, -0.016, 0.0145, 0.03, 0.017, skin, 0.006);
    }
    m.box(0.041, -0.06, -0.012, 0.02, 0.05, 0.022, glove, 0.008);
  });
  P.thigh = part(m => { limb(m, 0.43, 0.095, 0.064, pants); m.box(0.075, -0.2, 0, 0.04, 0.13, 0.09, armor, 0.012); });
  P.shin = part(m => { limb(m, 0.4, 0.066, 0.048, pants); m.box(0, -0.02, -0.055, 0.1, 0.11, 0.045, armor, 0.02); m.tube(M.trs(0, -0.43, 0), 0.066, 0.062, 0.2, boot, 10); });
  P.foot = part(m => { m.box(0, -0.035, -0.045, 0.12, 0.085, 0.25, boot, 0.035); m.box(0, -0.073, -0.045, 0.13, 0.025, 0.26, armor, 0.008); });
  P.device = part(m => buildDevice(m, t));
  return P;
}

// Fictional laser-tag emitter: a rounded sci-fi scanner with a glowing lens.
export function buildDevice(m, t) {
  const body = mat(0xdfe6ee, {r:0.3, m:0.3}), dark = mat(0x171b21, {r:0.5, m:0.4}), glow = mat(t.glow, {e:2.5});
  m.box(0, 0, -0.08, 0.085, 0.1, 0.3, body, 0.035);
  m.box(0, -0.085, 0.01, 0.05, 0.11, 0.065, dark, 0.018);
  m.tube(M.trs(0, 0.008, -0.23, 0, -Math.PI/2), 0.038, 0.05, 0.075, dark, 14);
  m.ellipsoid(0, 0.008, -0.303, 0.028, 0.028, 0.012, glow, 10, 6);
  for (const s of [-1, 1]) m.box(s*0.046, 0.012, -0.08, 0.006, 0.02, 0.2, glow, 0.001);
  m.box(0, 0.068, -0.05, 0.03, 0.035, 0.09, dark, 0.008);
}

export class HumanAnimator {
  constructor() { this.phase = 0; this.move = 0; this.run = 0; this.crouch = 0; this.air = 0; this.bodyYaw = null; this.dead = 0; }
  // Returns render items for the actor's current pose.
  pose(a, parts, dt) {
    const speed = Math.hypot(a.vel[0], a.vel[2]);
    if (this.bodyYaw === null) this.bodyYaw = a.yaw;
    const turn = Math.atan2(Math.sin(a.yaw - this.bodyYaw), Math.cos(a.yaw - this.bodyYaw));
    this.bodyYaw += turn * (1 - Math.exp(-10*dt));
    this.move = damp(this.move, Math.min(speed/3, 1), 10, dt);
    this.run = damp(this.run, speed > 5 ? 1 : 0, 8, dt);
    this.crouch = damp(this.crouch, a.crouching ? 1 : 0, 12, dt);
    this.air = damp(this.air, a.grounded ? 0 : 1, 12, dt);
    this.dead = a.alive ? 0 : Math.min(1, this.dead + dt*2.2);
    // walking backwards reverses the stride
    const fwd = -Math.sin(a.yaw)*a.vel[0] - Math.cos(a.yaw)*a.vel[2];
    this.phase += dt * speed * lerp(2.5, 1.9, this.run) * (fwd < -0.5 ? -1 : 1);
    const { move: mv, run, crouch: cr, air } = this, s = Math.sin(this.phase), c = Math.cos(this.phase);
    const flinch = Math.max(0, a.flinch) * 2.5, fall = this.dead * this.dead;
    const hipY = 0.93 - cr*0.36 + Math.abs(c)*0.045*mv*(1+run) - mv*0.02;
    let root = M.trs(a.pos[0], a.pos[1], a.pos[2], this.bodyYaw);
    if (fall > 0) root = M.mul(root, M.trs(0, fall*0.16, 0, 0, fall*1.5));
    const items = [];
    const add = (geo, m) => items.push({ geo, model: m, tint: a.flinch > 0 ? [2.2, 1.6, 1.6] : undefined });
    const pelvis = M.mul(root, M.trs(0, hipY, 0, s*0.09*mv));
    add(parts.pelvis, pelvis);
    const torso = M.mul(pelvis, M.trs(0, 0.05, 0, -s*0.14*mv, -0.04 - run*mv*0.22 - cr*0.28 + flinch*0.4));
    add(parts.torso, torso);
    add(parts.head, M.mul(torso, M.trs(0, 0.54, 0, turn*0.6 + s*0.05*mv, a.pitch*0.6 + cr*0.25)));
    // two-handed aim pose following the look pitch
    const aim = a.pitch + 0.04 + cr*0.28 + run*mv*0.2;
    const lower = run * mv * 0.45;
    for (const side of [1, -1]) {
      const sh = M.mul(torso, M.trs(side*0.235, 0.42, 0, side*(side > 0 ? 0.22 : 0.62), 0.62 + aim*0.8 - lower + s*0.04*mv, side*0.1));
      add(parts.upperArm, sh);
      const el = M.mul(sh, M.trs(0, -0.29, 0, 0, side > 0 ? 0.95 : 0.8));
      add(parts.foreArm, el);
      const hand = M.mul(el, M.trs(0, -0.26, 0));
      add(parts.hand, hand);
      if (side > 0) add(parts.device, M.mul(hand, M.trs(-0.02, -0.075, 0, 0, -1.5)));
    }
    for (const side of [1, -1]) {
      const sw = s * side, amp = mv * lerp(0.55, 0.9, run);
      const hip = sw*amp + cr*1.05 + air*(side > 0 ? 0.75 : 0.2);
      const knee = -(Math.max(0, c*side)*amp*1.5 + mv*0.12 + cr*1.95 + air*(side > 0 ? 1.2 : 0.6));
      const th = M.mul(pelvis, M.trs(side*0.105, -0.02, 0, 0, hip, side*0.03));
      add(parts.thigh, th);
      const sh = M.mul(th, M.trs(0, -0.43, 0, 0, knee));
      add(parts.shin, sh);
      add(parts.foot, M.mul(sh, M.trs(0, -0.42, 0, 0, -(hip + knee)*(1-air*0.5))));
    }
    return items;
  }
}
