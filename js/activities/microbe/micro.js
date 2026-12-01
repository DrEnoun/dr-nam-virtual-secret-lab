// Realistic-looking light-microscope pictures (Gram stain / Ziehl-Neelsen at ~1000×), drawn on a canvas.
// Each species has its own shape, size, arrangement and stain colour, with small random variation,
// soft focus, debris and a pale stained background, so students must really look.
const W = 240, H = 160;

function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const STAIN = {
  pos: { h: 272, s: 52, l: 30 },     // crystal violet
  neg: { h: 343, s: 62, l: 55 },     // safranin
  af: { h: 352, s: 78, l: 46 },      // carbol fuchsin (acid-fast)
};

export function micrograph(canvas, morph, seed = 1) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr; canvas.height = H * dpr;
  const c = canvas.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const R = rng(seed * 9973 + morph.length * 131);
  const r = (a, b) => a + R() * (b - a);
  const acid = morph === 'tb';

  // ---- background: pale stained field with uneven light, debris and out-of-focus specks
  const g = c.createRadialGradient(W * r(0.35, 0.65), H * r(0.35, 0.65), 10, W / 2, H / 2, W * 0.75);
  if (acid) { g.addColorStop(0, '#dfe8f4'); g.addColorStop(1, '#a9bdd8'); }
  else { g.addColorStop(0, '#f4ece4'); g.addColorStop(1, '#d6c3b6'); }
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) {
    c.fillStyle = acid ? `rgba(60,90,160,${r(0.03, 0.12)})` : `rgba(150,90,110,${r(0.02, 0.1)})`;
    c.beginPath(); c.arc(r(0, W), r(0, H), r(0.3, 1.4), 0, 7); c.fill();
  }
  c.filter = 'blur(3px)';
  for (let i = 0; i < 7; i++) {
    c.fillStyle = acid ? `rgba(70,110,180,${r(0.06, 0.15)})` : `rgba(170,110,130,${r(0.05, 0.12)})`;
    c.beginPath(); c.ellipse(r(0, W), r(0, H), r(6, 22), r(4, 14), r(0, 3), 0, 7); c.fill();
  }
  c.filter = 'none';
  if (acid) { // blue counterstained background cells
    for (let i = 0; i < 14; i++) { c.fillStyle = `hsla(220,55%,${r(45, 60)}%,.55)`; c.beginPath(); c.ellipse(r(0, W), r(0, H), r(2, 4), r(1.5, 3), r(0, 3), 0, 7); c.fill(); }
  }

  const st = acid ? STAIN.af : (['pos'].includes(gram(morph)) ? STAIN.pos : STAIN.neg);
  const col = (a = 0.92) => `hsla(${st.h + r(-8, 8)},${st.s + r(-8, 8)}%,${st.l + r(-6, 8)}%,${a})`;
  const edge = () => `hsla(${st.h},${st.s + 5}%,${Math.max(10, st.l - 14)}%,0.9)`;

  // depth: some cells sit slightly out of the focal plane
  const focus = fn => { const b = R(); c.filter = b < 0.22 ? `blur(${r(0.9, 1.6)}px)` : b < 0.5 ? 'blur(0.5px)' : 'none'; c.globalAlpha = b < 0.22 ? 0.7 : 1; fn(); c.filter = 'none'; c.globalAlpha = 1; };

  const coccus = (x, y, rr, sx = 1, sy = 1, rot = 0) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx, sy);
    const gr = c.createRadialGradient(-rr * 0.3, -rr * 0.3, rr * 0.2, 0, 0, rr);
    gr.addColorStop(0, col(0.85)); gr.addColorStop(1, edge());
    c.fillStyle = gr; c.beginPath(); c.arc(0, 0, rr, 0, 7); c.fill(); c.restore();
  };
  const rod = (x, y, len, w, a, ends = 'round') => {
    c.save(); c.translate(x, y); c.rotate(a);
    const gr = c.createLinearGradient(0, -w / 2, 0, w / 2);
    gr.addColorStop(0, edge()); gr.addColorStop(0.45, col(0.9)); gr.addColorStop(1, edge());
    c.fillStyle = gr; c.beginPath();
    const rad = ends === 'square' ? w * 0.18 : w / 2;
    if (c.roundRect) c.roundRect(-len / 2, -w / 2, len, w, rad); else c.rect(-len / 2, -w / 2, len, w);
    c.fill(); c.restore();
  };
  const curve = (x, y, len, w, a, waves, amp) => {
    c.save(); c.translate(x, y); c.rotate(a);
    c.strokeStyle = edge(); c.lineWidth = w + 0.8; c.lineCap = 'round';
    const path = () => { c.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40, px = -len / 2 + t * len, py = Math.sin(t * Math.PI * 2 * waves) * amp; i ? c.lineTo(px, py) : c.moveTo(px, py); } };
    path(); c.stroke(); c.strokeStyle = col(0.9); c.lineWidth = w; path(); c.stroke(); c.restore();
  };
  const spore = (x, y, rx, ry, a) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = 'rgba(250,245,240,.95)'; c.strokeStyle = edge(); c.lineWidth = 0.8; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.fill(); c.stroke(); c.restore(); };
  const P = (m = 10) => [r(m, W - m), r(m, H - m)];

  switch (morph) {
    case 'staph': case 'sepi': // grape-like clusters of cocci
      for (let k = 0; k < (morph === 'sepi' ? 5 : 6); k++) { const [x, y] = P(16); const n = Math.floor(r(6, 14)); focus(() => { for (let i = 0; i < n; i++) coccus(x + r(-9, 9), y + r(-8, 8), r(2.9, 3.4)); }); }
      for (let k = 0; k < 6; k++) { const [x, y] = P(); focus(() => coccus(x, y, 3.1)); }
      break;
    case 'strep': case 'smut': // chains of slightly oval cocci
      for (let k = 0; k < 6; k++) {
        let [x, y] = P(20); let a = r(0, 6.28); const n = Math.floor(r(6, morph === 'smut' ? 10 : 14));
        focus(() => { for (let i = 0; i < n; i++) { coccus(x, y, 2.9, 1.05, 0.92, a); x += Math.cos(a) * 6.1; y += Math.sin(a) * 6.1; a += r(-0.35, 0.35); } });
      }
      break;
    case 'neis': // kidney-bean diplococci, flat sides facing
      for (let k = 0; k < 16; k++) { const [x, y] = P(); const a = r(0, 3.14); focus(() => { coccus(x - Math.cos(a) * 3.2, y - Math.sin(a) * 3.2, 3, 0.7, 1.05, a); coccus(x + Math.cos(a) * 3.2, y + Math.sin(a) * 3.2, 3, 0.7, 1.05, a); }); }
      for (let k = 0; k < 4; k++) { c.fillStyle = 'rgba(230,170,190,.45)'; const [x, y] = P(14); c.beginPath(); c.ellipse(x, y, r(8, 11), r(6, 9), r(0, 3), 0, 7); c.fill(); }
      break;
    case 'pneumo': // lancet-shaped diplococci with a clear capsule halo
      for (let k = 0; k < 13; k++) {
        const [x, y] = P(); const a = r(0, 3.14);
        c.fillStyle = 'rgba(255,252,248,.85)'; c.beginPath(); c.ellipse(x, y, 10, 6.2, a, 0, 7); c.fill();
        focus(() => { coccus(x - Math.cos(a) * 3.6, y - Math.sin(a) * 3.6, 3, 1.25, 0.8, a); coccus(x + Math.cos(a) * 3.6, y + Math.sin(a) * 3.6, 3, 1.25, 0.8, a); });
      }
      break;
    case 'ecoli': case 'salm': case 'rhiz': // plump Gram-negative rods, single or in pairs
      for (let k = 0; k < (morph === 'rhiz' ? 22 : 26); k++) { const [x, y] = P(); const a = r(0, 6.28); const len = morph === 'rhiz' ? r(8, 14) : r(9, 13); const w = morph === 'rhiz' ? r(4, 5.5) : r(4, 4.8); focus(() => { rod(x, y, len, w, a); if (R() < 0.2) rod(x + Math.cos(a) * (len + 0.8), y + Math.sin(a) * (len + 0.8), len * 0.9, w, a); }); }
      break;
    case 'vibrio': // comma-shaped curved rods
      for (let k = 0; k < 24; k++) { const [x, y] = P(); focus(() => curve(x, y, r(9, 12), 3.4, r(0, 6.28), 0.5, 1.8)); }
      break;
    case 'cory': // club-shaped rods in V and L shapes ("Chinese letters") and palisades
      for (let k = 0; k < 13; k++) {
        const [x, y] = P(16); const a = r(0, 6.28), b = a + r(0.5, 1.2) * (R() < 0.5 ? 1 : -1);
        focus(() => { rod(x + Math.cos(a) * 6, y + Math.sin(a) * 6, r(11, 14), 3.6, a); coccus(x + Math.cos(a) * 12.5, y + Math.sin(a) * 12.5, 2.4); if (R() < 0.7) { rod(x + Math.cos(b) * 6, y + Math.sin(b) * 6, r(10, 13), 3.6, b); coccus(x + Math.cos(b) * 12, y + Math.sin(b) * 12, 2.4); } });
      }
      break;
    case 'pseu': // thinner, slender rods
      for (let k = 0; k < 30; k++) { const [x, y] = P(); const a = r(0, 6.28); focus(() => rod(x, y, r(8, 12), r(3, 3.5), a)); }
      break;
    case 'lacto': // long slender rods, often in short chains
      for (let k = 0; k < 11; k++) { let [x, y] = P(18); let a = r(0, 6.28); const n = Math.floor(r(1, 4)); focus(() => { for (let i = 0; i < n; i++) { const len = r(15, 22); rod(x, y, len, r(3, 3.6), a); x += Math.cos(a) * (len + 1); y += Math.sin(a) * (len + 1); a += r(-0.25, 0.25); } }); }
      break;
    case 'bsub': // big square-ended rods in chains, some with pale central spores
      for (let k = 0; k < 7; k++) { let [x, y] = P(24); const a = r(0, 6.28); const n = Math.floor(r(2, 5)); focus(() => { for (let i = 0; i < n; i++) { rod(x, y, 15, 6, a, 'square'); if (R() < 0.35) spore(x, y, 3, 2, a); x += Math.cos(a) * 16; y += Math.sin(a) * 16; } }); }
      break;
    case 'clos': // thin rods with a round terminal spore ("drumstick")
      for (let k = 0; k < 15; k++) { const [x, y] = P(14); const a = r(0, 6.28); const len = r(14, 19); focus(() => { rod(x, y, len, 3.3, a); if (R() < 0.75) spore(x + Math.cos(a) * len / 2, y + Math.sin(a) * len / 2, 3.6, 3.6, 0); }); }
      break;
    case 'bifi': // branched, club-ended rods (Y and V shapes)
      for (let k = 0; k < 12; k++) {
        const [x, y] = P(16); const a = r(0, 6.28);
        focus(() => {
          rod(x, y, 13, 3.6, a); const ex = x + Math.cos(a) * 6.5, ey = y + Math.sin(a) * 6.5;
          rod(ex + Math.cos(a + 0.7) * 5.5, ey + Math.sin(a + 0.7) * 5.5, 11, 3.4, a + 0.7);
          if (R() < 0.6) rod(ex + Math.cos(a - 0.7) * 5.5, ey + Math.sin(a - 0.7) * 5.5, 10, 3.4, a - 0.7);
          coccus(x - Math.cos(a) * 6.5, y - Math.sin(a) * 6.5, 2.4);
        });
      }
      break;
    case 'strm': { // long, thin, branching filaments (mycelium)
      const grow = (x, y, a, len, depth) => {
        let px = x, py = y;
        c.strokeStyle = col(0.9); c.lineWidth = 1.9; c.lineCap = 'round'; c.beginPath(); c.moveTo(px, py);
        for (let i = 0; i < len; i++) { a += r(-0.18, 0.18); px += Math.cos(a) * 3; py += Math.sin(a) * 3; c.lineTo(px, py); if (depth < 3 && R() < 0.06) { c.stroke(); grow(px, py, a + (R() < 0.5 ? 0.9 : -0.9), len * 0.6, depth + 1); c.strokeStyle = col(0.9); c.lineWidth = 1.9; c.beginPath(); c.moveTo(px, py); } }
        c.stroke();
      };
      for (let k = 0; k < 4; k++) { const [x, y] = P(30); focus(() => grow(x, y, r(0, 6.28), 30, 0)); }
      break;
    }
    case 'hpy': // short curved / S-shaped rods
      for (let k = 0; k < 22; k++) { const [x, y] = P(); focus(() => curve(x, y, r(9, 13), 3.2, r(0, 6.28), r(0.7, 1.1), 2.2)); }
      break;
    case 'campy': // thin "seagull-wing" and S shapes
      for (let k = 0; k < 24; k++) { const [x, y] = P(); focus(() => curve(x, y, r(8, 12), 2.3, r(0, 6.28), R() < 0.5 ? 1 : 0.75, 2.6)); }
      break;
    case 'spir': // large, long, rigid spirals
      for (let k = 0; k < 6; k++) { const [x, y] = P(30); focus(() => curve(x, y, r(42, 60), 3.4, r(0, 3.14), r(2.5, 3.5), 4.5)); }
      break;
    case 'tb': // thin, slightly curved, beaded red rods, often in cords
      for (let k = 0; k < 5; k++) {
        const [x, y] = P(22); const a = r(0, 3.14);
        focus(() => { for (let i = 0; i < Math.floor(r(4, 8)); i++) { const o = r(-5, 5); curve(x + Math.cos(a + 1.57) * o + r(-4, 4), y + Math.sin(a + 1.57) * o, r(10, 15), 1.9, a + r(-0.2, 0.2), 0.5, 0.8); } });
      }
      for (let k = 0; k < 10; k++) { const [x, y] = P(); focus(() => curve(x, y, r(9, 13), 1.9, r(0, 6.28), 0.5, 0.9)); }
      break;
    default:
      for (let k = 0; k < 20; k++) { const [x, y] = P(); focus(() => coccus(x, y, 3)); }
  }

  // ---- lens vignette and a soft light glare
  const v = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.7);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(20,10,20,0.35)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
}

function gram(m) {
  return ['staph', 'sepi', 'strep', 'smut', 'pneumo', 'lacto', 'bsub', 'clos', 'bifi', 'strm', 'cory', 'ente'].includes(m) ? 'pos' : 'neg';
}
