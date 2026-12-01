// Bonus game — Bacteria Sorting: pinch a bacteria card and drop it in the right bin
// (or shoot / tap a card, then shoot / tap a bin). Three rounds: shape, Gram stain, helpful or harmful.
import { makeDraggable } from '../../drag.js';
import { micrograph } from './micro.js';

// Pictures: data/microbe/<id>.jpg are colour-enhanced electron-microscope style images (false colour).
// False colour says nothing about the Gram stain, so the Gram round shows a stained slide instead (micro.js).
const SP = {
  hpy: { n: 'Helicobacter pylori', s: 's', g: '-' },
  campy: { n: 'Campylobacter jejuni', s: 's', g: '-' },
  ecoli: { n: 'Escherichia coli', s: 'b', g: '-' },
  staph: { n: 'Staphylococcus aureus', s: 'c', g: '+', a: 'cluster', h: 'bad', w: ['jangkitan kulit', 'skin infections'] },
  neis: { n: 'Neisseria meningitidis', s: 'c', g: '-', a: 'pair' },
  lacto: { n: 'Lactobacillus', s: 'b', g: '+', h: 'good', w: ['dalam yogurt', 'in yogurt'] },
  spir: { n: 'Spirillum volutans', s: 's', g: '-' },
  bsub: { n: 'Bacillus subtilis', s: 'b', g: '+', a: 'chain', h: 'good', w: ['membuat natto & probiotik', 'makes natto & probiotics'] },
  strep: { n: 'Streptococcus pyogenes', s: 'c', g: '+', a: 'chain' },
  vibrio: { n: 'Vibrio cholerae', s: 'v', g: '-', h: 'bad', w: ['penyakit taun (kolera)', 'cholera'] },
  salm: { n: 'Salmonella enterica', s: 'b', g: '-', h: 'bad', w: ['keracunan makanan', 'food poisoning'] },
  pseu: { n: 'Pseudomonas aeruginosa', s: 'b', g: '-' },
  clos: { n: 'Clostridium tetani', s: 'b', g: '+', h: 'bad', w: ['tetanus dari luka kotor', 'tetanus from dirty wounds'] },
  cory: { n: 'Corynebacterium diphtheriae', s: 'b', g: '+', h: 'bad', w: ['difteria', 'diphtheria'] },
  tb: { n: 'Mycobacterium tuberculosis', s: 'b', g: 'x', h: 'bad', w: ['batuk kering (TB)', 'tuberculosis (TB)'] },
  trep: { n: 'Treponema pallidum', s: 's', g: '-' },
  ente: { n: 'Enterococcus faecalis', s: 'c', g: '+', a: 'pair' },
  bifi: { n: 'Bifidobacterium bifidum', s: 'b', g: '+', h: 'good', w: ['dalam usus bayi', 'in a baby’s gut'] },
};

const ROUNDS = [
  { key: 's', q: ['Isih ikut BENTUK', 'Sort by SHAPE'],
    bins: [['c', ['Kokus (bulat)', 'Coccus (round)']], ['b', ['Basilus (rod)', 'Bacillus (rod)']], ['v', ['Vibrio (koma)', 'Vibrio (comma)']], ['s', ['Spiral / lingkaran', 'Spiral']]],
    ids: ['staph', 'neis', 'strep', 'ecoli', 'lacto', 'vibrio', 'hpy', 'spir', 'trep', 'campy'],
    hint: ['Lihat bentuknya semula: bulat, rod, koma atau spiral?', 'Look at the shape again: round, rod, comma or spiral?'] },
  { key: 'a', q: ['Isih ikut SUSUNAN sel', 'Sort by how the cells are ARRANGED'],
    bins: [['cluster', ['Staphylo- (kelompok anggur)', 'Staphylo- (grape clusters)']], ['chain', ['Strepto- (rantai)', 'Strepto- (chains)']], ['pair', ['Diplo- (berpasangan)', 'Diplo- (pairs)']]],
    ids: ['staph', 'strep', 'bsub', 'neis', 'ente'],
    hint: ['Lihat cara sel bersusun: kelompok, rantai panjang, atau dua-dua?', 'Look at how the cells sit together: bunches, long chains, or twos?'] },
  { key: 'g', view: 'stain', q: ['Isih ikut PEWARNAAN GRAM (slaid berwarna)', 'Sort by GRAM STAIN (stained slide)'],
    bins: [['+', ['Gram + (ungu)', 'Gram + (purple)']], ['-', ['Gram − (merah jambu)', 'Gram − (pink)']]],
    ids: ['staph', 'lacto', 'clos', 'cory', 'ecoli', 'salm', 'pseu', 'vibrio'],
    hint: ['Ingat: ungu = Gram +, merah jambu = Gram −.', 'Remember: purple = Gram +, pink = Gram −.'] },
  { key: 'h', q: ['Bakteria BAIK atau BERBAHAYA?', 'HELPFUL or HARMFUL bacteria?'],
    bins: [['good', ['😊 Baik', '😊 Helpful']], ['bad', ['⚠️ Berbahaya', '⚠️ Harmful']]],
    ids: ['lacto', 'bifi', 'bsub', 'salm', 'vibrio', 'tb', 'cory', 'clos'],
    hint: ['Baca petunjuk pada kad: di mana ia hidup atau apa yang ia buat?', 'Read the clue on the card: where does it live or what does it do?'] },
];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function sorting(body, A) {
  const { T, sound, says, btn, say, finish, addCleanup, runCleanup } = A;
  let r = 0, first = 0, total = 0;

  function round() {
    runCleanup();
    const R = ROUNDS[r];
    total += R.ids.length;
    let picked = null, placed = 0;
    body.innerHTML = `
      <div class="mm-hud glass"><span class="tag">${T(['Pusingan', 'Round'])} ${r + 1} / ${ROUNDS.length}</span><b class="mm-bq">${T(R.q)}</b></div>
      ${says(R.key === 'h' ? T(['Baca nama dan petunjuk. Adakah bakteria ini <b>baik</b> atau <b>berbahaya</b>? <b>Cubit</b> kad dan bawa ke tong yang betul.', 'Read the name and the clue. Is this bacterium <b>helpful</b> or <b>harmful</b>? <b>Pinch</b> a card and carry it to the right bin.']) : T(['Lihat gambar mikroskop ini. Nama bakteria tersembunyi — <b>perhatikan gambarnya!</b> <b>Cubit</b> kad, bawa ke tong yang betul, dan <b>buka tangan</b>. (Atau tembak / ketuk kad, kemudian tong.)', 'Study these microscope pictures. The names are hidden — <b>study the picture!</b> <b>Pinch</b> a card, carry it to the right bin and <b>open your hand</b>. (Or shoot / tap a card, then a bin.)']))}
      <div class="mm-sortwrap"><div class="mm-cards${R.key === 'h' ? ' mm-cards--clue' : ''}">${shuffle(R.ids).map(id => {
        const b = SP[id];
        return `<div class="mm-cslot"><button class="mm-bcard" data-target data-id="${id}">${R.view === 'stain' ? '<canvas class="mm-micro" aria-label="stained slide"></canvas>' : `<img class="mm-micro" src="data/microbe/${id}.jpg" alt="" draggable="false">`}${R.key === 'h' ? `<i>${b.n}</i><small>${T(b.w)}</small>` : `<i class="mm-hidden">? ? ?</i>`}</button></div>`; }).join('')}</div>
      <div class="mm-bins">${R.bins.map(([v, lab]) => `<button class="mm-bin sticker" data-target data-v="${v}"><b>${T(lab)}</b><span class="mm-bin__list"></span></button>`).join('')}</div></div>`;
    A.guardLogos(body);
    body.querySelectorAll('.mm-bcard canvas').forEach(cv => micrograph(cv, cv.closest('.mm-bcard').dataset.id, Math.floor(Math.random() * 1e6)));

    const binAt = (x, y) => [...body.querySelectorAll('.mm-bin')].find(b => { const rr = b.getBoundingClientRect(); return x >= rr.left && x <= rr.right && y >= rr.top && y <= rr.bottom; });
    const reset = c => { c.style.left = '0px'; c.style.top = '0px'; };
    function place(card, bin) {
      const b = SP[card.dataset.id];
      body.querySelectorAll('.mm-bcard').forEach(c => c.classList.remove('is-picked'));
      picked = null;
      if (b[R.key] === bin.dataset.v) {
        if (!card.dataset.miss) first++;
        placed++; sound.correct();
        bin.querySelector('.mm-bin__list').insertAdjacentHTML('beforeend', `<span class="mm-chip">${b.n.split(' ')[0]}</span>`);
        card.parentElement.classList.add('is-empty');
        card.remove();
        say(body, `<b>${T(['✓ Betul! ', '✓ Correct! '])}</b><i>${b.n}</i>${b.w && R.key === 'h' ? ' — ' + T(b.w) : ''}.`);
        if (placed === R.ids.length) done();
      } else {
        card.dataset.miss = '1'; sound.wrong();
        reset(card);
        card.classList.remove('mm-shake'); void card.offsetWidth; card.classList.add('mm-shake');
        bin.classList.remove('mm-shake'); void bin.offsetWidth; bin.classList.add('mm-shake');
        say(body, `<b>${T(['✗ Cuba lagi! ', '✗ Try again! '])}</b>${T(R.hint)}`);
      }
    }
    body.querySelectorAll('.mm-bcard').forEach(card => {
      let moved = 0;
      addCleanup(makeDraggable(card, {
        grabRadius: 20,
        onMove: (x, y) => { moved++; const h = binAt(x, y); body.querySelectorAll('.mm-bin').forEach(b => b.classList.toggle('is-hover', b === h)); },
        onDrop: (x, y) => {
          body.querySelectorAll('.mm-bin').forEach(b => b.classList.remove('is-hover'));
          const m = moved > 2; moved = 0;
          if (!m) { reset(card); return; }
          card.dataset.skip = '1'; setTimeout(() => delete card.dataset.skip, 350);
          const bin = binAt(x, y);
          if (bin) place(card, bin); else reset(card);
        },
      }));
      card.addEventListener('click', () => {
        if (card.dataset.skip || !card.isConnected) return;
        body.querySelectorAll('.mm-bcard').forEach(c => c.classList.toggle('is-picked', c === card));
        picked = card; sound.select();
        say(body, T(['Bagus! Sekarang tembak / ketuk tong yang betul untuk ', 'Good! Now shoot / tap the right bin for ']) + `<i>${SP[card.dataset.id].n}</i>.`);
      });
    });
    body.querySelectorAll('.mm-bin').forEach(bin => bin.addEventListener('click', () => { if (picked) place(picked, bin); else say(body, T(['Pilih kad bakteria dahulu.', 'Pick a bacteria card first.'])); }));

    function done() {
      say(body, `<b>${T(['🎉 Semua diisih!', '🎉 All sorted!'])}</b>`);
      body.querySelector('.mm-cards').outerHTML = `<div class="lw-actions">${btn(r + 1 < ROUNDS.length ? T(['Pusingan seterusnya →', 'Next round →']) : T(['Lihat markah', 'See score']), 'mm-go', 'id="snx"')}</div>`;
      body.querySelector('#snx').addEventListener('click', () => { r++; r < ROUNDS.length ? round() : finish(100 * first / total, T([`Betul pada cubaan pertama: ${first} / ${total}`, `Right on the first try: ${first} / ${total}`])); }, { once: true });
    }
  }
  round();
}
