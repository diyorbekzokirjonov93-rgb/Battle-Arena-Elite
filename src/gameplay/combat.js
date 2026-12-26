import { dirFrom, norm } from '../core/math.js';
import { RADIUS } from '../player/actor.js';

export const RULES = { mag: 20, reload: 1.5, fireGap: 0.2, body: 20, head: 34, shieldTime: 3, shieldCd: 12, boostTime: 4, boostCd: 14, range: 90 };

export function rayBox(o, d, min, max) {
  let t0 = 0, t1 = 1e9;
  for (let i = 0; i < 3; i++) {
    const inv = 1 / (d[i] || 1e-9);
    let a = (min[i]-o[i])*inv, b = (max[i]-o[i])*inv;
    if (a > b) [a, b] = [b, a];
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
    if (t0 > t1) return Infinity;
  }
  return t0;
}
export function wallDistance(cols, o, d, max = RULES.range) {
  let best = max;
  for (const c of cols) { const t = rayBox(o, d, c.min, c.max); if (t < best) best = t; }
  if (d[1] < 0) best = Math.min(best, -o[1] / d[1]);
  return best;
}
export function lineOfSight(cols, a, b) {
  const d = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], len = Math.hypot(...d);
  return wallDistance(cols, a, norm(d), len) >= len - 0.05;
}

export function tickAbilities(a, dt) {
  for (const k of ['cool', 'shield', 'shieldCd', 'boost', 'boostCd', 'flinch', 'protect']) if (a[k] > 0) a[k] -= dt;
  if (a.reload > 0) { a.reload -= dt; if (a.reload <= 0) a.ammo = RULES.mag; }
}

export function useAbilities(a, emit) {
  const i = a.intent;
  if (i.shield && a.shieldCd <= 0) { a.shield = RULES.shieldTime; a.shieldCd = RULES.shieldCd; emit('shield', { a }); }
  if (i.boost && a.boostCd <= 0) { a.boost = RULES.boostTime; a.boostCd = RULES.boostCd; emit('boost', { a }); }
  if (i.reload && a.reload <= 0 && a.ammo < RULES.mag) { a.reload = RULES.reload; emit('reload', { a }); }
}

// Fires one energy pulse if the device is ready. Friendly pulses pass through teammates.
export function tryFire(a, actors, cols, emit, now = 0, rand = Math.random) {
  if (a.cool > 0 || a.reload > 0 || a.sprinting) return;
  if (a.ammo <= 0) { a.reload = RULES.reload; emit('reload', { a }); return; }
  a.ammo--; a.cool = RULES.fireGap; a.stats.shots++; a.protect = 0;
  let spread = a.aiming ? 0.004 : 0.02;
  if (Math.hypot(a.vel[0], a.vel[2]) > 1) spread *= 1.7;
  if (a.crouching) spread *= 0.6;
  if (!a.grounded) spread *= 2;
  const o = a.eye, d = dirFrom(a.yaw + (rand()-0.5)*2*spread, a.pitch + (rand()-0.5)*2*spread);
  let dist = wallDistance(cols, o, d), target = null;
  for (const e of actors) {
    if (e.team === a.team || !e.alive) continue;
    const t = rayBox(o, d, [e.pos[0]-RADIUS, e.pos[1], e.pos[2]-RADIUS], [e.pos[0]+RADIUS, e.pos[1]+e.height, e.pos[2]+RADIUS]);
    if (t < dist) { dist = t; target = e; }
  }
  const end = [o[0]+d[0]*dist, o[1]+d[1]*dist, o[2]+d[2]*dist];
  emit('shot', { a, from: o, to: end });
  if (!target) return;
  const head = end[1] - target.pos[1] > target.height - 0.3;
  if (target.protect > 0) { emit('blocked', { a, target, at: end }); return; }
  let dmg = head ? RULES.head : RULES.body;
  if (target.shield > 0) { dmg = Math.round(dmg * 0.2); emit('blocked', { a, target, at: end }); }
  dmg = Math.min(dmg, target.hp);
  target.hp -= dmg; target.flinch = 0.18; a.stats.hits++; a.stats.damage += dmg;
  target.lastHitBy.set(a.id, now);
  emit('hit', { a, target, at: end, head, dmg });
  if (target.hp <= 0) {
    target.alive = false; target.stats.deaths++; a.stats.elims++;
    for (const [id, when] of target.lastHitBy) if (id !== a.id && now - when < 6) actors.find(x => x.id === id).stats.assists++;
    emit('elim', { a, target });
  }
}
