// STEM Tour — Microbe Mission (microbiology station game, Modul 3 STI).
// Four missions that match the tour stations:
//   1 Gram staining  — pinch a stain bottle and drop it on the slide (or shoot / tap the bottle)
//   2 Microscope     — pinch the focus knob to sharpen the view, then shoot Gram +/− and the cell shape
//   3 Glo Germ       — pinch to hold the soap, move your hand to scrub the glowing germs away (20 s)
//   4 Growth & AST   — shoot the antibiotic disc with the biggest (or no) clear zone, then growth questions
// Bonus games: Bacteria Blaster, Bacteria Sorting, 3D Bacteria Anatomy and 3D Bacteria Lab (lab3d.js — real NIH 3D models).
// Mouse, touch and pen work everywhere. Each mission scores up to 100 (total 400).
import { makeDraggable } from '../../drag.js';
import { guardLogos } from '../../ui.js';
import { blaster } from './blaster.js';
import { sorting } from './sort.js';
import { anatomy } from './anatomy.js';
import { lab3d } from './lab3d.js';

const KEY = 'drnam.microbe.board';
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rnd = (a, b) => a + Math.random() * (b - a);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const getBoard = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const setBoard = a => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* fine */ } };

function loadCss() {
  for (const [id, href] of [['lewis-css', 'css/lewis.css'], ['microbe-css', 'css/microbe.css']]) {
    if (document.getElementById(id)) continue;
    const link = document.createElement('link');
    link.id = id; link.rel = 'stylesheet'; link.href = href;
    document.head.appendChild(link);
  }
}

const ICONS = [
  '<svg viewBox="0 0 48 48"><rect x="4" y="16" width="40" height="16" rx="3" fill="#dff1f6" stroke="#231f20" stroke-width="2.5"/><circle cx="17" cy="24" r="5" fill="#5b2a86"/><circle cx="31" cy="24" r="5" fill="#fc7a7a"/></svg>',
  '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="19" fill="#f7f1e3" stroke="#231f20" stroke-width="3"/><circle cx="18" cy="20" r="3.5" fill="#5b2a86"/><circle cx="23" cy="17" r="3.5" fill="#5b2a86"/><rect x="21" y="27" width="14" height="6" rx="3" fill="#fc7a7a"/></svg>',
  '<svg viewBox="0 0 48 48"><rect x="2" y="2" width="44" height="44" rx="12" fill="#14123d"/><path d="M14 38V22M20 36V12M26 36V10M32 36V13M36 37V22" stroke="#4b4a92" stroke-width="6" stroke-linecap="round"/><circle cx="20" cy="13" r="3" fill="#d4ff3a"/><circle cx="32" cy="15" r="3" fill="#d4ff3a"/><circle cx="25" cy="30" r="3" fill="#d4ff3a"/></svg>',
  '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="#e6cf7e" stroke="#231f20" stroke-width="3"/><circle cx="16" cy="17" r="8" fill="#fbf4d8"/><circle cx="16" cy="17" r="3" fill="#fff" stroke="#231f20"/><circle cx="32" cy="31" r="3" fill="#fff" stroke="#231f20"/></svg>',
  '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="none" stroke="#d4ff3a" stroke-width="3"/><path d="M24 2v10M24 36v10M2 24h10M36 24h10" stroke="#d4ff3a" stroke-width="3"/><rect x="13" y="18" width="22" height="12" rx="6" fill="#e2457a" stroke="#231f20" stroke-width="2.5"/></svg>',
  '<svg viewBox="0 0 48 48"><rect x="3" y="28" width="18" height="16" rx="3" fill="#5b2a86" stroke="#231f20" stroke-width="2.5"/><rect x="27" y="28" width="18" height="16" rx="3" fill="#e2457a" stroke="#231f20" stroke-width="2.5"/><circle cx="14" cy="12" r="6" fill="#5b2a86" stroke="#231f20" stroke-width="2.5"/><rect x="25" y="7" width="18" height="10" rx="5" fill="#e2457a" stroke="#231f20" stroke-width="2.5"/><path d="M14 19v6M34 18v7" stroke="#d4ff3a" stroke-width="3" stroke-linecap="round"/></svg>',
  '<svg viewBox="0 0 48 48"><rect x="5" y="14" width="30" height="20" rx="10" fill="#9b7bd6" fill-opacity=".5" stroke="#5eead4" stroke-width="3"/><path d="M10 24q4-5 8 0t8 0" stroke="#d4ff3a" stroke-width="2.5" fill="none"/><circle cx="28" cy="20" r="2.5" fill="none" stroke="#ffb938" stroke-width="2"/><path d="M35 24q3-4 5 0t5 0" stroke="#e3eef8" stroke-width="2.5" fill="none"/></svg>',
  '<svg viewBox="0 0 48 48"><circle cx="11" cy="15" r="6" fill="#7b3fb0" stroke="#231f20" stroke-width="2"/><circle cx="20" cy="11" r="6" fill="#7b3fb0" stroke="#231f20" stroke-width="2"/><circle cx="17" cy="21" r="6" fill="#7b3fb0" stroke="#231f20" stroke-width="2"/><rect x="26" y="9" width="19" height="10" rx="5" fill="#ff5c93" stroke="#231f20" stroke-width="2"/><path d="M6 37q4-7 8 0t8 0t8 0t8 0t8 0" fill="none" stroke="#ff5c93" stroke-width="4" stroke-linecap="round"/><rect x="2" y="27" width="44" height="3" rx="1.5" fill="#d4ff3a"/></svg>',
];

export default function mount(host, ctx) {
  const { sound } = ctx;
  const L = ctx.language === 'ms' ? 0 : 1;
  const T = a => (Array.isArray(a) ? a[L] : a);
  const S = { scores: [null, null, null, null, null, null, null, null], team: '' };
  let alive = true, cleanup = [], saved = false;
  const addCleanup = fn => cleanup.push(fn);
  const runCleanup = () => { cleanup.forEach(f => { try { f(); } catch { /* ignore */ } }); cleanup = []; };

  const MIS = [
    { t: ['Pewarnaan Gram', 'Gram Staining'], s: ['Stesen 1', 'Station 1'], g: ['Cubit & lepas', 'Pinch & drop'], f: m1 },
    { t: ['Pemerhatian Mikroskop', 'Microscope Look'], s: ['Stesen 2', 'Station 2'], g: ['Cubit tombol fokus', 'Pinch the focus knob'], f: m2 },
    { t: ['Glo Germ & Cuci Tangan', 'Glo Germ & Hand Washing'], s: ['Stesen 3', 'Station 3'], g: ['Cubit & gosok', 'Pinch & scrub'], f: m3 },
    { t: ['Pertumbuhan Bakteria & AST', 'Bacterial Growth & AST'], s: ['Stesen 4', 'Station 4'], g: ['Tembak cakera', 'Shoot the disc'], f: m4 },
    { t: ['Penembak Bakteria', 'Bacteria Blaster'], s: ['Bonus', 'Bonus'], g: ['Bidik & tembak', 'Aim & shoot'], f: b => blaster(b, api), bonus: true },
    { t: ['Isih Bakteria', 'Bacteria Sorting'], s: ['Bonus', 'Bonus'], g: ['Cubit & lepas', 'Pinch & drop'], f: b => sorting(b, api), bonus: true },
    { t: ['Anatomi Bakteria 3D', '3D Bacteria Anatomy'], s: ['Bonus', 'Bonus'], g: ['Cubit & pusing', 'Pinch & turn'], f: b => anatomy(b, api), bonus: true },
    { t: ['Makmal Bakteria 3D', '3D Bacteria Lab'], s: ['Bonus', 'Bonus'], g: ['Bentuk · dinding Gram · kuiz', 'Shapes · Gram walls · quiz'], f: b => lab3d(b, api), bonus: true },
  ];
  let curMission = 0;
  const api = {
    T, sound, guardLogos, addCleanup, runCleanup,
    btn: (...a) => btn(...a),
    says: (text, extra) => says(text, extra),
    say: (box, html) => say(box, html),
    finish: (score, note) => finish(curMission, score, note),
  };

  loadCss();
  const root = document.createElement('section');
  root.className = 'mm';
  host.innerHTML = '';
  host.appendChild(root);

  // ---------------------------------------------------------------- shell
  function shell(title, tag, score) {
    root.innerHTML = `
      <header class="lw-top mm-top">
        <div class="lw-badge"><img src="brand/logos/chemistry-with-dr-nam-logo.jpg" alt="Chemistry with Dr. NAM" data-logo="Chemistry with Dr. NAM badge"></div>
        <h2 class="lw-title"><span>${title}</span>${tag ? `<span class="tag">${tag}</span>` : ''}</h2>
        ${score != null ? `<span class="mm-score">${score}</span>` : ''}
      </header>
      <div class="mm-body"></div>`;
    guardLogos(root);
    return root.querySelector('.mm-body');
  }
  const says = (text, extra = '') => `<div class="lw-bubble mm-says ${extra}"><div class="drnam-says__avatar"><img src="brand/logos/chemistry-with-dr-nam-logo.jpg" alt="" data-logo="Dr. NAM"></div><div class="drnam-says__bubble sticker-static"><p class="drnam-says__name">${T(['Dr. NAM kata', 'Dr. NAM says'])}</p><p class="drnam-says__text">${text}</p></div></div>`;
  const btn = (label, cls = '', attrs = '') => `<button class="sticker ${cls}" data-target ${attrs}>${label}</button>`;
  const say = (box, html) => { const t = box.querySelector('.mm-says .drnam-says__text'); if (t) t.innerHTML = html; };

  // ---------------------------------------------------------------- home
  function home() {
    runCleanup();
    const body = shell(T(['Misi Mikrob', 'Microbe Mission']), T(['Jelajah STEM', 'STEM Tour']));
    const next = S.scores.findIndex((s, k) => s === null && !MIS[k].bonus);
    body.innerHTML = `
      ${says(T(['Selamat datang, saintis muda! Selesaikan 4 misi makmal mikrobiologi. Tunjuk dengan jari untuk membidik, <b>tembak</b> untuk memilih, dan <b>cubit</b> untuk memegang.', 'Welcome, young scientists! Finish 4 microbiology lab missions. Point to aim, <b>shoot</b> to select and <b>pinch</b> to hold.']))}
      <div class="mm-team glass"><label for="mm-team">${T(['Nama pasukan', 'Team name'])}</label><input id="mm-team" maxlength="30" autocomplete="off" value="${esc(S.team)}" placeholder="${T(['cth. Pasukan Bakteria Hebat', 'e.g. Team Super Bacteria'])}"></div>
      <h3 class="mm-sect">${T(['Misi stesen', 'Station missions'])}</h3>
      <div class="mm-grid">${cardsFor(MIS.map((m, i) => i).filter(i => !MIS[i].bonus))}</div>
      <h3 class="mm-sect">${T(['⭐ Permainan bonus', '⭐ Bonus games'])}</h3>
      <div class="mm-grid">${cardsFor(MIS.map((m, i) => i).filter(i => MIS[i].bonus))}</div>
      <div class="lw-actions mm-actions">${btn(T(['Lihat keputusan', 'See results']), 'mm-go', 'id="mm-results"')}</div>`;
    function cardsFor(ids) { return ids.map(i => { const m = MIS[i];
        const sc = S.scores[i];
        return `<button class="sticker mm-card ${sc !== null ? 'is-done' : ''} ${i === next ? 'is-next' : ''}" data-target data-i="${i}">
          <span class="mm-card__icon">${ICONS[i]}</span>
          <span class="mm-card__text"><small>${T(m.s)} · ${T(m.g)}</small><b>${T(m.t)}</b></span>
          <span class="mm-card__score">${sc !== null ? sc + '/100' : T(['Mula', 'Start'])}</span>
        </button>`; }).join(''); }
    guardLogos(body);
    const inp = body.querySelector('#mm-team');
    inp.addEventListener('input', () => { S.team = inp.value; saved = false; });
    body.querySelectorAll('.mm-card').forEach(b => b.addEventListener('click', () => { sound.select(); open(+b.dataset.i); }));
    body.querySelector('#mm-results').addEventListener('click', results);
  }

  function open(i) {
    runCleanup();
    curMission = i;
    const body = shell(T(MIS[i].t), T(MIS[i].s), S.scores.reduce((a, s) => a + (s || 0), 0) + ' / ' + MIS.length * 100);
    root.querySelector('.mm-top').insertAdjacentHTML('beforeend', btn('← ' + T(['Misi', 'Missions']), 'mm-back', 'id="mm-back"'));
    root.querySelector('#mm-back').addEventListener('click', home);
    MIS[i].f(body, i);
  }

  function finish(i, score, note) {
    runCleanup();
    score = Math.max(0, Math.min(100, Math.round(score)));
    S.scores[i] = Math.max(S.scores[i] ?? 0, score);
    sound.correct();
    ctx.report?.({ level: 'mission' + (i + 1), score, total: 100 });
    let next = S.scores.findIndex((s, k) => s === null && !!MIS[k].bonus === !!MIS[i].bonus);
    if (next < 0 && !MIS[i].bonus) next = S.scores.findIndex(s => s === null);
    const body = shell(T(MIS[i].t), T(MIS[i].s));
    body.innerHTML = `<div class="lw-center mm-center glass">
      <p class="eyebrow">${T(['Misi selesai!', 'Mission complete!'])}</p>
      <div class="lw-bignum">${score}<small>/100</small></div>
      <p>${note || ''}</p>
      <div class="lw-actions">${btn(T(['Main semula', 'Play again']), '', 'id="mm-again"')}${next >= 0 ? btn(MIS[next].bonus && !MIS[i].bonus ? T(['⭐ Main bonus →', '⭐ Play a bonus game →']) : T(['Misi seterusnya →', 'Next mission →']), 'mm-go', 'id="mm-next"') : ''}${next < 0 || MIS[next].bonus ? btn(T(['Lihat keputusan', 'See results']), next < 0 ? 'mm-go' : '', 'id="mm-res"') : ''}${btn(T(['Peta misi', 'Mission map']), '', 'id="mm-map"')}</div></div>`;
    body.querySelector('#mm-again').addEventListener('click', () => open(i));
    body.querySelector('#mm-map').addEventListener('click', home);
    body.querySelector('#mm-next')?.addEventListener('click', () => open(next));
    body.querySelector('#mm-res')?.addEventListener('click', results);
  }

  // A question card: shoot or tap an answer. done(correct)
  function quiz(box, q, opts, ans, why, done) {
    const d = document.createElement('div');
    d.className = 'mm-quiz glass';
    const order = shuffle(opts.map((o, k) => k));
    d.innerHTML = `<h3>${T(q)}</h3><div class="mm-opts">${order.map(k => `<button class="sticker mm-opt" data-target data-k="${k}">${T(opts[k])}</button>`).join('')}</div><div class="mm-why" hidden></div>`;
    box.innerHTML = '';
    box.appendChild(d);
    d.querySelectorAll('.mm-opt').forEach(b => b.addEventListener('click', () => {
      if (d.dataset.done) return;
      d.dataset.done = '1';
      const k = +b.dataset.k, ok = k === ans;
      ok ? sound.correct() : sound.wrong();
      d.querySelectorAll('.mm-opt').forEach(x => { x.disabled = true; if (+x.dataset.k === ans) x.classList.add('is-right'); });
      if (!ok) b.classList.add('is-wrong');
      const w = d.querySelector('.mm-why');
      w.hidden = false;
      w.innerHTML = `${says(`<b>${ok ? T(['✓ Betul! ', '✓ Correct! ']) : T(['✗ Hampir! ', '✗ Not quite! '])}</b>${T(why)}`)}<div class="lw-actions">${btn(T(['Teruskan →', 'Continue →']), 'mm-go', 'id="mm-cont"')}</div>`;
      guardLogos(w);
      w.querySelector('#mm-cont').addEventListener('click', e => { if (e.currentTarget.disabled) return; e.currentTarget.disabled = true; done(ok); }, { once: true });
    }));
  }

  // ---------------------------------------------------------------- Mission 1: Gram stain
  function m1(body) {
    const R = {
      cv: { n: ['Kristal ungu', 'Crystal violet'], c: '#5b2a86', r: ['Pewarna utama — semua sel jadi ungu.', 'Primary stain — every cell turns purple.'] },
      io: { n: ['Iodin Gram', 'Gram’s iodine'], c: '#9a5b13', r: ['Mordan — "mengunci" warna ungu di dalam sel.', 'Mordant — "locks" the purple dye inside the cell.'] },
      al: { n: ['Alkohol', 'Alcohol'], c: '#bfe0ea', r: ['Penyahwarna — mencuci warna ungu daripada sesetengah sel. Perhatikan sel yang mana!', 'Decolouriser — washes the purple out of some cells. Watch which one!'] },
      sa: { n: ['Safranin', 'Safranin'], c: '#e2457a', r: ['Pewarna balas — mewarnakan sel yang telah hilang warna ungu.', 'Counterstain — colours any cell that lost its purple.'] },
    };
    const ord = ['cv', 'io', 'al', 'sa'];
    const hint = [['Mula dengan pewarna utama yang berwarna ungu.', 'Start with the purple primary stain.'], ['Sekarang "kunci" warna ungu itu.', 'Now "lock" the purple colour in.'], ['Sekarang cuci warna keluar dari sel berdinding nipis.', 'Now wash the colour out of thin-walled cells.'], ['Akhir sekali, warnakan sel yang kini tiada warna.', 'Finally, colour the cells that are now colourless.']];
    const col = [['#f1ece2', '#f1ece2'], ['#7a48a8', '#7a48a8'], ['#40196a', '#40196a'], ['#40196a', '#efe9df'], ['#40196a', '#e2457a']];
    let step = 0, miss = 0;
    const swap = Math.random() < 0.5; // which side the Gram + cell is on (students must predict)
    const cocci = [[60, 62], [74, 56], [70, 72], [84, 68], [56, 78], [88, 52], [98, 64], [78, 86]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8"/>`).join('');
    const rods = [[220, 58, 20], [262, 74, -30], [236, 92, 60], [282, 50, 10], [300, 92, -60], [250, 46, -70]].map(([x, y, a]) => `<rect x="${x - 14}" y="${y - 6}" width="28" height="12" rx="6" transform="rotate(${a} ${x} ${y})"/>`).join('');
    body.innerHTML = `<div class="mm-main mm-main--wide">
      <div class="mm-pic glass">
        <div class="mm-slide mm-slide--3d" id="mm-slide"><div class="mm-g3" id="mm-g3"></div></div>
        <div class="mm-traywrap"><div class="mm-inset"><span>${T(['Slaid', 'Slide'])}</span><svg viewBox="0 0 360 150" role="img" aria-label="Slide"><rect x="6" y="14" width="348" height="104" rx="6" fill="#dff1f6" stroke="#231f20" stroke-width="3"/><g id="gp" stroke="#0003" stroke-width="1.5" fill="${col[0][0]}"${swap ? ' transform="translate(184 0)"' : ''}>${cocci}</g><g id="gn" stroke="#0003" stroke-width="1.5" fill="${col[0][1]}"${swap ? ' transform="translate(-184 0)"' : ''}>${rods}</g><text id="mm-la" x="76" y="143" text-anchor="middle" font-weight="800" font-size="15" fill="currentColor">${T(['Sel A', 'Cell A'])}</text><text id="mm-lb" x="262" y="143" text-anchor="middle" font-weight="800" font-size="15" fill="currentColor">${T(['Sel B', 'Cell B'])}</text></svg></div><div class="mm-tray">${shuffle(ord).map(k => `<div class="mm-slot"><button class="mm-bottle" data-target data-k="${k}"><svg viewBox="0 0 42 64"><rect x="15" y="2" width="12" height="10" rx="2" fill="#231f20"/><path d="M10 14h22l4 8v36a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V22z" fill="${R[k].c}" stroke="#231f20" stroke-width="2.5"/><rect x="10" y="32" width="22" height="14" rx="2" fill="#fff" opacity=".9"/></svg><span>${T(R[k].n)}</span></button></div>`).join('')}</div></div>
      </div>
      <div class="mm-side">
        ${says(T(['<b>Cubit</b> botol pewarna dan bawa ke paparan 3D, kemudian <b>buka tangan</b> untuk menuang. (Atau tembak / ketuk botol.) Ikut urutan yang betul — dan lihat apa yang berlaku di dalam dinding sel!', '<b>Pinch</b> a stain bottle, carry it to the 3D view, then <b>open your hand</b> to pour. (Or shoot / tap the bottle.) Follow the right order — and watch what happens inside the cell wall!']))}
        <ol class="mm-log" id="mm-log"></ol>
        <div class="lw-actions" id="mm-g3act"></div>
        <div id="mm-q"></div>
      </div></div>`;
    guardLogos(body);
    const slide = body.querySelector('#mm-slide');
    // 3D zoom-in of the cell wall (loads on demand; the flat slide still works if 3D is not available)
    let g3 = null;
    import('./gram3d.js').then(m => { if (!alive || !body.querySelector('#mm-g3')) return; g3 = m.createGram3D(body.querySelector('#mm-g3'), T, { swap }); if (!g3) slide.classList.remove('mm-slide--3d'); else addCleanup(() => g3.dispose()); })
      .catch(() => slide.classList.remove('mm-slide--3d'));
    {
      const box = () => body.querySelector('#mm-g3')?.getBoundingClientRect();
      const inBox = (x, y) => { const r = box(); return r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
      const gps = new Set(); // one hand pinching turns the view; two hands pinching zoom (spread apart = zoom in)
      const onGrab = e => { if (g3 && !gps.has(e.detail.player) && inBox(e.detail.x, e.detail.y) && !document.querySelector('.mm-bottle.is-dragging')) { gps.add(e.detail.player); g3.hold(e.detail.player, e.detail.x, e.detail.y); } };
      const onMove = e => { if (g3 && gps.has(e.detail.player)) g3.move(e.detail.player, e.detail.x, e.detail.y); };
      const onRel = e => { if (g3 && gps.has(e.detail.player)) { g3.release(e.detail.player); gps.delete(e.detail.player); } };
      document.addEventListener('gesture-grab', onGrab); document.addEventListener('gesture-move', onMove); document.addEventListener('gesture-release', onRel);
      addCleanup(() => { document.removeEventListener('gesture-grab', onGrab); document.removeEventListener('gesture-move', onMove); document.removeEventListener('gesture-release', onRel); });
    }
    const paint = () => { body.querySelector('#gp').setAttribute('fill', col[step][0]); body.querySelector('#gn').setAttribute('fill', col[step][1]); };
    const home = b => { b.style.left = '0px'; b.style.top = '0px'; };
    const overSlide = (x, y) => { const r = slide.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
    function pour(b) {
      if (b.disabled || step >= 4) return;
      if (g3 && g3.running) { say(body, T(['👀 Tunggu sekejap — tengok dulu animasi 3D!', '👀 Wait a moment — watch the 3D animation first!'])); return; }
      const k = b.dataset.k;
      if (k === ord[step]) {
        step++; paint(); sound.pop();
        if (g3) g3.play(step);
        b.disabled = true; b.classList.add('is-used');
        slide.classList.remove('is-pour'); void slide.offsetWidth; slide.classList.add('is-pour');
        body.querySelector('#mm-log').insertAdjacentHTML('beforeend', `<li><b>${T(R[k].n)}</b> — ${T(R[k].r)}</li>`);
        say(body, T(['✓ Betul! ', '✓ Correct! ']) + T(R[k].r));
        if (step === 4) {
          say(body, T(['Lihat kedua-dua sel! Satu ungu, satu merah jambu. <b>Yang mana Gram +?</b> Buat ramalan anda.', 'Look at both cells! One is purple, one is pink. <b>Which one is Gram +?</b> Make your prediction.']));
          const base = Math.max(10, 50 - miss * 10);
          const showReplay = () => { const a = body.querySelector('#mm-g3act'); if (!a || !g3) return; a.innerHTML = btn(T(['▶ Main semula animasi 3D', '▶ Replay the 3D animation']), 'mm-small', 'id="mm-g3re"'); a.querySelector('#mm-g3re').addEventListener('click', () => g3.replay()); };
          const reveal = () => {
            g3?.reveal();
            const gA = swap ? 'Gram −' : 'Gram +', gB = swap ? 'Gram +' : 'Gram −';
            body.querySelector('#mm-la').textContent = T(['Sel A', 'Cell A']) + ' = ' + gA; body.querySelector('#mm-lb').textContent = T(['Sel B', 'Cell B']) + ' = ' + gB;
          };
          Promise.resolve(g3 ? g3.busy : null).then(() => setTimeout(() => alive && quiz(body.querySelector('#mm-q'), ['Ramalan: sel yang mana Gram positif (Gram +)?', 'Predict: which cell is Gram positive (Gram +)?'],
            [['Sel A', 'Cell A'], ['Sel B', 'Cell B']], swap ? 1 : 0,
            [`Sel ${swap ? 'B' : 'A'} kekal UNGU selepas alkohol — peptidoglikannya yang tebal memerangkap pewarna. Jadi ia Gram +. Sel ${swap ? 'A' : 'B'} hilang warna ungu, kemudian safranin menjadikannya MERAH JAMBU — ia Gram −.`, `Cell ${swap ? 'B' : 'A'} stays PURPLE after the alcohol — its thick peptidoglycan traps the dye. So it is Gram +. Cell ${swap ? 'A' : 'B'} lost the purple, then safranin turned it PINK — it is Gram −.`],
            predicted => { reveal(); showReplay(); quiz(body.querySelector('#mm-q'), ['Kenapa bakteria Gram positif kekal ungu?', 'Why do Gram-positive bacteria stay purple?'],
              [['Dinding sel peptidoglikan yang tebal memerangkap pewarna', 'A thick peptidoglycan cell wall traps the dye'], ['Mereka tiada dinding sel', 'They have no cell wall'], ['Mereka lebih besar', 'They are bigger'], ['Mereka suka warna ungu', 'They like purple']], 0,
              ['Gram positif ada dinding peptidoglikan tebal, jadi alkohol tidak dapat mencuci warna ungu. Gram negatif ada dinding nipis + membran luar, jadi warna ungu tercuci dan safranin mewarnakannya merah jambu.', 'Gram-positive cells have a thick peptidoglycan wall, so alcohol cannot wash the purple out. Gram-negative cells have a thin wall plus an outer membrane, so the purple washes out and safranin turns them pink.'],
              ok => finish(0, base + (predicted ? 20 : 0) + (ok ? 30 : 0), T([`Kesilapan urutan: ${miss} · Ramalan ${predicted ? 'betul ✓' : 'salah ✗'}`, `Order mistakes: ${miss} · Prediction ${predicted ? 'right ✓' : 'wrong ✗'}`]))); }), g3 ? 1200 : 500));
        }
      } else {
        miss++; sound.wrong();
        b.classList.remove('mm-shake'); void b.offsetWidth; b.classList.add('mm-shake');
        say(body, `<b>${T(['✗ Belum lagi! ', '✗ Not yet! '])}</b>${T(hint[step])}`);
      }
    }
    body.querySelectorAll('.mm-bottle').forEach(b => {
      let dragged = 0;
      addCleanup(makeDraggable(b, {
        grabRadius: 30,
        onMove: () => { dragged++; slide.classList.toggle('is-hover', true); },
        onDrop: (x, y) => {
          slide.classList.remove('is-hover');
          const moved = dragged > 2; dragged = 0;
          home(b);
          if (moved) { b.dataset.skip = '1'; setTimeout(() => delete b.dataset.skip, 350); if (overSlide(x, y)) pour(b); }
        },
      }));
      b.addEventListener('click', () => { if (!b.dataset.skip) pour(b); });
    });
  }

  // ---------------------------------------------------------------- Mission 2: microscope
  function m2(body) {
    const B = [
      { n: 'Staphylococcus aureus', g: '+', s: 'c', a: 'cluster' }, { n: 'Escherichia coli', g: '-', s: 'b', a: 'rod' },
      { n: 'Streptococcus pyogenes', g: '+', s: 'c', a: 'chain' }, { n: 'Bacillus subtilis', g: '+', s: 'b', a: 'rod' },
      { n: 'Moraxella catarrhalis', g: '-', s: 'c', a: 'pair' }, { n: 'Pseudomonas aeruginosa', g: '-', s: 'b', a: 'rod' },
    ];
    const rounds = shuffle(B);
    let r = 0, pts = 0;
    function field(b) {
      const c = b.g === '+' ? '#4a1f78' : '#df4a7c';
      let s = '';
      if (b.a === 'cluster') for (let g = 0; g < 7; g++) { const x = rnd(60, 240), y = rnd(60, 240); for (let k = 0; k < 6; k++) s += `<circle cx="${x + rnd(-12, 12)}" cy="${y + rnd(-12, 12)}" r="6"/>`; }
      if (b.a === 'chain') for (let g = 0; g < 7; g++) { let x = rnd(50, 230), y = rnd(50, 230); const a = rnd(0, 6.28); for (let k = 0; k < 7; k++) { s += `<circle cx="${x}" cy="${y}" r="5.5"/>`; x += Math.cos(a + k * 0.15) * 11; y += Math.sin(a + k * 0.15) * 11; } }
      if (b.a === 'pair') for (let g = 0; g < 14; g++) { const x = rnd(50, 250), y = rnd(50, 250); s += `<ellipse cx="${x - 5}" cy="${y}" rx="5" ry="6"/><ellipse cx="${x + 6}" cy="${y}" rx="5" ry="6"/>`; }
      if (b.a === 'rod') for (let g = 0; g < 20; g++) { const x = rnd(45, 255), y = rnd(45, 255), a = rnd(0, 180); s += `<rect x="${x - 13}" y="${y - 5}" width="26" height="10" rx="5" transform="rotate(${a} ${x} ${y})"/>`; }
      return `<svg viewBox="0 0 300 300" role="img" aria-label="Microscope view"><defs><clipPath id="mm-cp"><circle cx="150" cy="150" r="140"/></clipPath><radialGradient id="mm-lg"><stop offset=".6" stop-color="#fbf6ea"/><stop offset="1" stop-color="#e9dcc0"/></radialGradient></defs><circle cx="150" cy="150" r="148" fill="#040b17" stroke="#231f20" stroke-width="3"/><g clip-path="url(#mm-cp)"><circle cx="150" cy="150" r="140" fill="url(#mm-lg)"/><g class="mm-cells" fill="${c}" stroke="#0003">${s}</g></g></svg>`;
    }
    function round() {
      runCleanup();
      const b = rounds[r];
      let gs = null, ss = null, focus = Math.random() < 0.5 ? rnd(0.02, 0.2) : rnd(0.8, 0.98);
      const target = rnd(0.4, 0.6);
      body.innerHTML = `<div class="mm-main">
        <div class="mm-pic glass mm-scope">
          <div class="mm-field">${field(b)}</div>
          <div class="mm-knob" id="mm-knob" data-target aria-label="Focus"><span>${T(['Fokus', 'Focus'])}</span><div class="mm-track"><i id="mm-thumb"></i></div></div>
        </div>
        <div class="mm-side">
          <p class="mm-count">${T(['Slaid', 'Slide'])} ${r + 1} / ${rounds.length} · ${T(['Mata', 'Points'])}: ${pts}</p>
          ${says(T(['Imej kabur! <b>Cubit tombol fokus</b> dan gerakkan tangan ke atas atau ke bawah sehingga jelas. (Atau seret tombol.)', 'It is blurry! <b>Pinch the focus knob</b> and move your hand up or down until it is sharp. (Or drag the knob.)']))}
          <div class="mm-ask" id="mm-ask" aria-disabled="true">
            <h3>1. ${T(['Gram positif atau Gram negatif?', 'Gram positive or Gram negative?'])}</h3><div class="mm-two" id="g">${btn('Gram +', 'mm-opt', 'data-v="+"')}${btn('Gram −', 'mm-opt', 'data-v="-"')}</div>
            <h3>2. ${T(['Bentuk sel?', 'Cell shape?'])}</h3><div class="mm-two" id="s">${btn(T(['Kokus (bulat)', 'Coccus (round)']), 'mm-opt', 'data-v="c"')}${btn(T(['Basilus (rod)', 'Bacillus (rod)']), 'mm-opt', 'data-v="b"')}</div>
            <div class="lw-actions">${btn(T(['Semak', 'Check']), 'mm-go', 'id="mm-chk" disabled')}</div>
          </div>
        </div></div>`;
      guardLogos(body);
      const svg = body.querySelector('.mm-field svg'), thumb = body.querySelector('#mm-thumb'), track = body.querySelector('.mm-track'), ask = body.querySelector('#mm-ask');
      let sharp = false;
      const setFocus = v => {
        focus = Math.max(0, Math.min(1, v));
        const blur = sharp ? 0 : Math.abs(focus - target) * 16;
        svg.style.filter = blur ? `blur(${blur.toFixed(1)}px)` : 'none';
        thumb.style.top = `${(1 - focus) * 100}%`;
        const nowSharp = Math.abs(focus - target) * 16 < 1.2;
        if (nowSharp && !sharp) { sharp = true; svg.style.filter = 'none'; sound.correct(); ask.removeAttribute('aria-disabled'); say(body, T(['✓ Jelas! Sekarang kenal pasti bakteria ini.', '✓ Sharp! Now identify these bacteria.'])); }
      };
      setFocus(focus);
      const fromY = y => { const rr = track.getBoundingClientRect(); setFocus(1 - (y - rr.top) / rr.height); };
      // mouse / touch
      let pd = false;
      track.addEventListener('pointerdown', e => { pd = true; track.setPointerCapture(e.pointerId); fromY(e.clientY); });
      track.addEventListener('pointermove', e => { if (pd) fromY(e.clientY); });
      track.addEventListener('pointerup', () => { pd = false; });
      // gesture: pinch near the knob, move up/down
      let gp = null, startY = 0, startF = 0;
      const knob = body.querySelector('#mm-knob');
      const near = (x, y) => { const rr = knob.getBoundingClientRect(); return x > rr.left - 60 && x < rr.right + 60 && y > rr.top - 40 && y < rr.bottom + 40; };
      const onGrab = e => { if (gp === null && near(e.detail.x, e.detail.y)) { gp = e.detail.player; startY = e.detail.y; startF = focus; knob.classList.add('is-held'); sound.tick(); } };
      const onMove = e => { if (gp === e.detail.player) { const h = track.getBoundingClientRect().height; setFocus(startF - (e.detail.y - startY) / h); } };
      const onRel = e => { if (gp === e.detail.player) { gp = null; knob.classList.remove('is-held'); } };
      document.addEventListener('gesture-grab', onGrab); document.addEventListener('gesture-move', onMove); document.addEventListener('gesture-release', onRel);
      addCleanup(() => { document.removeEventListener('gesture-grab', onGrab); document.removeEventListener('gesture-move', onMove); document.removeEventListener('gesture-release', onRel); });
      // a click (shot) on the knob nudges toward sharp, so shooting alone also works
      knob.addEventListener('click', e => { if (e.target.closest('.mm-track')) return; setFocus(focus + (target - focus) * 0.5); });

      const chk = body.querySelector('#mm-chk');
      const pick = (id, set) => body.querySelectorAll(`#${id} .mm-opt`).forEach(o => o.addEventListener('click', () => {
        if (!sharp) { say(body, T(['Fokuskan dahulu! Gunakan tombol fokus.', 'Focus first! Use the focus knob.'])); sound.wrong(); return; }
        if (o.disabled) return;
        body.querySelectorAll(`#${id} .mm-opt`).forEach(x => x.setAttribute('aria-checked', 'false'));
        o.setAttribute('aria-checked', 'true'); sound.select(); set(o.dataset.v); chk.disabled = !(gs && ss);
      }));
      pick('g', v => (gs = v)); pick('s', v => (ss = v));
      chk.addEventListener('click', () => {
        if (chk.disabled) return;
        chk.disabled = true;
        body.querySelectorAll('#mm-ask .mm-opt').forEach(o => (o.disabled = true));
        const ok1 = gs === b.g, ok2 = ss === b.s;
        pts += (ok1 ? 7 : 0) + (ok2 ? 7 : 0);
        ok1 && ok2 ? sound.correct() : sound.wrong();
        body.querySelectorAll('#g .mm-opt').forEach(o => o.classList.add(o.dataset.v === b.g ? 'is-right' : o.getAttribute('aria-checked') === 'true' ? 'is-wrong' : 'x'));
        body.querySelectorAll('#s .mm-opt').forEach(o => o.classList.add(o.dataset.v === b.s ? 'is-right' : o.getAttribute('aria-checked') === 'true' ? 'is-wrong' : 'x'));
        const arr = { cluster: ['berkelompok seperti anggur', 'in grape-like clusters'], chain: ['bersambung seperti rantai', 'in chains'], pair: ['berpasangan', 'in pairs'], rod: ['berbentuk rod', 'rod-shaped'] }[b.a];
        say(body, `<b>${ok1 && ok2 ? T(['✓ Tepat sekali! ', '✓ Spot on! ']) : T(['Jawapan: ', 'Answer: '])}</b><i>${esc(b.n)}</i> — Gram ${b.g === '+' ? '+' : '−'}, ${T(arr)}.`);
        chk.insertAdjacentHTML('afterend', btn(T(['Seterusnya →', 'Next →']), 'mm-go', 'id="mm-nx"'));
        body.querySelector('#mm-nx').addEventListener('click', () => { r++; r < rounds.length ? round() : last(); }, { once: true });
      });
    }
    function last() {
      runCleanup();
      body.innerHTML = `<div class="mm-solo">${says(T(['Soalan akhir untuk pakar mikroskop!', 'Final question for microscope experts!']))}<div id="mm-q"></div></div>`;
      guardLogos(body);
      quiz(body.querySelector('#mm-q'), ['Kanta objektif 100× (minyak rendaman) dan kanta mata 10×. Berapakah pembesaran jumlah?', 'Objective lens 100× (oil immersion) and eyepiece 10×. What is the total magnification?'],
        [['1000×', '1000×'], ['110×', '110×'], ['100×', '100×'], ['10 000×', '10 000×']], 0,
        ['Darabkan: 100 × 10 = 1000×. Minyak rendaman membantu cahaya masuk ke kanta supaya bakteria nampak lebih jelas.', 'Multiply: 100 × 10 = 1000×. Immersion oil helps light enter the lens so the bacteria look sharper.'],
        ok => finish(1, pts + (ok ? 16 : 0), T([`Mata slaid: ${pts} / 84`, `Slide points: ${pts} / 84`])));
    }
    round();
  }

  // ---------------------------------------------------------------- Mission 3: Glo Germ
  function m3(body) {
    const F = [{ b: [0.25, 0.66], t: [0.07, 0.42] }, { b: [0.31, 0.47], t: [0.28, 0.15] }, { b: [0.45, 0.45], t: [0.45, 0.08] }, { b: [0.59, 0.47], t: [0.62, 0.13] }, { b: [0.73, 0.52], t: [0.8, 0.26] }];
    const G = [], j = d => (Math.random() - 0.5) * d;
    F.slice(1).forEach(f => { for (let k = 0; k < 5; k++) G.push({ x: f.t[0] + j(0.06), y: f.t[1] + 0.02 + j(0.05), z: 'tips', h: 2 }); });
    [[0.38, 0.46], [0.52, 0.46], [0.66, 0.49], [0.27, 0.55]].forEach(p => { for (let k = 0; k < 4; k++) G.push({ x: p[0] + j(0.04), y: p[1] + j(0.06), z: 'between', h: 2 }); });
    for (let k = 0; k < 10; k++) { const t = 0.25 + Math.random() * 0.75; G.push({ x: F[0].b[0] + (F[0].t[0] - F[0].b[0]) * t + j(0.03), y: F[0].b[1] + (F[0].t[1] - F[0].b[1]) * t + j(0.03), z: 'thumb', h: 2 }); }
    for (let k = 0; k < 14; k++) G.push({ x: 0.3 + Math.random() * 0.42, y: 0.58 + Math.random() * 0.32, z: 'palm', h: 1 });
    G.forEach(g => (g.l = g.h));
    const total = G.reduce((a, g) => a + g.h, 0);
    body.innerHTML = `<div class="mm-main">
      <div class="mm-pic glass"><div class="mm-hand"><canvas id="mm-cv" aria-label="Hand"></canvas><div class="mm-soap" id="mm-soap" hidden></div></div></div>
      <div class="mm-side">
        ${says(T(['Tangan ini ada <b>Glo Germ</b> — kuman tiruan yang bercahaya di bawah lampu UV. <b>Cubit</b> untuk pegang sabun, kemudian <b>gerakkan tangan</b> untuk menggosok. (Atau gosok dengan tetikus / jari.) Anda ada <b>20 saat</b>!', 'This hand has <b>Glo Germ</b> on it — fake germs that glow under UV light. <b>Pinch</b> to hold the soap, then <b>move your hand</b> to scrub. (Or rub with the mouse / your finger.) You have <b>20 seconds</b>!']))}
        <div class="mm-hud glass"><span class="tag" id="mm-tm">20 s</span><b id="mm-pc">0% ${T(['bersih', 'clean'])}</b><div class="lw-timer__bar mm-meter"><i id="mm-mt"></i></div></div>
        <div id="mm-q"></div>
      </div></div>`;
    guardLogos(body);
    const cv = body.querySelector('#mm-cv'), c2 = cv.getContext('2d'), soap = body.querySelector('#mm-soap');
    let W = 0, H = 0, dpr = 1, started = false, over = false, left = 20, iv = null, down = false, gp = null;
    function size() { dpr = window.devicePixelRatio || 1; W = cv.clientWidth; H = W * 1.15; cv.style.height = H + 'px'; cv.width = W * dpr; cv.height = H * dpr; draw(); }
    function draw() {
      c2.setTransform(dpr, 0, 0, dpr, 0, 0);
      c2.fillStyle = '#14123d'; c2.fillRect(0, 0, W, H);
      c2.fillStyle = c2.strokeStyle = '#4b4a92'; c2.lineCap = 'round'; c2.lineWidth = W * 0.13;
      F.forEach(f => { c2.beginPath(); c2.moveTo(f.b[0] * W, f.b[1] * H); c2.lineTo(f.t[0] * W, f.t[1] * H); c2.stroke(); });
      c2.beginPath(); if (c2.roundRect) c2.roundRect(0.2 * W, 0.44 * H, 0.6 * W, 0.52 * H, W * 0.12); else c2.rect(0.2 * W, 0.44 * H, 0.6 * W, 0.52 * H); c2.fill();
      G.forEach(g => {
        if (g.l <= 0) return;
        const a = g.l / g.h;
        c2.shadowColor = over ? '#fc7a7a' : '#d4ff3a'; c2.shadowBlur = over ? 18 : 10;
        c2.fillStyle = over ? `rgba(252,122,122,${0.55 + a / 2})` : `rgba(212,255,58,${0.35 + a * 0.65})`;
        c2.beginPath(); c2.arc(g.x * W, g.y * H, W * 0.018 + (over ? 3 : 0), 0, 7); c2.fill();
      });
      c2.shadowBlur = 0;
    }
    const pct = () => Math.round(100 * (1 - G.reduce((a, g) => a + Math.max(0, g.l), 0) / total));
    const upd = () => { const p = pct(); body.querySelector('#mm-pc').textContent = p + '% ' + T(['bersih', 'clean']); body.querySelector('#mm-mt').style.width = p + '%'; if (p >= 100) end(); };
    function scrub(cx, cy) {
      if (over) return;
      const rr = cv.getBoundingClientRect(), x = (cx - rr.left) / W, y = (cy - rr.top) / H;
      soap.hidden = false; soap.style.left = (cx - rr.left) + 'px'; soap.style.top = (cy - rr.top) + 'px';
      if (x < -0.1 || x > 1.1 || y < -0.1 || y > 1.1) return;
      if (!started) {
        started = true;
        say(body, T(['Gosok! Jangan lupa <b>hujung jari</b>, <b>ibu jari</b> & <b>celah jari</b>.', 'Scrub! Don’t forget <b>fingertips</b>, <b>thumbs</b> & <b>between fingers</b>.']));
        iv = setInterval(() => { left--; const tm = body.querySelector('#mm-tm'); if (tm) tm.textContent = left + ' s'; if (left <= 5) sound.tick(); if (left <= 0) end(); }, 1000);
      }
      let hit = false;
      G.forEach(g => { if (g.l > 0 && Math.hypot((g.x - x) * W, (g.y - y) * H) < W * 0.095) { g.l -= 0.11; hit = true; } });
      if (hit) { draw(); upd(); }
    }
    function end() {
      if (over) return;
      over = true; clearInterval(iv); soap.hidden = true; draw();
      const p = pct(), miss = {};
      G.forEach(g => { if (g.l > 0) miss[g.z] = 1; });
      const Z = { tips: ['hujung jari & kuku', 'fingertips & nails'], between: ['celah jari', 'between fingers'], thumb: ['ibu jari', 'thumbs'], palm: ['tapak tangan', 'palm'] };
      const ml = Object.keys(miss).map(z => T(Z[z]));
      say(body, `<b>${T(['Lampu UV ON!', 'UV light ON!'])}</b> ${T(['Titik merah = kuman yang tertinggal.', 'Red dots = germs left behind.'])} ${ml.length ? T(['Terlepas: ', 'Missed: ']) + ml.join(', ') : T(['Tiada kuman tertinggal — hebat!', 'No germs left — amazing!'])}`);
      quiz(body.querySelector('#mm-q'), ['Berapa lama sekurang-kurangnya kita patut menggosok tangan dengan sabun?', 'How long should we scrub our hands with soap, at least?'],
        [['20 saat', '20 seconds'], ['5 saat', '5 seconds'], ['1 saat', '1 second'], ['Bilas dengan air sahaja', 'Just rinse with water']], 0,
        ['Gosok dengan sabun sekurang-kurangnya 20 saat (lebih kurang nyanyi "Selamat Hari Jadi" dua kali). Tempat yang selalu terlepas: hujung jari, ibu jari dan celah jari.', 'Scrub with soap for at least 20 seconds (about singing "Happy Birthday" twice). Spots people often miss: fingertips, thumbs and between the fingers.'],
        ok => finish(2, p * 0.8 + (ok ? 20 : 0), T([`Tangan ${p}% bersih`, `Hands ${p}% clean`])));
    }
    cv.addEventListener('pointerdown', e => { down = true; cv.setPointerCapture(e.pointerId); scrub(e.clientX, e.clientY); });
    cv.addEventListener('pointermove', e => { if (down) scrub(e.clientX, e.clientY); });
    const up = () => { down = false; soap.hidden = true; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    const onGrab = e => { const rr = cv.getBoundingClientRect(); if (gp === null && e.detail.x > rr.left - 40 && e.detail.x < rr.right + 40 && e.detail.y > rr.top - 40 && e.detail.y < rr.bottom + 40) { gp = e.detail.player; sound.pop(); scrub(e.detail.x, e.detail.y); } };
    const onMove = e => { if (gp === e.detail.player) scrub(e.detail.x, e.detail.y); };
    const onRel = e => { if (gp === e.detail.player) { gp = null; soap.hidden = true; } };
    document.addEventListener('gesture-grab', onGrab); document.addEventListener('gesture-move', onMove); document.addEventListener('gesture-release', onRel);
    const ro = new ResizeObserver(size); ro.observe(cv);
    addCleanup(() => { clearInterval(iv); ro.disconnect(); document.removeEventListener('gesture-grab', onGrab); document.removeEventListener('gesture-move', onMove); document.removeEventListener('gesture-release', onRel); });
  }

  // ---------------------------------------------------------------- Mission 4: growth & AST
  function m4(body) {
    const AB = [['Ampisilin', 'Ampicillin'], ['Gentamisin', 'Gentamicin'], ['Tetrasiklin', 'Tetracycline'], ['Eritromisin', 'Erythromycin']];
    const tasks = ['best', 'res', 'best'];
    let r = 0, pts = 0;
    function plate() {
      const rad = shuffle([0, 11 + Math.random() * 3, 17 + Math.random() * 3, 25 + Math.random() * 3]);
      const pos = [[90, 90], [200, 90], [90, 200], [200, 200]];
      let dots = '';
      for (let k = 0; k < 260; k++) { const a = Math.random() * 6.28, d = Math.sqrt(Math.random()) * 128; dots += `<circle cx="${(145 + Math.cos(a) * d).toFixed(1)}" cy="${(145 + Math.sin(a) * d).toFixed(1)}" r="1.6"/>`; }
      const task = tasks[r], ans = task === 'best' ? rad.indexOf(Math.max(...rad)) : rad.indexOf(0);
      body.innerHTML = `<div class="mm-main">
        <div class="mm-pic glass"><svg class="mm-plate" viewBox="0 0 290 290" role="img" aria-label="Agar plate"><circle cx="145" cy="145" r="141" fill="#d9dde0" stroke="#231f20" stroke-width="3"/><circle cx="145" cy="145" r="132" fill="#e6cf7e"/><g fill="#c9ad55" opacity=".7">${dots}</g>
          ${pos.map(([x, y], k) => `<g class="mm-disc" data-target data-k="${k}"><circle cx="${x}" cy="${y}" r="${Math.max(rad[k], 8) + 16}" fill="transparent"/>${rad[k] ? `<circle cx="${x}" cy="${y}" r="${rad[k] + 6}" fill="#f8f1d6" stroke="#cdb46a" stroke-dasharray="3 3"/>` : ''}<circle class="mm-disc__dot" cx="${x}" cy="${y}" r="10" fill="#fff" stroke="#231f20" stroke-width="2"/><text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="12" font-weight="800" fill="#231f20">${'ABCD'[k]}</text></g>`).join('')}</svg></div>
        <div class="mm-side">
          <p class="mm-count">${T(['Plat', 'Plate'])} ${r + 1} / 3 · ${T(['Mata', 'Points'])}: ${pts}</p>
          ${says(T(['Bakteria ditumbuhkan di atas agar, kemudian cakera antibiotik diletakkan. Kawasan <b>jernih</b> di sekeliling cakera = bakteria tidak dapat tumbuh (<b>zon perencatan</b>).', 'Bacteria are grown on agar, then antibiotic discs are placed on top. A <b>clear</b> ring around a disc = bacteria could not grow there (<b>zone of inhibition</b>).']))}
          <h3 class="mm-task">${task === 'best' ? T(['🎯 Tembak antibiotik yang PALING BERKESAN.', '🎯 Shoot the MOST EFFECTIVE antibiotic.']) : T(['🎯 Tembak antibiotik yang bakteria ini RINTANG terhadapnya.', '🎯 Shoot the antibiotic these bacteria are RESISTANT to.'])}</h3>
          <div class="mm-two" id="mm-ab">${AB.map((a, k) => btn(`<span><b>${'ABCD'[k]}</b> · ${T(a)}</span>`, 'mm-opt', `data-k="${k}"`)).join('')}</div>
          <div id="mm-fb"></div>
        </div></div>`;
      guardLogos(body);
      let done = false;
      const pickK = k => {
        if (done) return;
        done = true;
        const ok = k === ans;
        ok ? sound.correct() : sound.wrong();
        if (ok) pts += 20;
        body.querySelectorAll('#mm-ab .mm-opt').forEach(o => { o.disabled = true; if (+o.dataset.k === ans) o.classList.add('is-right'); else if (+o.dataset.k === k) o.classList.add('is-wrong'); });
        body.querySelector(`.mm-disc[data-k="${ans}"]`).classList.add('is-right');
        const mm = rad.map(x => (x ? Math.round((x + 6) * 2 * 0.42) : 6));
        say(body, `<b>${ok ? T(['✓ Betul! ', '✓ Correct! ']) : T(['✗ Jawapan: ', '✗ Answer: ']) + 'ABCD'[ans] + '. '}</b>${task === 'best' ? T(['Zon jernih paling besar = bakteria paling sensitif terhadap antibiotik itu.', 'Biggest clear zone = the bacteria are most sensitive to that antibiotic.']) : T(['Tiada zon jernih = bakteria tumbuh rapat ke cakera, jadi ia RINTANG.', 'No clear zone = bacteria grow right up to the disc, so they are RESISTANT.'])}<br><small>${T(['Diameter zon (anggaran): ', 'Zone diameter (approx.): '])}${mm.map((v, i) => 'ABCD'[i] + ' ' + v + ' mm').join(' · ')}</small>`);
        body.querySelector('#mm-fb').innerHTML = `<div class="lw-actions">${btn(T(['Seterusnya →', 'Next →']), 'mm-go', 'id="mm-nx"')}</div>`;
        body.querySelector('#mm-nx').addEventListener('click', () => { r++; r < 3 ? plate() : qs(); }, { once: true });
      };
      body.querySelectorAll('#mm-ab .mm-opt').forEach(o => o.addEventListener('click', () => pickK(+o.dataset.k)));
      body.querySelectorAll('.mm-disc').forEach(d => d.addEventListener('click', () => pickK(+d.dataset.k)));
    }
    function qs() {
      body.innerHTML = `<div class="mm-main">
        <div class="mm-pic glass"><svg viewBox="0 0 360 90" role="img" aria-label="Doubling">${[1, 2, 4, 8, 16].map((n, i) => `<g transform="translate(${10 + i * 70},8)"><text x="28" y="76" text-anchor="middle" font-weight="800" font-size="13" fill="currentColor">${i * 20} min</text>${Array.from({ length: n }, (_, k) => `<rect x="${(k % 4) * 13 + 2}" y="${Math.floor(k / 4) * 13 + 2}" width="11" height="7" rx="3.5" fill="#fc7a7a" stroke="#231f20" stroke-width="1"/>`).join('')}</g>`).join('')}</svg></div>
        <div class="mm-side" id="mm-q"></div></div>`;
      quiz(body.querySelector('#mm-q'), ['Satu bakteria membahagi dua setiap 20 minit. Selepas 2 jam, berapa banyak bakteria?', 'One bacterium splits in two every 20 minutes. After 2 hours, how many bacteria are there?'],
        [['64', '64'], ['12', '12'], ['6', '6'], ['120', '120']], 0,
        ['2 jam = 120 minit = 6 kali membahagi. 2×2×2×2×2×2 = 2⁶ = 64. Sebab itu bakteria cepat membiak!', '2 hours = 120 minutes = 6 doublings. 2×2×2×2×2×2 = 2⁶ = 64. That is why bacteria multiply so fast!'],
        ok1 => {
          if (ok1) pts += 20;
          quiz(body.querySelector('#mm-q'), ['Kenapa plat agar dieram pada 37 °C?', 'Why are the agar plates incubated at 37 °C?'],
            [['Ia suhu badan manusia — banyak bakteria tumbuh paling baik di sini', 'It is human body temperature — many bacteria grow best there'], ['Untuk membunuh semua bakteria', 'To kill all the bacteria'], ['Supaya agar tidak cair', 'So the agar does not melt'], ['Supaya plat nampak cantik', 'So the plate looks nice']], 0,
            ['Bakteria yang hidup dalam badan manusia suka suhu 37 °C, jadi ia tumbuh dengan cepat dan kita boleh lihat koloni keesokan harinya.', 'Bacteria that live in the human body like 37 °C, so they grow fast and we can see colonies the next day.'],
            ok2 => finish(3, pts + (ok2 ? 20 : 0), T([`Mata plat AST: ${Math.min(pts, 60)} / 60`, `AST plate points: ${Math.min(pts, 60)} / 60`])));
        });
    }
    plate();
  }

  // ---------------------------------------------------------------- results
  function results() {
    runCleanup();
    const name = S.team.trim() || T(['Saintis Misteri', 'Mystery Scientist']);
    const tot = S.scores.reduce((a, s) => a + (s || 0), 0), done = S.scores.filter(s => s !== null).length;
    const main = S.scores.slice(0, 4).reduce((a, s) => a + (s || 0), 0), bonus = tot - main, bonusMax = MIS.filter(m => m.bonus).length * 100;
    const rank = main >= 340 ? ['Pakar Mikrobiologi', 'Microbiology Expert'] : main >= 240 ? ['Saintis Mikrob Muda', 'Young Microbe Scientist'] : ['Perantis Makmal', 'Lab Apprentice'];
    const board = getBoard().sort((a, b) => b.s - a.s).slice(0, 10);
    const body = shell(T(['Keputusan', 'Results']), T(['Jelajah STEM', 'STEM Tour']));
    body.innerHTML = `<div class="mm-main mm-results">
      <div class="glass mm-cert">
        <p class="eyebrow">${T(['Sijil Misi Mikrob', 'Microbe Mission Certificate'])}</p>
        <h3 class="mm-name">${esc(name)}</h3>
        <div class="lw-bignum">${tot}<small>/${MIS.length * 100}</small></div>
        <p class="mm-rank">${T(rank)}${bonus ? ' ' + '⭐'.repeat(Math.min(3, Math.ceil(bonus / 100))) : ''}</p>
        <p>${T([`Misi stesen ${main}/400 · Bonus ${bonus}/${bonusMax} · ${done} daripada ${MIS.length} selesai`, `Station missions ${main}/400 · Bonus ${bonus}/${bonusMax} · ${done} of ${MIS.length} done`])}</p>
        ${MIS.map((m, i) => `<div class="mm-bar"><span>${T(m.t)}</span><b>${S.scores[i] ?? '—'}</b><div class="lw-timer__bar mm-meter"><i style="width:${S.scores[i] || 0}%"></i></div></div>`).join('')}
        <div class="lw-actions">${btn(saved ? T(['Disimpan ✓', 'Saved ✓']) : T(['Simpan ke papan markah', 'Save to leaderboard']), 'mm-go', `id="mm-sv" ${saved || !done ? 'disabled' : ''}`)}${btn(T(['Peta misi', 'Mission map']), '', 'id="mm-map"')}${btn(T(['Pasukan baharu', 'New team']), '', 'id="mm-new"')}</div>
      </div>
      <div class="glass mm-board">
        <h3>${T(['🏆 Papan Markah', '🏆 Leaderboard'])}</h3>
        ${board.length ? `<ol>${board.map(e => `<li><span>${esc(e.n)}</span><b>${e.s}</b></li>`).join('')}</ol>` : `<p>${T(['Belum ada markah. Jadilah yang pertama!', 'No scores yet. Be the first!'])}</p>`}
        <div class="lw-actions">${btn(T(['Fasilitator: kosongkan papan', 'Facilitator: clear board']), 'mm-small', 'id="mm-clr"')}</div>
      </div></div>`;
    body.querySelector('#mm-sv').addEventListener('click', e => { if (e.currentTarget.disabled) return; const a = getBoard(); a.push({ n: name.slice(0, 30), s: tot, d: Date.now() }); setBoard(a); saved = true; sound.correct(); results(); });
    body.querySelector('#mm-map').addEventListener('click', home);
    body.querySelector('#mm-new').addEventListener('click', () => { S.scores = MIS.map(() => null); S.team = ''; saved = false; home(); });
    let armed = false;
    body.querySelector('#mm-clr').addEventListener('click', e => { if (!armed) { armed = true; e.currentTarget.textContent = T(['Tembak / ketuk sekali lagi untuk sahkan', 'Shoot / tap again to confirm']); return; } setBoard([]); results(); });
  }

  home();
  return () => { alive = false; runCleanup(); };
}
