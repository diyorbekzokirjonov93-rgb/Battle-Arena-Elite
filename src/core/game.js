import { Renderer } from './renderer.js';
import { Mesh, mat, rgb } from './geometry.js';
import { M, clamp, damp, angleDiff } from './math.js';
import { settings } from './settings.js';
import { MAPS } from '../maps/index.js';
import { buildHuman, buildDevice, HumanAnimator, TEAMS } from '../characters/human.js';
import { Match } from '../gameplay/match.js';
import { lineOfSight } from '../gameplay/combat.js';
import { Particles, beamMatrix } from '../effects/particles.js';
import { Audio } from '../audio/audio.js';
import { DesktopControls } from '../desktop/desktop.js';
import { TouchControls } from '../mobile/touch.js';
import { HUD } from '../ui/hud.js';
import { Menu } from '../ui/menu.js';

const SMALL = new Float32Array([0.6,0,0,0, 0,0.6,0,0, 0,0,0.6,0, 0,0,0,1]);

export class Game {
  constructor(root) {
    this.canvas = root.querySelector('canvas');
    this.renderer = new Renderer(this.canvas); this.renderer.setQuality(settings.quality);
    this.audio = new Audio(settings); this.fx = new Particles();
    this.platform = 'desktop'; this.match = null; this.paused = false; this.time = 0; this.clock = 0;
    this.hud = new HUD(root, this);
    this.desktop = new DesktopControls(this.canvas, this);
    this.touch = new TouchControls(root, this);
    this.menu = new Menu(root, this);
    this.parts = [0, 1].map(team => [0, 1, 2].map(v => buildHuman(this.renderer, team, v)));
    this.viewGeo = [0, 1].map(team => this.buildView(team));
    this.beamGeo = TEAMS.map(t => { const m = new Mesh(); m.box(0, 0, -0.5, 0.035, 0.035, 1, mat(t.glow, {e:3}), 0); return this.renderer.upload(m); });
    const sh = new Mesh(); sh.ellipsoid(0, 0.95, 0, 0.75, 1.15, 0.75, mat(0x66ccff, {e:0.8, r:0.2}), 18, 12); this.shieldGeo = this.renderer.upload(sh);
    this.mapCache = {};
    this.loadMap('industrial');
    window.addEventListener('resize', () => this.renderer.resize());
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.match && !this.paused) this.pause(); });
    this.menu.show('platform');
    this.last = performance.now();
    requestAnimationFrame(t => this.frame(t));
  }
  buildView(team) {
    const t = TEAMS[team], body = new Mesh();
    buildDevice(body, t);
    const sleeve = mat(t.main, {p:6, r:0.9}), glove = mat(0x262a31), skin = mat(0xc68f6a);
    const arm = (x, y, z, ry, rx) => {
      const T = M.trs(x, y, z, ry, rx);
      body.tube(T, 0.034, 0.06, 0.75, sleeve, 10);
      body.tube(M.mul(T, M.trs(0, 0.02, 0)), 0.038, 0.04, 0.04, mat(t.glow, {e:1.8}), 10, false);
      body.ellipsoid(x, y, z, 0.043, 0.038, 0.05, glove);
    };
    arm(0.015, -0.1, 0.035, 0.25, 1.85); arm(-0.05, -0.065, -0.13, -0.65, 1.95);
    for (let i = 0; i < 3; i++) body.box(0.02, -0.065 - i*0.026, -0.025, 0.07, 0.021, 0.024, i ? glove : skin, 0.008);
    return this.renderer.upload(body);
  }
  loadMap(id) {
    if (!this.mapCache[id]) { const map = MAPS[id].build(); map.id = id; map.geo = this.renderer.upload(map.mesh); this.mapCache[id] = map; }
    this.map = this.mapCache[id];
    this.showcase = [[-3, -1.5, 0, 0.5], [3, 1.5, 1, 3.6]].map(([x, z, team, yaw]) => ({
      a: { pos: [x, 0, z], vel: [0,0,0], yaw, pitch: -0.25, crouching: false, grounded: true, alive: true, flinch: 0 },
      anim: new HumanAnimator(), team }));
  }
  start(config) {
    this.config = config;
    this.loadMap(config.map);
    this.match = new Match(this.map, config, (t, d) => this.onEvent(t, d));
    this.anims = this.match.actors.map(() => new HumanAnimator());
    this.fx.clear(); this.paused = false; this.view = { aim: 0, kick: 0, bob: 0 };
    this.audio.unlock(); this.audio.ambience(this.map.ambience);
    this.menu.hide(); this.hud.start(); this.enableControls(true);
    this.emitMessage('TAYYORLANING', 1);
  }
  enableControls(on) {
    const mobile = this.platform === 'mobile';
    this.desktop.enabled = on && !mobile; this.desktop.clear();
    this.touch.show(on && mobile);
    if (on && !mobile) this.desktop.lock(); else this.desktop.unlock();
  }
  pause() {
    if (!this.match || this.paused || this.match.state === 'matchEnd' || this.match.state === 'roundEnd') return;
    this.paused = true; this.enableControls(false); this.menu.show('pause');
  }
  resume() { this.paused = false; this.menu.hide(); this.enableControls(true); this.audio.unlock(); }
  togglePause() { this.paused ? this.resume() : this.pause(); }
  nextRound() { this.match.startRound(); this.fx.clear(); this.menu.hide(); this.enableControls(true); }
  quit() {
    this.match = null; this.paused = false; this.enableControls(false); this.hud.stop(); this.audio.stopAmbience(); this.fx.clear();
    this.menu.show('main');
  }
  look(dx, dy, scale) {
    const p = this.match?.player; if (!p || !p.alive) return;
    const k = scale * settings.sens * (p.aiming ? 0.6 : 1);
    p.yaw -= dx*k;
    p.pitch = clamp(p.pitch - dy*k*(settings.invertY ? -1 : 1), -1.35, 1.35);
  }
  // gentle magnetism for touch players
  assist(dt) {
    const p = this.match.player;
    if (this.platform !== 'mobile' || !settings.aimAssist || !(p.intent.fire || p.intent.aim)) return;
    for (const e of this.match.actors) {
      if (e.team === p.team || !e.alive) continue;
      const dx = e.pos[0]-p.pos[0], dz = e.pos[2]-p.pos[2], d = Math.hypot(dx, dz);
      const yaw = angleDiff(Math.atan2(-dx, -dz), p.yaw), pitch = Math.atan2(e.pos[1]+e.height*0.65-p.eye[1], d) - p.pitch;
      if (Math.abs(yaw) < 0.11 && Math.abs(pitch) < 0.11 && lineOfSight(this.map.colliders, p.eye, [e.pos[0], e.pos[1]+e.height*0.65, e.pos[2]])) {
        p.yaw += yaw*Math.min(1, dt*5); p.pitch += pitch*Math.min(1, dt*5); return;
      }
    }
  }
  emitMessage(text, t) { this.hud.message(text, t); }
  onEvent(type, d) {
    const m = this.match, p = m?.player, A = this.audio, fx = this.fx;
    const near = a => p ? clamp(1 - Math.hypot(a.pos[0]-p.pos[0], a.pos[2]-p.pos[2])/45, 0, 1) : 0;
    const col = team => team ? [1, 0.6, 0.15] : [0.25, 0.7, 1];
    if (type === 'shot') {
      const a = d.a, cy = Math.cos(a.yaw), sy = Math.sin(a.yaw), f = 0.7, r = 0.18;
      const muzzle = [d.from[0] - sy*f + cy*r, d.from[1] - 0.17 + Math.sin(a.pitch)*f, d.from[2] - cy*f - sy*r];
      fx.beam(muzzle, d.to, a.team); fx.burst(d.to, col(a.team), 7, 2);
      if (a === p) this.view.kick = 1;
      A.play('shot', a === p ? 1 : near(a)*0.7);
    } else if (type === 'hit') {
      fx.burst(d.at, col(d.a.team), 14, 2.5, 0.09);
      if (d.a === p) { this.hud.hitmark(d.head); A.play('hit'); }
      if (d.target === p) { this.hud.damage(d.a); A.play('hurt'); }
    } else if (type === 'blocked') fx.burst(d.at, [0.6, 0.95, 1], 12, 3);
    else if (type === 'elim') {
      this.hud.feed(d.a, d.target);
      fx.burst([d.target.pos[0], d.target.pos[1]+1, d.target.pos[2]], col(d.target.team), 40, 3, 0.1, 0.9);
      if (d.a === p) { A.play('elim'); this.hud.message('NOKAUT: ' + d.target.name, 1.2); }
    } else if (type === 'shield' || type === 'boost' || type === 'reload') A.play(type, d.a === p ? 1 : near(d.a)*0.4);
    else if (type === 'step') A.play('step', d.a === p ? 0.35 : near(d.a)*0.7);
    else if (type === 'count') { this.hud.message(String(d.n), 0.8); A.play('count'); }
    else if (type === 'go') { this.hud.message('BOSHLANDI!', 1); A.play('go'); }
    else if (type === 'zone') A.play('zone', d.team === p.team ? 1 : 0.4);
    else if (type === 'roundEnd' || type === 'matchEnd') {
      A.play(d.winner === p.team ? 'win' : 'lose');
      this.enableControls(false); this.hud.scoreboard(false);
      this.menu.show(type === 'roundEnd' ? 'round' : 'result', { winner: d.winner });
    }
  }
  frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - this.last)/1000)); this.last = now;
    this.tick(dt); this.draw(dt);
    requestAnimationFrame(t => this.frame(t));
  }
  tick(dt) {
    this.time += dt;
    const m = this.match;
    if (!m || this.paused) return;
    const p = m.player;
    if (p.alive && (m.state === 'live')) {
      (this.platform === 'mobile' ? this.touch : this.desktop).fill(p.intent);
      this.assist(dt);
    }
    m.update(dt);
    this.fx.update(dt); this.fx.ambient(p.pos, this.map.ambience, dt);
  }
  draw(dt) {
    const R = this.renderer, m = this.match, map = this.map;
    const items = [{ geo: map.geo }], view = [];
    let camera;
    this.fx.density = R.q.particles;
    if (!m) {
      const a = this.time*0.06;
      camera = { pos: [Math.sin(a)*13, 4.2, Math.cos(a)*13], yaw: a, pitch: -0.2, fov: 1.05 };
      for (const s of this.showcase) items.push(...s.anim.pose(s.a, this.parts[s.team][0], dt));
    } else {
      const p = m.player, v = this.view, live = !this.paused;
      v.aim = damp(v.aim, p.aiming && p.alive ? 1 : 0, 14, dt);
      v.kick = damp(v.kick, 0, 12, dt);
      const speed = Math.hypot(p.vel[0], p.vel[2]);
      if (live && p.grounded) v.bob += dt*speed*1.9;
      v.eye = damp(v.eye ?? p.height, p.height, 14, dt);
      const bobY = Math.sin(v.bob*2)*0.022*Math.min(speed/4, 1)*(1-v.aim);
      const fov = (settings.fov*Math.PI/180) * (1 - v.aim*0.38) * (p.sprinting || p.boost > 0 ? 1.07 : 1);
      // widen the vertical FOV on very wide phone screens less aggressively
      const aspect = this.canvas.width/this.canvas.height;
      const vfov = 2*Math.atan(Math.tan(fov/2) * Math.min(1, 1.6/aspect) * (aspect < 1 ? 1.3 : 0.9));
      camera = p.alive
        ? { pos: [p.pos[0], p.pos[1] + v.eye - 0.17 + bobY, p.pos[2]], yaw: p.yaw, pitch: p.pitch, fov: vfov }
        : { pos: [p.pos[0] + Math.sin(p.yaw)*3, p.pos[1]+3, p.pos[2] + Math.cos(p.yaw)*3], yaw: p.yaw, pitch: -0.65, fov: vfov };
      for (const a of m.actors) {
        if (a === p && a.alive) continue;
        items.push(...this.anims[a.id].pose(a, this.parts[a.team][a.slot], live ? dt : 0));
        if (a.alive && (a.shield > 0 || a.protect > 0))
          items.push({ geo: this.shieldGeo, model: M.trs(a.pos[0], a.pos[1], a.pos[2]), alpha: 0.2, noShadow: true });
      }
      for (const b of this.fx.beams) items.push({ geo: this.beamGeo[b.color], model: beamMatrix(b.from, b.to), noShadow: true });
      if (p.alive) {
        const base = M.mul(M.mul(M.translate(...camera.pos), M.rotY(p.yaw)), M.rotX(p.pitch));
        const dip = p.reload > 0 ? Math.sin(Math.min(1, (1.5-p.reload)/1.5)*Math.PI) : 0;
        const x = (0.17 - v.aim*0.17) * Math.min(1, aspect/1.5), y = -0.165 + v.aim*0.075 + bobY*0.6 - dip*0.14 - (p.sprinting ? 0.05 : 0);
        view.push({ geo: this.viewGeo[p.team], model: M.mul(M.mul(base, M.trs(x, y, -0.56 + v.kick*0.05, 0.06*(1-v.aim), v.kick*0.09 - dip*0.6)), SMALL) });
      }
      this.hud.update(m, camera, dt);
    }
    R.render({ env: map.env, camera, items, view, points: this.fx.points(), time: this.time });
  }
}
