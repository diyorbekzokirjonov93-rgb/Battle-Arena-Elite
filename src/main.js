import { Game } from './core/game.js';

const root = document.getElementById('app');
try { window.__arena = new Game(root); }
catch (err) {
  console.error(err);
  root.innerHTML = `<p style="padding:30px">O‘yin ishga tushmadi: ${err.message}. Brauzeringizda WebGL2 va apparat tezlashtirish yoqilganini tekshiring.</p>`;
}
