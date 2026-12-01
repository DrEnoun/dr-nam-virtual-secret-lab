// Bonus game — Bacteria Blaster: bacteria swim around; shoot only the ones that match the order.
import { bug } from './art.js';

const ROUNDS = [
  { q: ['Tembak semua bakteria BULAT (kokus)!', 'Shoot all the ROUND bacteria (cocci)!'], ok: b => b.s === 'c',
    hint: ['Itu bukan bulat. Cari sel yang bulat seperti bola.', 'That one is not round. Look for ball-shaped cells.'] },
  { q: ['Tembak semua bakteria Gram − (merah jambu)!', 'Shoot all the Gram − (pink) bacteria!'], ok: b => b.g === '-',
    hint: ['Ungu = Gram +. Cari yang merah jambu.', 'Purple = Gram +. Look for the pink ones.'] },
  { q: ['Tembak ROD Gram + sahaja (rod ungu)!', 'Shoot only Gram + RODS (purple rods)!'], ok: b => b.g === '+' && b.s === 'b',
    hint: ['Mesti dua-dua: bentuk rod DAN warna ungu.', 'It must be both: rod-shaped AND purple.'] },
];
const NEED = 5, TOTAL = 13, TIME = 30;

export function blaster(body, A) {
  const { T, sound, says, btn, say, finish, addCleanup, runCleanup } = A;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let r = 0, pts = 0, max = 0;

  function round() {
    runCleanup();
    const R = ROUNDS[r];
    // make a mix with exactly NEED correct cells
    const pool = [];
    for (const s of ['c', 'b', 's']) for (const g of ['+', '-']) pool.push({ s, g });
    const good = pool.filter(R.ok), bad = pool.filter(b => !R.ok(b));
    const list = [];
    for (let i = 0; i < NEED; i++) list.push({ ...good[i % good.length] });
    for (let i = 0; i < TOTAL - NEED; i++) list.push({ ...bad[Math.floor(Math.random() * bad.length)] });
    max += NEED * 10;
    let hits = 0, left = TIME, over = false;

    body.innerHTML = `
      <div class="mm-hud glass mm-bhud"><span class="tag">${T(['Pusingan', 'Round'])} ${r + 1} / ${ROUNDS.length}</span><b class="mm-bq">🎯 ${T(R.q)}</b><span class="mm-bstat"><span id="bt">${TIME} s</span> · ${T(['Kena', 'Hits'])} <span id="bh">0</span>/${NEED} · ${T(['Mata', 'Points'])} <span id="bp">${pts}</span></span></div>
      <div class="mm-arena glass" id="arena"><div class="mm-over" id="over" hidden></div></div>
      ${says(T(['<b>Bidik</b> dengan jari telunjuk dan <b>tembak</b> (jatuhkan ibu jari). Tembakan betul +10, salah −5. (Atau klik / ketuk.)', '<b>Aim</b> with your index finger and <b>shoot</b> (drop your thumb). Right shot +10, wrong shot −5. (Or click / tap.)']))}`;
    A.guardLogos(body);
    const arena = body.querySelector('#arena');
    let W = arena.clientWidth, H = arena.clientHeight;
    const size = () => Math.max(70, Math.min(120, W / 9));
    const bugs = list.map(b => {
      const el = document.createElement('button');
      el.className = 'mm-bug'; el.setAttribute('data-target', ''); el.type = 'button';
      el.innerHTML = bug(b.s, b.g);
      el.setAttribute('aria-label', `${b.s === 'c' ? 'coccus' : b.s === 'b' ? 'bacillus' : 'spirillum'} Gram ${b.g}`);
      arena.appendChild(el);
      const sp = (reduced ? 40 : 75) * (0.7 + Math.random() * 0.6);
      const a = Math.random() * Math.PI * 2;
      const o = { ...b, el, x: Math.random() * Math.max(1, W - size()), y: Math.random() * Math.max(1, H - size() * 0.7), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dead: false };
      el.addEventListener('click', () => shoot(o));
      return o;
    });
    const ro = new ResizeObserver(() => { W = arena.clientWidth; H = arena.clientHeight; });
    ro.observe(arena);

    function shoot(o) {
      if (over || o.dead) return;
      if (R.ok(o)) {
        o.dead = true; hits++; pts += 10; sound.pop();
        o.el.classList.add('is-pop');
        setTimeout(() => o.el.remove(), 300);
        if (hits >= NEED) end(true);
      } else {
        pts = Math.max(0, pts - 5); sound.wrong();
        o.el.classList.remove('mm-shake'); void o.el.offsetWidth; o.el.classList.add('mm-shake');
        say(body, `<b>${T(['✗ Alamak! ', '✗ Oops! '])}</b>${T(R.hint)}`);
      }
      body.querySelector('#bh').textContent = hits;
      body.querySelector('#bp').textContent = pts;
    }

    let raf = 0, last = performance.now();
    const step = now => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const s = size();
      for (const o of bugs) {
        if (o.dead) continue;
        o.x += o.vx * dt; o.y += o.vy * dt;
        if (o.x < 0) { o.x = 0; o.vx = Math.abs(o.vx); }
        if (o.x > W - s) { o.x = W - s; o.vx = -Math.abs(o.vx); }
        if (o.y < 0) { o.y = 0; o.vy = Math.abs(o.vy); }
        if (o.y > H - s * 0.7) { o.y = H - s * 0.7; o.vy = -Math.abs(o.vy); }
        o.el.style.width = s + 'px';
        o.el.style.transform = `translate(${o.x}px, ${o.y}px)`;
      }
      if (!over) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    const iv = setInterval(() => { left--; const t = body.querySelector('#bt'); if (t) t.textContent = left + ' s'; if (left <= 5 && left > 0) sound.tick(); if (left <= 0) end(false); }, 1000);
    addCleanup(() => { cancelAnimationFrame(raf); clearInterval(iv); ro.disconnect(); });

    function end(all) {
      if (over) return;
      over = true; clearInterval(iv); cancelAnimationFrame(raf);
      sound.correct();
      // reveal the ones that were missed
      bugs.forEach(o => { if (!o.dead && R.ok(o)) o.el.classList.add('is-missed'); });
      const ov = body.querySelector('#over');
      ov.hidden = false;
      ov.innerHTML = `<div class="sticker-static mm-overcard"><h3>${all ? T(['Pusingan selesai! 🎉', 'Round complete! 🎉']) : T(['Masa tamat!', 'Time’s up!'])}</h3><p>${T(['Kena', 'Hits'])}: ${hits}/${NEED}${!all ? ' · ' + T(['Yang bercahaya = terlepas', 'Glowing ones = missed']) : ''}</p><div class="lw-actions">${btn(r + 1 < ROUNDS.length ? T(['Pusingan seterusnya →', 'Next round →']) : T(['Lihat markah', 'See score']), 'mm-go', 'id="bnx"')}</div></div>`;
      ov.querySelector('#bnx').addEventListener('click', () => { r++; r < ROUNDS.length ? round() : finish(100 * pts / max, T([`Mata: ${pts} / ${max}`, `Points: ${pts} / ${max}`])); }, { once: true });
    }
  }
  round();
}
