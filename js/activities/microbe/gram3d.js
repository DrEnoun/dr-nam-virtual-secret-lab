// 3D zoom-in of the Gram stain, drawn like a textbook cell-wall diagram.
// Left: Gram + wall (thick woven peptidoglycan with teichoic acids). Right: Gram − wall
// (thin peptidoglycan in the periplasm, outer membrane with LPS, porin and lipoproteins).
// Each step of the stain plays an animation:
//   1 Crystal violet — purple dye soaks into both cells
//   2 Iodine         — iodine joins the dye and makes big dye–iodine clumps
//   3 Alcohol        — the Gram − outer membrane breaks apart and the clumps escape;
//                      the thick Gram + mesh shrinks and traps them
//   4 Safranin       — pink dye colours the now colourless Gram − cell; Gram + stays purple
// api = createGram3D(host, T) → { play(step), reset(), replay(), hold/move/release, busy, running, dispose() }
import * as THREE from '../../../vendor/three/three.module.js';
import { mergeGeometries } from '../../../vendor/three/addons/utils/BufferGeometryUtils.js';

const COL = {
  pg: '#f2b230', pg2: '#d9921a', teich: '#d62828', teichEnd: '#f08a24',
  head: '#2f86a6', tail: '#efe2b4', prot: '#8a5cd6', peri: '#bfe3f5', cyto: '#e9b54a',
  lpsBead: '#4cb050', lpsTail: '#f2b632', porin: '#29a9cf', lipo: '#2f6fd6',
  cv: '#5b2a86', cvi: '#3a1257', io: '#8a4b12', alc: '#cfeaf5', saf: '#e2457a',
  dyedPos: '#6a35a0', dyedDark: '#46196e', dyedPink: '#e2457a',
};
const SW = 3.6, SD = 2.2, N = 160;
const Y = { cytoBot: -2.45, cytoTop: -1.55, memBot: -1.55, memTop: -1.0, periTop: -0.75, pgTop: 1.35, nPeriTop: 0.72, omTop: 1.2 };

const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);

export function createGram3D(host, T, opts = {}) {
  // The two cells are called Cell A (left) and Cell B (right) so students must predict which is Gram +.
  const swap = !!opts.swap; // swap = Gram − on the left
  const nameOf = { '+': swap ? 'B' : 'A', '-': swap ? 'A' : 'B' };
  const cellWord = T(['Sel', 'Cell']);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { renderer = null; }
  if (!renderer || !renderer.getContext()) { host.innerHTML = `<p class="lw-loading">${T(['Oops! Peranti ini tidak dapat memaparkan 3D.', 'Oops! This device cannot show 3D.'])}</p>`; return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.domElement.className = 'mm-3dcanvas';
  host.prepend(renderer.domElement);

  // ---------------------------------------------------------------- labels (HTML on top of the 3D view)
  const LABELS = {
    '+': [['pg', ['Peptidoglikan', 'Peptidoglycan']], ['teich', ['Asid teikoik', 'Teichoic acid']], ['peri', ['Ruang periplasma', 'Periplasmic space']], ['mem', ['Membran sel', 'Cell membrane']], ['prot', ['Protein membran', 'Membrane protein']], ['cyto', ['Sitoplasma', 'Cytoplasm']]],
    '-': [['lps', ['Lipopolisakarida (LPS)', 'Lipopolysaccharide (LPS)']], ['porin', ['Saluran porin', 'Porin channel']], ['om', ['Membran luar', 'Outer membrane']], ['lipo', ['Lipoprotein', 'Lipoprotein']], ['peri', ['Ruang periplasma', 'Periplasmic space']], ['pg', ['Peptidoglikan', 'Peptidoglycan']], ['mem', ['Membran sel', 'Cell membrane']], ['cyto', ['Sitoplasma', 'Cytoplasm']]],
  };
  const ui = document.createElement('div');
  ui.className = 'mm-g3-ui';
  ui.innerHTML = `<svg class="mm-g3-lines" aria-hidden="true"></svg>
    <span class="mm-g3-tag" data-t="+">${cellWord} ${nameOf['+']}</span><span class="mm-g3-tag" data-t="-">${cellWord} ${nameOf['-']}</span>
    ${Object.entries(LABELS).map(([g, arr]) => arr.map(([id, n]) => `<span class="mm-g3-lab" data-g="${g}" data-id="${id}">${T(n)}</span>`).join('')).join('')}
    <div class="mm-g3-cap" id="g3cap">${T(['🔍 Zum masuk ke dinding sel', '🔍 Zooming into the cell wall'])}</div>
    <div class="mm-g3-tools">
      <button class="mm-g3-btn" type="button" data-target data-act="spin" aria-pressed="true">⏸ ${T(['Henti putar', 'Stop spin'])}</button>
      <button class="mm-g3-btn" type="button" data-target data-act="out" aria-label="Zoom out">−</button>
      <button class="mm-g3-btn" type="button" data-target data-act="in" aria-label="Zoom in">+</button>
      <button class="mm-g3-btn mm-g3-lbtn" type="button" data-target data-act="lab" aria-pressed="true">🏷️ ${T(['Label', 'Labels'])}</button>
    </div>`;
  host.appendChild(ui);
  const cap = ui.querySelector('#g3cap'), svgL = ui.querySelector('.mm-g3-lines'), lbtn = ui.querySelector('.mm-g3-lbtn');
  let showLabels = (host.clientWidth || 800) >= 520;
  const setLabels = on => { showLabels = on; lbtn.setAttribute('aria-pressed', String(on)); ui.classList.toggle('no-labels', !on); if (typeof resize === 'function') resize(); };
  setLabels(showLabels);
  lbtn.addEventListener('click', () => setLabels(!showLabels));
  // spin on/off and zoom (buttons, mouse wheel, two-finger pinch)
  let spin = !reduced, zoom = 1;
  const spinBtn = ui.querySelector('[data-act="spin"]');
  const setSpin = on => { spin = on; spinBtn.setAttribute('aria-pressed', String(on)); spinBtn.textContent = on ? '⏸ ' + T(['Henti putar', 'Stop spin']) : '▶ ' + T(['Putar', 'Spin']); };
  setSpin(spin);
  spinBtn.addEventListener('click', () => setSpin(!spin));
  const setZoom = z => { zoom = THREE.MathUtils.clamp(z, 0.7, 3); if (typeof resize === 'function') resize(); };
  ui.querySelector('[data-act="in"]').addEventListener('click', () => setZoom(zoom * 1.25));
  ui.querySelector('[data-act="out"]').addEventListener('click', () => setZoom(zoom / 1.25));

  // ---------------------------------------------------------------- scene
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9fb3c8, 1.1));
  const key = new THREE.DirectionalLight(0xffffff, 2.0); key.position.set(4, 9, 7); scene.add(key);
  const fill = new THREE.DirectionalLight(0xbfe3ff, 0.7); fill.position.set(-6, 3, 4); scene.add(fill);
  const root = new THREE.Group(); scene.add(root);
  const std = (c, o = 1, e = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.02, transparent: o < 1, opacity: o, depthWrite: o >= 1, ...e });

  // soft cloudy texture for the cytoplasm
  const cloud = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    x.fillStyle = '#f3c860'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 60; i++) { const cx = rnd(0, 128), cy = rnd(0, 128); const g = x.createRadialGradient(cx, cy, 1, cx, cy, rnd(10, 30)); g.addColorStop(0, 'rgba(255,240,200,.55)'); g.addColorStop(1, 'rgba(255,240,200,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();

  const tmpM = new THREE.Matrix4();
  // a phospholipid bilayer: two sheets of round heads with short tails pointing inward
  function bilayer(parent, yBot, yTop, x0, x1, z0, z1, mats, step = 0.12) {
    const nx = Math.max(2, Math.round((x1 - x0) / step)), nz = Math.max(2, Math.round((z1 - z0) / step));
    const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.058, 10, 8), mats[0], nx * nz * 2);
    const tails = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.009, 0.009, (yTop - yBot) / 2 - 0.07, 4), mats[1], nx * nz * 4);
    let h = 0, t = 0;
    for (const [y, dir] of [[yBot, 1], [yTop, -1]]) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const px = x0 + (i + 0.5) * (x1 - x0) / nx + (k % 2) * 0.03, pz = z0 + (k + 0.5) * (z1 - z0) / nz;
      tmpM.makeTranslation(px, y, pz); heads.setMatrixAt(h++, tmpM);
      for (const o of [-0.022, 0.022]) { tmpM.makeTranslation(px + o, y + dir * ((yTop - yBot) / 4 + 0.02), pz); tails.setMatrixAt(t++, tmpM); }
    }
    parent.add(heads, tails);
  }
  // lumpy purple membrane protein
  function protein(parent, x, z, y0, y1) {
    const parts = [];
    for (let i = 0; i < 9; i++) { const g = new THREE.IcosahedronGeometry(rnd(0.13, 0.19), 1); g.translate(rnd(-0.12, 0.12), lerp(y0, y1, i / 8), rnd(-0.12, 0.12)); parts.push(g); }
    const m = new THREE.Mesh(mergeGeometries(parts), std(COL.prot, 1, { roughness: 0.65, flatShading: true }));
    m.position.set(x, 0, z); parent.add(m);
  }
  // tangled mesh of thin strands confined to a box
  function weave(count, box, radius, steps = 46) {
    const geos = [];
    for (let s = 0; s < count; s++) {
      const p = new THREE.Vector3(rnd(box.x0, box.x1), rnd(box.y0, box.y1), rnd(box.z0, box.z1));
      const d = new THREE.Vector3(rnd(-1, 1), rnd(-0.35, 0.35), rnd(-1, 1)).normalize();
      const pts = [p.clone()];
      for (let i = 0; i < steps; i++) {
        d.add(new THREE.Vector3(rnd(-0.6, 0.6), rnd(-0.25, 0.25), rnd(-0.6, 0.6))).normalize();
        p.addScaledVector(d, 0.11);
        for (const ax of ['x', 'y', 'z']) { const lo = box[ax + '0'], hi = box[ax + '1']; if (p[ax] < lo || p[ax] > hi) { d[ax] *= -1; p[ax] = THREE.MathUtils.clamp(p[ax], lo, hi); } }
        pts.push(p.clone());
      }
      geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps * 2, radius, 4, false));
    }
    return mergeGeometries(geos);
  }
  const wavy = (x, z, yTop, yBot, amp = 0.06, turns = 6) => { const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40; pts.push(new THREE.Vector3(x + Math.sin(t * Math.PI * turns) * amp, lerp(yTop, yBot, t), z + Math.cos(t * Math.PI * turns) * amp * 0.6)); } return new THREE.CatmullRomCurve3(pts); };

  const half = { x0: -SW / 2, x1: SW / 2, z0: -SD / 2, z1: SD / 2 };
  function base(g) {
    const cytoMat = std(COL.cyto, 0.93, { map: cloud, roughness: 0.75 });
    const cyto = new THREE.Mesh(new THREE.BoxGeometry(SW, Y.cytoTop - Y.cytoBot, SD), cytoMat);
    cyto.position.y = (Y.cytoTop + Y.cytoBot) / 2; g.add(cyto);
    bilayer(g, Y.memBot + 0.03, Y.memTop - 0.03, half.x0, half.x1, half.z0, half.z1, [std(COL.head, 1, { roughness: 0.35 }), std(COL.tail)]);
    protein(g, -0.9, 0.35, Y.memBot - 0.05, Y.memTop + 0.05); protein(g, 0.95, -0.2, Y.memBot - 0.05, Y.memTop + 0.05);
    return cytoMat;
  }

  // ---- Gram +
  function buildPos(x) {
    const g = new THREE.Group(); g.position.x = x; root.add(g);
    const cytoMat = base(g);
    const peri = new THREE.Mesh(new THREE.BoxGeometry(SW, Y.periTop - Y.memTop, SD), std(COL.peri, 0.4, { roughness: 0.15 })); peri.position.y = (Y.periTop + Y.memTop) / 2; g.add(peri);
    const pg = new THREE.Group(); g.add(pg);
    const box = { x0: half.x0 + 0.04, x1: half.x1 - 0.04, y0: Y.periTop + 0.02, y1: Y.pgTop, z0: half.z0 + 0.04, z1: half.z1 - 0.04 };
    const pgMat = std(COL.pg, 1, { roughness: 0.45 }), pgMat2 = std(COL.pg2, 1, { roughness: 0.5 });
    pg.add(new THREE.Mesh(weave(150, box, 0.017), pgMat), new THREE.Mesh(weave(90, box, 0.013), pgMat2));
    // wall teichoic acids (through the mesh) and lipoteichoic acids (down to the membrane)
    const tMat = std(COL.teich, 1, { roughness: 0.4 }), eMat = std(COL.teichEnd);
    [[-1.4, 0.95], [-0.7, 0.95], [0.1, 0.95], [0.9, 0.95], [1.55, 0.95], [-1.1, -0.2], [0.5, 0.1]].forEach(([tx, tz], i) => {
      const low = i % 3 === 0 ? Y.memTop + 0.02 : Y.periTop + 0.05;
      pg.add(new THREE.Mesh(new THREE.TubeGeometry(wavy(tx, tz, Y.pgTop + 0.05, low, 0.05, 9), 90, 0.022, 5, false), tMat));
      const end = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), eMat); end.position.set(tx, low, tz + 0.05); pg.add(end);
    });
    return { g, cytoMat, pg, pgMats: [pgMat, pgMat2], top: Y.pgTop, pgBox: box,
      anchors: { pg: [half.x0, 0.6, half.z1], teich: [-1.4, 0.2, 0.95], peri: [half.x0, (Y.periTop + Y.memTop) / 2, half.z1], mem: [half.x0, Y.memTop - 0.05, half.z1], prot: [-0.9, (Y.memBot + Y.memTop) / 2, 0.55], cyto: [half.x0, -2.0, half.z1] } };
  }

  // ---- Gram −
  function buildNeg(x) {
    const g = new THREE.Group(); g.position.x = x; root.add(g);
    const cytoMat = base(g);
    const peri = new THREE.Mesh(new THREE.BoxGeometry(SW, Y.nPeriTop - Y.memTop, SD), std(COL.peri, 0.3, { roughness: 0.1 })); peri.position.y = (Y.nPeriTop + Y.memTop) / 2; g.add(peri);
    const pgY = -0.12, pgMat = std(COL.pg, 1, { roughness: 0.45 }), pgMat2 = std(COL.pg2, 1);
    const pg = new THREE.Group(); g.add(pg);
    const box = { x0: half.x0 + 0.04, x1: half.x1 - 0.04, y0: pgY - 0.07, y1: pgY + 0.07, z0: half.z0 + 0.04, z1: half.z1 - 0.04 };
    pg.add(new THREE.Mesh(weave(70, box, 0.015, 50), pgMat), new THREE.Mesh(weave(40, box, 0.012, 50), pgMat2));
    // lipoproteins: blue springs from the outer membrane down toward the peptidoglycan
    const lMat = std(COL.lipo, 1, { roughness: 0.35 });
    [-1.3, -0.5, 0.4, 1.2].forEach((lx, i) => g.add(new THREE.Mesh(new THREE.TubeGeometry(wavy(lx, i % 2 ? 0.5 : -0.4, Y.nPeriTop + 0.02, 0.18, 0.06, 8), 80, 0.02, 5, false), lMat)));
    // outer membrane in 8 tiles (so alcohol can break it apart), each with LPS on top
    const omMats = [std(COL.head, 1, { roughness: 0.35 }), std(COL.tail), std(COL.lpsBead, 1, { roughness: 0.4 }), std(COL.lpsTail), std(COL.porin, 1, { roughness: 0.3 }), std('#0d4a63')];
    const tiles = [], TX = 4, TZ = 2;
    const bead = new THREE.SphereGeometry(0.035, 8, 6);
    for (let i = 0; i < TX; i++) for (let k = 0; k < TZ; k++) {
      const t = new THREE.Group(); g.add(t);
      const x0 = half.x0 + i * SW / TX, x1 = x0 + SW / TX, z0 = half.z0 + k * SD / TZ, z1 = z0 + SD / TZ;
      bilayer(t, Y.nPeriTop + 0.03, Y.omTop - 0.03, x0, x1, z0, z1, omMats);
      // LPS: a short yellow lipid tail + a branching chain of green sugar beads
      const beads = [], lipids = [];
      for (let n = 0; n < 4; n++) {
        const lx = rnd(x0 + 0.1, x1 - 0.1), lz = rnd(z0 + 0.1, z1 - 0.1), y = Y.omTop + 0.03;
        lipids.push(new THREE.TubeGeometry(wavy(lx + 0.06, lz, y + 0.32, y, 0.035, 3), 24, 0.016, 4, false));
        let py = y + 0.05;
        for (let b = 0; b < 5; b++) { beads.push(new THREE.Vector3(lx, py, lz)); py += 0.07; }
        for (const ang of [-0.7, 0.6, 0.1]) { let bx = lx, by = py - 0.07; for (let b = 0; b < 3; b++) { bx += Math.sin(ang) * 0.07; by += Math.cos(ang) * 0.07; beads.push(new THREE.Vector3(bx, by, lz + ang * 0.05)); } }
      }
      const bm = new THREE.InstancedMesh(bead, omMats[2], beads.length);
      beads.forEach((p, n) => { tmpM.makeTranslation(p.x, p.y, p.z); bm.setMatrixAt(n, tmpM); });
      t.add(bm, new THREE.Mesh(mergeGeometries(lipids), omMats[3]));
      if (i === 1 && k === 1) { // the porin channel: a blue barrel with openings
        const prof = [[0.18, -0.3], [0.26, -0.22], [0.28, 0], [0.26, 0.22], [0.18, 0.3]].map(([r, yy]) => new THREE.Vector2(r, yy));
        const por = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), omMats[4]);
        por.position.set((x0 + x1) / 2 + 0.25, (Y.nPeriTop + Y.omTop) / 2, z0 + 0.35); t.add(por);
        [0, 1, 2, 3].forEach(q => { const hm = new THREE.Mesh(new THREE.CircleGeometry(0.07, 14), omMats[5]); const a = q * Math.PI / 2 + 0.4; hm.position.set(por.position.x + Math.cos(a) * 0.285, por.position.y + (q % 2 ? 0.08 : -0.08), por.position.z + Math.sin(a) * 0.285); hm.lookAt(por.position.x + Math.cos(a) * 2, hm.position.y, por.position.z + Math.sin(a) * 2); t.add(hm); });
        t.userData.porin = por;
      }
      t.userData.v = new THREE.Vector3(rnd(-0.6, 0.6), rnd(1.4, 2.4), rnd(-0.4, 0.6));
      t.userData.r = new THREE.Vector3(rnd(-1.5, 1.5), rnd(-1, 1), rnd(-1.5, 1.5));
      tiles.push(t);
    }
    const porTile = tiles.find(t => t.userData.porin);
    return { g, cytoMat, pg, pgMats: [pgMat, pgMat2], top: Y.omTop + 0.7, pgBox: box, tiles, omMats,
      anchors: { lps: [half.x1, Y.omTop + 0.35, half.z1 - 0.2], porin: () => porTile.userData.porin.position.toArray(), om: [half.x1, (Y.nPeriTop + Y.omTop) / 2, half.z1], lipo: [1.2, 0.42, 0.5], peri: [half.x1, 0.35, half.z1], pg: [half.x1, pgY, half.z1], mem: [half.x1, (Y.memBot + Y.memTop) / 2, half.z1], cyto: [half.x1, -2.0, half.z1] } };
  }

  const cells = { '+': buildPos(swap ? 2.35 : -2.35), '-': buildNeg(swap ? -2.35 : 2.35) };
  // dye spots inside each cell
  for (const [k, c] of Object.entries(cells)) {
    c.spots = [];
    for (let i = 0; i < N; i++) {
      const r = Math.random();
      const y = k === '+' ? (r < 0.7 ? rnd(c.pgBox.y0, c.pgBox.y1) : rnd(Y.cytoBot + 0.15, Y.cytoTop - 0.1))
        : (r < 0.35 ? rnd(Y.memTop + 0.05, Y.nPeriTop - 0.05) : rnd(Y.cytoBot + 0.15, Y.cytoTop - 0.1));
      c.spots.push(new THREE.Vector3(rnd(-SW / 2 + 0.12, SW / 2 - 0.12), y, rnd(-SD / 2 + 0.12, SD / 2 - 0.12)));
    }
    const sph = new THREE.SphereGeometry(0.06, 10, 8);
    const mk = col => { const m = new THREE.InstancedMesh(sph, std(col, 1, { emissive: new THREE.Color(col), emissiveIntensity: 0.3 }), N); m.count = 0; m.frustumCulled = false; c.g.add(m); return m; };
    c.parts = { cv: mk(COL.cv), io: mk(COL.io), saf: mk(COL.saf) };
  }
  const wash = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.08, SD + 0.3), std(COL.alc, 0.5, { roughness: 0.1 })); wash.visible = false; root.add(wash);

  // ---------------------------------------------------------------- particles + tween engine
  const st = { '+': { cv: [], io: [], saf: [] }, '-': { cv: [], io: [], saf: [] } };
  const dummy = new THREE.Object3D();
  function writeParticles() {
    for (const k of ['+', '-']) for (const kind of ['cv', 'io', 'saf']) {
      const arr = st[k][kind], im = cells[k].parts[kind];
      im.count = arr.length;
      arr.forEach((p, i) => { dummy.position.copy(p.p); dummy.scale.setScalar(Math.max(0.001, p.s)); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
      im.instanceMatrix.needsUpdate = true;
    }
  }
  const tweens = [];
  const tween = (dur, fn) => new Promise(res => tweens.push({ t: 0, dur: reduced ? dur * 0.4 : dur, fn, res }));
  const wait = ms => new Promise(r => setTimeout(r, reduced ? ms * 0.4 : ms));
  const colorTo = (mats, color, f = 1) => { const to = new THREE.Color(color); const from = mats.map(m => m.color.clone()); return tween(1.0, t => mats.forEach((m, i) => m.color.copy(from[i]).lerp(to, t * f))); };
  function rain(kind, n, k, targets, scale = 1) {
    const c = cells[k], items = [];
    for (let i = 0; i < n; i++) {
      const to = (targets ? targets[i % targets.length] : c.spots[i % c.spots.length]).clone();
      const from = new THREE.Vector3(to.x + rnd(-0.3, 0.3), c.top + rnd(1.0, 3.0), to.z + rnd(-0.3, 0.3));
      const p = { p: from.clone(), s: scale, from, to, d: rnd(0, 0.45) }; st[k][kind].push(p); items.push(p);
    }
    return tween(2.2, t => { for (const p of items) { const u = Math.max(0, Math.min(1, (t - p.d) / (1 - p.d))); p.p.lerpVectors(p.from, p.to, ease(u)); } writeParticles(); });
  }

  // ---------------------------------------------------------------- the four steps
  let busy = Promise.resolve(), done = 0, running = false;
  const P = cells['+'], Ng = cells['-'];
  const STEPS = [
    async () => {
      cap.innerHTML = T(['<b>1. Kristal ungu</b> meresap ke dalam KEDUA-DUA sel → semua jadi ungu.', '<b>1. Crystal violet</b> soaks into BOTH cells → everything turns purple.']);
      await Promise.all([rain('cv', N, '+'), rain('cv', N, '-'), wait(800).then(() => Promise.all([colorTo(P.pgMats, COL.dyedPos, 0.85), colorTo(Ng.pgMats, COL.dyedPos, 0.85), colorTo([P.cytoMat, Ng.cytoMat], '#9b6cc8', 0.8)]))]);
    },
    async () => {
      cap.innerHTML = T(['<b>2. Iodin</b> bergabung dengan pewarna → gumpalan BESAR (kompleks CV–I).', '<b>2. Iodine</b> joins the dye → BIG clumps (CV–I complex).']);
      await Promise.all(['+', '-'].map(k => rain('io', Math.floor(N * 0.8), k, st[k].cv.map(p => p.p), 0.8)));
      await Promise.all([
        tween(0.8, t => { for (const k of ['+', '-']) { st[k].cv.forEach(p => { p.s = 1 + t * 0.9; }); st[k].io.forEach(p => { p.s = 0.8 * (1 - t); }); } writeParticles(); }),
        colorTo([P.parts.cv.material, Ng.parts.cv.material], COL.cvi), colorTo(P.pgMats, COL.dyedDark, 0.9), colorTo(Ng.pgMats, COL.dyedDark, 0.9), colorTo([P.cytoMat, Ng.cytoMat], '#6d3a9c', 0.9),
      ]);
      st['+'].io.length = 0; st['-'].io.length = 0; writeParticles();
    },
    async () => {
      cap.innerHTML = T([`<b>3. Alkohol</b>: membran luar ${cellWord} ${nameOf['-']} pecah dan gumpalan TERLEPAS. Peptidoglikan tebal ${cellWord} ${nameOf['+']} mengecut dan MEMERANGKAP gumpalan.`, `<b>3. Alcohol</b>: the outer membrane of ${cellWord} ${nameOf['-']} breaks and the clumps ESCAPE. The thick peptidoglycan of ${cellWord} ${nameOf['+']} shrinks and TRAPS them.`]);
      wash.visible = true; wash.material.opacity = 0.5;
      await tween(1.4, t => { wash.position.y = lerp(Ng.top + 1.2, Y.memTop, ease(t)); });
      Ng.omMats.forEach(m => { m.transparent = true; m.depthWrite = false; m.needsUpdate = true; });
      const neg = st['-'].cv;
      neg.forEach(p => { p.from = p.p.clone(); p.to = new THREE.Vector3(p.p.x + rnd(-0.7, 0.7), Ng.top + rnd(1.2, 3.2), p.p.z + rnd(-0.5, 0.5)); p.d = (p.p.y > Y.cytoTop ? 0 : 0.25) + rnd(0, 0.25); });
      const base0 = Ng.tiles.map(t => t.position.clone());
      await Promise.all([
        tween(2.8, t => {
          Ng.tiles.forEach((tile, i) => { tile.position.copy(base0[i]).addScaledVector(tile.userData.v, ease(t) * 1.4); tile.rotation.set(tile.userData.r.x * t * 0.6, tile.userData.r.y * t * 0.6, tile.userData.r.z * t * 0.6); });
          Ng.omMats.forEach(m => { m.opacity = 1 - ease(t); });
          neg.forEach(p => { const u = Math.max(0, Math.min(1, (t - p.d) / (1 - p.d))); p.p.lerpVectors(p.from, p.to, ease(u)); p.s = 1.9 * (1 - Math.max(0, u - 0.7) / 0.3); });
          st['+'].cv.forEach(p => { p.p.x = p.to.x + Math.sin(t * 22 + p.to.z * 9) * 0.02; });
          writeParticles();
        }),
        tween(1.6, t => { P.pg.scale.y = 1 - 0.1 * ease(t); P.pg.position.y = 0.1 * ease(t) * Y.periTop; }),
        colorTo(Ng.pgMats, COL.pg), colorTo([Ng.cytoMat], COL.cyto),
        tween(1.6, t => { wash.material.opacity = 0.3 * (1 - t); }).then(() => { wash.visible = false; }),
      ]);
      Ng.tiles.forEach(t => { t.visible = false; });
      neg.length = 0; writeParticles();
    },
    async () => {
      cap.innerHTML = T([`<b>4. Safranin</b> mewarnakan sel yang kini tiada warna (${cellWord} ${nameOf['-']}) → MERAH JAMBU. ${cellWord} ${nameOf['+']} kekal UNGU.`, `<b>4. Safranin</b> colours the now colourless cell (${cellWord} ${nameOf['-']}) → PINK. ${cellWord} ${nameOf['+']} stays PURPLE.`]);
      await Promise.all([rain('saf', Math.floor(N * 0.5), '+'), rain('saf', N, '-'), wait(800).then(() => Promise.all([colorTo(Ng.pgMats, COL.dyedPink, 0.85), colorTo([Ng.cytoMat], '#f08aae', 0.9)]))]);
      cap.innerHTML = T([`🤔 ${cellWord} A dan ${cellWord} B — yang mana Gram +? Buat ramalan anda!`, `🤔 ${cellWord} A and ${cellWord} B — which one is Gram +? Make your prediction!`]);
    },
  ];
  const play = n => { running = true; busy = busy.then(() => { if (n === done + 1) { done = n; return STEPS[n - 1](); } }).finally(() => { running = false; }); return busy; };

  const original = { pgP: P.pgMats.map(m => m.color.clone()), pgN: Ng.pgMats.map(m => m.color.clone()), tiles: Ng.tiles.map(t => t.position.clone()) };
  function reset() {
    tweens.length = 0;
    for (const k of ['+', '-']) { st[k].cv.length = 0; st[k].io.length = 0; st[k].saf.length = 0; cells[k].cytoMat.color.set(COL.cyto); cells[k].parts.cv.material.color.set(COL.cv); }
    P.pgMats.forEach((m, i) => m.color.copy(original.pgP[i])); Ng.pgMats.forEach((m, i) => m.color.copy(original.pgN[i]));
    P.pg.scale.y = 1; P.pg.position.y = 0;
    Ng.tiles.forEach((t, i) => { t.visible = true; t.position.copy(original.tiles[i]); t.rotation.set(0, 0, 0); });
    Ng.omMats.forEach(m => { m.opacity = 1; m.transparent = false; m.depthWrite = true; m.needsUpdate = true; });
    wash.visible = false; done = 0; busy = Promise.resolve();
    cap.innerHTML = T(['🔍 Zum masuk ke dinding sel', '🔍 Zooming into the cell wall']);
    for (const k of ['+', '-']) { tagEl[k].textContent = `${cellWord} ${nameOf[k]}`; tagEl[k].classList.remove('is-gp', 'is-gn'); }
    revealed = false;
    writeParticles();
  }
  let revealed = false;
  async function replay() { await busy; const r = revealed; reset(); revealed = r; running = true; for (let i = 1; i <= 4; i++) { await play(i); running = true; await wait(700); } running = false; if (revealed) api.reveal(); }

  // ---------------------------------------------------------------- view, rotation, labels, loop
  let W = 1, H = 1;
  var resize = () => {
    W = host.clientWidth || 1; H = host.clientHeight || 1; renderer.setSize(W, H, false); camera.aspect = W / H;
    const a = W / H, dist = (a < 1.2 ? 23 : a < 1.6 ? 16.5 : 14) * (showLabels && a < 1.6 ? 1.12 : 1);
    const d = dist / zoom;
    camera.position.set(0, d * 0.2, d); camera.lookAt(0, -0.35, 0); camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  root.rotation.set(0.12, -0.28, 0);
  let held = null, lx = 0, ly = 0;
  const cv = renderer.domElement;
  const rot = (dx, dy) => { root.rotation.y = THREE.MathUtils.clamp(root.rotation.y + dx * 0.008, -1.1, 1.1); root.rotation.x = THREE.MathUtils.clamp(root.rotation.x + dy * 0.006, -0.3, 0.8); };
  const ptrs = new Map(); let pinch0 = 0, zoom0 = 1;
  const spread = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  cv.addEventListener('pointerdown', e => {
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture(e.pointerId);
    if (ptrs.size === 2) { held = null; pinch0 = spread(); zoom0 = zoom; } else { held = 'm'; lx = e.clientX; ly = e.clientY; }
  });
  cv.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2 && pinch0 > 0) setZoom(zoom0 * spread() / pinch0);
    else if (held === 'm') { rot(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; }
  });
  const upPtr = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0; if (!ptrs.size) held = null; };
  cv.addEventListener('pointerup', upPtr); cv.addEventListener('pointercancel', upPtr);
  cv.addEventListener('wheel', e => { e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); }, { passive: false });

  const v = new THREE.Vector3();
  const proj = (arr, grp, mirror = false) => { v.fromArray(typeof arr === 'function' ? arr() : arr); if (mirror && Math.abs(Math.abs(v.x) - SW / 2) < 1e-6) v.x = -v.x; v.applyMatrix4(grp.matrixWorld).project(camera); return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H]; };
  const tagEl = { '+': ui.querySelector('[data-t="+"]'), '-': ui.querySelector('[data-t="-"]') };
  const labEls = [...ui.querySelectorAll('.mm-g3-lab')];
  svgL.innerHTML = labEls.map(() => '<line/><circle r="3.5"/>').join('');
  const lines = [...svgL.querySelectorAll('line')], dots = [...svgL.querySelectorAll('circle')];
  // outer screen edge of each block, so the labels sit just outside it
  const edgeOf = (c, side) => { let ext = side < 0 ? Infinity : -Infinity; for (const xx of [-SW / 2, SW / 2]) for (const yy of [Y.cytoBot, c.top]) for (const zz of [-SD / 2, SD / 2]) { const [sx] = proj([xx, yy, zz], c.g); ext = side < 0 ? Math.min(ext, sx) : Math.max(ext, sx); } return ext; };
  function placeLabels() {
    for (const k of ['+', '-']) { const c = cells[k]; const [tx, ty] = proj([0, c.top + 0.45, 0], c.g); tagEl[k].style.transform = `translate(${tx}px, ${ty}px) translate(-50%, -50%)`; }
    const zoomedIn = zoom > 1.35; ui.classList.toggle('is-zoomed', zoomedIn);
    if (!showLabels || zoomedIn) return;
    for (const k of ['+', '-']) {
      const c = cells[k], side = c.g.position.x < 0 ? -1 : 1, edge = edgeOf(c, side) + side * 14;
      const pts = labEls.map((el, i) => ({ el, i })).filter(o => o.el.dataset.g === k)
        .map(o => { const [ax, ay] = proj(c.anchors[o.el.dataset.id], c.g, swap); return { ...o, ax, ay, y: ay }; }).sort((a, b) => a.y - b.y);
      for (let n = 1; n < pts.length; n++) if (pts[n].y - pts[n - 1].y < 22) pts[n].y = pts[n - 1].y + 22;
      const over = pts.length ? pts[pts.length - 1].y - (H - 12) : 0;
      if (over > 0) pts.forEach(p => { p.y -= over; });
      for (const p of pts) {
        const hide = ['om', 'lps', 'porin'].includes(p.el.dataset.id) && k === '-' && !Ng.tiles[0].visible;
        const o = hide ? '0' : '1';
        p.el.style.opacity = o;
        p.el.style.transform = `translate(${edge}px, ${p.y}px) translate(${side < 0 ? '-100%' : '0'}, -50%)`;
        const l = lines[p.i], d = dots[p.i];
        l.setAttribute('x1', p.ax); l.setAttribute('y1', p.ay); l.setAttribute('x2', edge); l.setAttribute('y2', p.y); l.style.opacity = o;
        d.setAttribute('cx', p.ax); d.setAttribute('cy', p.ay); d.style.opacity = o;
      }
    }
  }
  let raf = 0, t0 = performance.now(), sway = 0;
  const hands = new Map(); let hPinch0 = 0, hZoom0 = 1;
  const hSpread = () => { const [a, b] = [...hands.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const loop = now => {
    const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
    for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; tw.t += dt / tw.dur; tw.fn(Math.min(1, tw.t)); if (tw.t >= 1) { tweens.splice(i, 1); tw.res(); } }
    if (spin && held === null && !ptrs.size) { sway += dt; root.rotation.y = -0.28 + Math.sin(sway * 0.45) * 0.45; }
    root.updateMatrixWorld();
    renderer.render(scene, camera);
    placeLabels();
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  const api = {
    play, reset, replay,
    reveal() {
      for (const k of ['+', '-']) { tagEl[k].textContent = `${cellWord} ${nameOf[k]} = Gram ${k === '+' ? '+' : '−'}`; tagEl[k].classList.add(k === '+' ? 'is-gp' : 'is-gn'); }
      cap.innerHTML = T(['🎉 <b class="mm-gp">Gram + = UNGU</b> (peptidoglikan tebal) · <b class="mm-gn">Gram − = MERAH JAMBU</b> (membran luar + peptidoglikan nipis)', '🎉 <b class="mm-gp">Gram + = PURPLE</b> (thick peptidoglycan) · <b class="mm-gn">Gram − = PINK</b> (outer membrane + thin peptidoglycan)']);
      revealed = true;
    },
    hold: (player, x, y) => { hands.set(player, { x, y }); if (hands.size === 2) { held = null; hPinch0 = hSpread(); hZoom0 = zoom; } else { held = player; lx = x; ly = y; } },
    move: (player, x, y) => { if (!hands.has(player)) return; hands.set(player, { x, y }); if (hands.size === 2 && hPinch0 > 0) setZoom(hZoom0 * hSpread() / hPinch0); else if (held === player) { rot((x - lx) * 1.2, (y - ly) * 1.2); lx = x; ly = y; } },
    release: player => { hands.delete(player); if (held === player) held = null; if (hands.size < 2) hPinch0 = 0; },
    zoomBy: f => setZoom(zoom * f),
    get busy() { return busy; },
    get running() { return running; },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); cloud.dispose(); scene.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); },
  };
  return api;
}
