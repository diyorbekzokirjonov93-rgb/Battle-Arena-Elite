import { settings, save } from '../core/settings.js';
import { MAPS } from '../maps/index.js';
import { TEAMS } from '../characters/human.js';
import { table } from './hud.js';

const back = (to) => `<button class="ghost" data-go="${to}">← Orqaga</button>`;
const card = (key, value, title, desc, sel, extra = '') =>
  `<button class="card ${sel ? 'sel' : ''} ${extra}" data-set="${key}" data-val="${value}"><b>${title}</b><span>${desc}</span></button>`;
const chips = (key, list, cur) => `<div class="chips">${list.map(([v, t]) => `<button class="chip ${String(cur) === String(v) ? 'sel' : ''}" data-set="${key}" data-val="${v}">${t}</button>`).join('')}</div>`;

export class Menu {
  constructor(root, game) {
    this.game = game;
    this.cfg = { size: 2, map: 'industrial', team: 0, minutes: 5, rounds: 1, difficulty: 'normal' };
    this.el = document.createElement('div'); this.el.id = 'menu'; root.appendChild(this.el);
    this.tab = 'graphics';
    this.el.addEventListener('click', e => this.click(e));
    this.el.addEventListener('input', e => this.input(e));
  }
  show(name, data) { this.name = name; this.data = data ?? this.data; this.el.hidden = false; this.el.className = name; this.el.innerHTML = `<div class="panel">${this[name]()}</div>`; }
  hide() { this.el.hidden = true; this.name = null; }
  click(e) {
    const b = e.target.closest('button'); if (!b) return;
    const g = this.game, { go, set, val, act } = b.dataset;
    g.audio.unlock(); g.audio.play('click');
    if (go) { if (go === 'settings') this.from = this.name; return this.show(go); }
    if (set) {
      if (set === 'platform') {
        g.platform = val; document.body.dataset.platform = val;
        if (val === 'mobile') {
          if (settings.quality === 'medium' && !localStorage_has()) { settings.quality = 'low'; g.renderer.setQuality('low'); }
          try { document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); } catch { /* optional */ }
        }
        return this.show('main');
      }
      if (set === 'tab') this.tab = val;
      else if (set === 'quality') { settings.quality = val; g.renderer.setQuality(val); save(); }
      else if (set === 'invertY' || set === 'aimAssist') { settings[set] = val === 'true'; save(); }
      else {
        this.cfg[set] = ['map', 'difficulty'].includes(set) ? val : Number(val);
        if (set === 'map') g.loadMap(val);
      }
      return this.show(this.name);
    }
    if (act === 'start') g.start({ ...this.cfg });
    if (act === 'resume') g.resume();
    if (act === 'restart') g.start({ ...g.config });
    if (act === 'next') g.nextRound();
    if (act === 'quit') g.quit();
    if (act === 'back') this.show(this.from || 'main');
  }
  input(e) {
    const k = e.target.dataset.range; if (!k) return;
    settings[k] = Number(e.target.value); save(); this.game.audio.volumes();
    e.target.nextElementSibling.textContent = k === 'fov' ? settings[k] + '°' : Math.round(settings[k]*100) + '%';
  }
  platform() {
    return `<h1>BATTLE ARENA <em>ELITE</em></h1><p>Lazer-teg arenasi. Qurilmangizni tanlang.</p>
    <div class="row big">${card('platform','desktop','DESKTOP MODE','Klaviatura va sichqoncha')}${card('platform','mobile','MOBILE MODE','Sensorli boshqaruv, gorizontal ekran')}</div>`;
  }
  main() {
    return `<h1>BATTLE ARENA <em>ELITE</em></h1><p>Sun’iy intellekt raqiblariga qarshi oflayn o‘yin</p>
    <div class="col"><button class="primary" data-go="mode">O‘YNASH</button><button data-go="settings">SOZLAMALAR</button><button data-go="platform">PLATFORMANI ALMASHTIRISH</button></div>`;
  }
  mode() {
    const c = this.cfg;
    return `<h2>O‘yin rejimi</h2><div class="row">${card('size',1,'1 VS 1','Ikki o‘yinchi', c.size === 1)}${card('size',2,'2 VS 2','To‘rt o‘yinchi', c.size === 2)}${card('size',3,'3 VS 3','Olti o‘yinchi', c.size === 3)}</div>
    <footer>${back('main')}<button class="primary" data-go="mapsel">Davom etish →</button></footer>`;
  }
  mapsel() {
    return `<h2>Xarita</h2><div class="row">${Object.entries(MAPS).map(([id, m]) => card('map', id, m.title, m.desc, this.cfg.map === id, 'map-' + id)).join('')}</div>
    <footer>${back('mode')}<button class="primary" data-go="teamsel">Davom etish →</button></footer>`;
  }
  teamsel() {
    const n = this.cfg.size - 1;
    return `<h2>Jamoa</h2><div class="row">${TEAMS.map((t, i) => card('team', i, t.name, `${i ? 'To‘q sariq' : 'Ko‘k'} forma · Siz va ${n} ta AI sherik`, this.cfg.team === i, 't' + i)).join('')}</div>
    <footer>${back('mapsel')}<button class="primary" data-go="setup">Davom etish →</button></footer>`;
  }
  setup() {
    const c = this.cfg;
    return `<h2>O‘yin sozlamasi</h2>
    <label>Raund davomiyligi</label>${chips('minutes', [[3,'3 daqiqa'],[5,'5 daqiqa'],[10,'10 daqiqa']], c.minutes)}
    <label>Raundlar</label>${chips('rounds', [[1,'1 raund'],[3,'3 raunddan eng yaxshisi']], c.rounds)}
    <label>AI darajasi</label>${chips('difficulty', [['easy','Oson'],['normal','O‘rta'],['hard','Qiyin']], c.difficulty)}
    <p class="note">${c.size} VS ${c.size} · ${MAPS[c.map].title} · ${TEAMS[c.team].name}<br>Maqsad: raqiblarni nokaut qiling yoki markaziy halqani yolg‘iz ushlab turing.</p>
    <footer>${back('teamsel')}<button class="primary" data-act="start">BOSHLASH</button></footer>`;
  }
  settings() {
    const s = settings, t = this.tab;
    const slider = (k, label, min, max, step) => `<label>${label}</label><div class="slider"><input type="range" data-range="${k}" min="${min}" max="${max}" step="${step}" value="${s[k]}" aria-label="${label}"><output>${k === 'fov' ? s[k] + '°' : Math.round(s[k]*100) + '%'}</output></div>`;
    const keys = [['W A S D','Yurish'],['Sichqoncha','Kamera'],['Chap tugma','Energiya impulsi'],['O‘ng tugma','Nishonga olish'],['Shift','Yugurish'],['Space','Sakrash'],['C / Ctrl','O‘tirish'],['Q','Qalqon'],['E','Tezlik'],['R','Quvvatlash'],['Tab','Hisob jadvali'],['Esc / P','Pauza']];
    const body = {
      graphics: `<label>Grafika sifati</label>${chips('quality', [['low','LOW'],['medium','MEDIUM'],['high','HIGH']], s.quality)}${slider('fov','Ko‘rish burchagi',60,95,1)}`,
      audio: slider('master','Umumiy ovoz',0,1,0.05) + slider('sfx','Effektlar',0,1,0.05) + slider('ambient','Atrof-muhit',0,1,0.05),
      desktop: `${slider('sens','Sezgirlik',0.3,2.5,0.05)}<label>Vertikal o‘qni teskari qilish</label>${chips('invertY', [[false,'Yo‘q'],[true,'Ha']], s.invertY)}<dl>${keys.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`,
      mobile: `${slider('sens','Sezgirlik',0.3,2.5,0.05)}<label>Nishonga yordam</label>${chips('aimAssist', [[true,'Yoqilgan'],[false,'O‘chirilgan']], s.aimAssist)}<p class="note">Chapda — joystik. O‘ng tomonni suring — kamera. IMPULS tugmasini bosib turib surish ham mumkin. NISHON, O‘TIRISH va YUGURISH bir bosishda yoqiladi/o‘chadi.</p>`,
    }[t];
    return `<h2>Sozlamalar</h2>${chips('tab', [['graphics','Grafika'],['audio','Ovoz'],['desktop','Desktop boshqaruv'],['mobile','Mobil boshqaruv']], t)}${body}<footer><button class="primary" data-act="back">Tayyor</button></footer>`;
  }
  pause() {
    return `<h2>Pauza</h2><div class="col"><button class="primary" data-act="resume">DAVOM ETTIRISH</button><button data-act="restart">QAYTA BOSHLASH</button><button data-go="settings">SOZLAMALAR</button><button data-act="quit">ASOSIY MENYU</button></div>`;
  }
  verdict(w) { return w < 0 ? 'DURANG' : w === this.game.match.player.team ? 'G‘ALABA' : 'MAG‘LUBIYAT'; }
  round() {
    const m = this.game.match;
    return `<h2>${m.round}-raund: ${this.verdict(this.data.winner)}</h2><p>Raundlar: ${m.wins[0]} : ${m.wins[1]}</p>${table(m)}<footer><button class="ghost" data-act="quit">Asosiy menyu</button><button class="primary" data-act="next">Keyingi raund →</button></footer>`;
  }
  result() {
    const m = this.game.match, w = this.data.winner;
    const mvp = [...m.actors].sort((a, b) => b.stats.elims - a.stats.elims || b.stats.damage - a.stats.damage)[0];
    return `<h1 class="${w === m.player.team ? 'win' : 'lose'}">${this.verdict(w)}</h1>
    <p>${m.history.map((h, i) => `${i+1}-raund ${h.score[0]}:${h.score[1]}`).join(' · ')} · Eng yaxshi o‘yinchi: ${mvp.name}</p>${table(m)}
    <footer><button class="ghost" data-act="quit">Asosiy menyu</button><button class="primary" data-act="restart">QAYTA O‘YNASH</button></footer>`;
  }
}
const localStorage_has = () => { try { return !!localStorage.getItem('battle-arena-elite'); } catch { return false; } };
