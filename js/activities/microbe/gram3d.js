// 3D zoom-in of the Gram stain: what happens inside the cell wall at each step.
// Left: a Gram + wall (thick peptidoglycan mesh). Right: a Gram − wall (thin mesh + outer membrane).
//   1 Crystal violet — purple dye rains down and soaks into both cells
//   2 Iodine         — brown iodine joins the dye and makes big dye–iodine clumps
//   3 Alcohol        — washes over: the Gram − outer membrane breaks and the clumps escape;
//                      the thick Gram + mesh shrinks and traps them
//   4 Safranin       — pink dye fills the now colourless Gram − cell; Gram + stays purple
// api = createGram3D(host, T) → { play(step 1-4): Promise, reset(), replay(), dispose() }
import * as THREE from '../../../vendor/three/three.module.js';

const C = {
  cyto: '#efe9df', mem: '#f2c14e', pg: '#c9d6e8', om: '#7fd1c7', lps: '#bfe8e1',
  cv: '#5b2a86', cvi: '#3a1257', io: '#8a4b12', alc: '#bfe0ea', saf: '#e2457a',
};
const SW = 3.4, SD = 2.0;               // slab width (x) and depth (z)
const N = 150;                          // dye particles per cell

const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a, b, t) => a + (b - a) * t;

export function createGram3D(host, T) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { renderer = null; }
  if (!renderer || !renderer.getContext()) {
    host.innerHTML = `<p class="lw-loading">${T(['Oops! Peranti ini tidak dapat memaparkan 3D.', 'Oops! This device cannot show 3D.'])}</p>`;
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.domElement.className = 'mm-3dcanvas';
  host.prepend(renderer.domElement);
  const overlay = document.createElement('div');
  overlay.className = 'mm-g3-ui';
  overlay.innerHTML = `<span class="mm-g3-tag" data-t="gp">Gram +</span><span class="mm-g3-tag" data-t="gn">Gram −</span>
    <span class="mm-g3-lab" data-l="pgp">${T(['Peptidoglikan TEBAL', 'THICK peptidoglycan'])}</span>
    <span class="mm-g3-lab" data-l="pgn">${T(['Peptidoglikan nipis', 'Thin peptidoglycan'])}</span>
    <span class="mm-g3-lab" data-l="om">${T(['Membran luar', 'Outer membrane'])}</span>
    <span class="mm-g3-lab" data-l="cm">${T(['Membran sel', 'Cell membrane'])}</span>
    <div class="mm-g3-cap" id="g3cap">${T(['🔍 Zum masuk ke dinding sel', '🔍 Zooming into the cell wall'])}</div>`;
  host.appendChild(overlay);
  const cap = overlay.querySelector('#g3cap');

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(3, 8, 6); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x5eead4, 0.6); rim.position.set(-6, 2, -5); scene.add(rim);
  const root = new THREE.Group(); scene.add(root);
  const mat = (c, o = 1, e = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, transparent: o < 1, opacity: o, depthWrite: o >= 1, ...e });

  // ---------------------------------------------------------------- build one cell-wall slab
  function buildCell(gram, x) {
    const g = new THREE.Group(); g.position.x = x; root.add(g);
    const pos = gram === '+';
    const cytoMat = mat(C.cyto, 0.92);
    const cyto = new THREE.Mesh(new THREE.BoxGeometry(SW, 1.1, SD), cytoMat); cyto.position.y = -1.25; g.add(cyto);
    // cell membrane: a phospholipid bilayer (two thin sheets with heads)
    const memY = -0.58;
    const memMat = mat(C.mem);
    for (const dy of [-0.07, 0.07]) { const m = new THREE.Mesh(new THREE.BoxGeometry(SW, 0.05, SD), memMat); m.position.y = memY + dy; g.add(m); }
    const headGeo = new THREE.SphereGeometry(0.045, 8, 6);
    const heads = new THREE.InstancedMesh(headGeo, mat('#f7d77c'), 2 * 18 * 10); let hi = 0; const m4 = new THREE.Matrix4();
    for (const dy of [-0.11, 0.11]) for (let i = 0; i < 18; i++) for (let k = 0; k < 10; k++) { m4.makeTranslation(-SW / 2 + 0.1 + i * (SW - 0.2) / 17, memY + dy, -SD / 2 + 0.1 + k * (SD - 0.2) / 9); heads.setMatrixAt(hi++, m4); }
    g.add(heads);
    // peptidoglycan mesh: glycan strands (along x) + peptide cross-links (along z), stacked in layers
    const layers = pos ? 6 : 1, y0 = memY + 0.35, gap = 0.27;
    const pg = new THREE.Group(); g.add(pg);
    const pgMat = mat(C.pg, 1, { emissive: new THREE.Color('#33445a'), emissiveIntensity: 0.25 });
    const strand = new THREE.CylinderGeometry(0.035, 0.035, SW, 6).rotateZ(Math.PI / 2);
    const link = new THREE.CylinderGeometry(0.022, 0.022, SD / 6, 5).rotateX(Math.PI / 2);
    for (let L = 0; L < layers; L++) {
      const y = y0 + L * gap;
      for (let k = 0; k < 7; k++) { const s = new THREE.Mesh(strand, pgMat); s.position.set(0, y, -SD / 2 + 0.14 + k * (SD - 0.28) / 6); pg.add(s); }
      for (let i = 0; i < 10; i++) for (let k = 0; k < 6; k++) { const l = new THREE.Mesh(link, pgMat); l.position.set(-SW / 2 + 0.17 + i * (SW - 0.34) / 9 + (L % 2) * 0.08, y, -SD / 2 + 0.14 + (k + 0.5) * (SD - 0.28) / 6); pg.add(l); }
      if (L < layers - 1) for (let i = 0; i < 5; i++) { const v = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, gap, 5), pgMat); v.position.set(-SW / 2 + 0.4 + i * 0.65, y + gap / 2, (i % 2 ? 0.3 : -0.4)); pg.add(v); }
    }
    const pgTop = y0 + (layers - 1) * gap;
    // Gram −: outer membrane with LPS "hairs" on top
    let om = null;
    if (!pos) {
      om = new THREE.Group(); g.add(om);
      const omMat = mat(C.om, 0.95);
      const omY = pgTop + 0.42;
      for (const dy of [-0.06, 0.06]) { const m = new THREE.Mesh(new THREE.BoxGeometry(SW, 0.05, SD), omMat); m.position.y = omY + dy; om.add(m); }
      const lps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 4), mat(C.lps), 16 * 9);
      let li = 0; const q = new THREE.Quaternion();
      for (let i = 0; i < 16; i++) for (let k = 0; k < 9; k++) { const p = new THREE.Vector3(-SW / 2 + 0.12 + i * (SW - 0.24) / 15, omY + 0.24, -SD / 2 + 0.12 + k * (SD - 0.24) / 8); q.setFromEuler(new THREE.Euler((k % 3 - 1) * 0.25, 0, (i % 3 - 1) * 0.25)); lps.setMatrixAt(li++, new THREE.Matrix4().compose(p, q, new THREE.Vector3(1, 1, 1))); }
      om.add(lps);
      om.userData.y = omY;
      // broken pieces used when alcohol dissolves the membrane
      const bits = new THREE.Group(); bits.visible = false; g.add(bits);
      for (let i = 0; i < 18; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(SW / 6, 0.05, SD / 3), mat(C.om, 0.9)); b.position.set(-SW / 2 + SW / 12 + (i % 6) * SW / 6, omY, -SD / 3 + Math.floor(i / 6) * SD / 3); b.userData.v = new THREE.Vector3((Math.random() - 0.5) * 0.8, 1.2 + Math.random() * 1.2, (Math.random() - 0.5) * 0.8); b.userData.r = new THREE.Vector3(Math.random() * 3, Math.random() * 3, Math.random() * 3); bits.add(b); }
      om.userData.bits = bits;
    }
    // dye particles (one instanced mesh per kind)
    const sph = new THREE.SphereGeometry(0.055, 10, 8);
    const mk = (c, n) => { const m = new THREE.InstancedMesh(sph, mat(c, 1, { emissive: new THREE.Color(c), emissiveIntensity: 0.25 }), n); m.count = 0; m.frustumCulled = false; g.add(m); return m; };
    const parts = { cv: mk(C.cv, N), io: mk(C.io, N), saf: mk(C.saf, N) };
    // places dye can sit: inside the mesh layers and in the cytoplasm
    const spots = [];
    for (let i = 0; i < N; i++) {
      const inMesh = Math.random() < (pos ? 0.65 : 0.35);
      const y = inMesh ? lerp(y0 - 0.08, pgTop + 0.1, Math.random()) : lerp(-1.7, -0.85, Math.random());
      spots.push(new THREE.Vector3(lerp(-SW / 2 + 0.15, SW / 2 - 0.15, Math.random()), y, lerp(-SD / 2 + 0.15, SD / 2 - 0.15, Math.random())));
    }
    return { g, pos, cyto, cytoMat, pg, om, parts, spots, top: (om ? om.userData.y : pgTop) + 0.5, pgTop };
  }

  const cells = { '+': buildCell('+', -2.15), '-': buildCell('-', 2.15) };
  // alcohol wash sheet
  const wash = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.08, SD + 0.3), mat(C.alc, 0.45)); wash.visible = false; root.add(wash);

  // per-particle state
  const st = {};
  for (const k of ['+', '-']) st[k] = { cv: [], io: [], saf: [] };
  const dummy = new THREE.Object3D();
  function writeParticles() {
    for (const k of ['+', '-']) for (const kind of ['cv', 'io', 'saf']) {
      const arr = st[k][kind], im = cells[k].parts[kind];
      im.count = arr.length;
      arr.forEach((p, i) => { dummy.position.copy(p.p); dummy.scale.setScalar(p.s); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
      im.instanceMatrix.needsUpdate = true;
    }
  }

  // ---------------------------------------------------------------- tiny animation runner
  const tweens = [];
  const tween = (dur, fn) => new Promise(res => tweens.push({ t: 0, dur: reduced ? dur * 0.4 : dur, fn, res }));
  const wait = ms => new Promise(r => setTimeout(r, reduced ? ms * 0.4 : ms));
  const tint = (k, color) => { const from = cells[k].cytoMat.color.clone(), to = new THREE.Color(color); return tween(0.9, t => cells[k].cytoMat.color.copy(from).lerp(to, t)); };

  const rnd = (a, b) => a + Math.random() * (b - a);
  function rain(kind, n, k, targets, scale = 1) {
    const S = st[k][kind], c = cells[k];
    const items = [];
    for (let i = 0; i < n; i++) {
      const to = targets ? targets[i % targets.length].clone() : c.spots[i % c.spots.length].clone();
      const from = new THREE.Vector3(to.x + rnd(-0.3, 0.3), c.top + rnd(1.2, 3.2), to.z + rnd(-0.3, 0.3));
      const p = { p: from.clone(), s: scale, from, to, d: rnd(0, 0.45) };
      S.push(p); items.push(p);
    }
    return tween(2.2, t => { for (const p of items) { const u = Math.max(0, Math.min(1, (t - p.d) / (1 - p.d))); p.p.lerpVectors(p.from, p.to, ease(u)); } writeParticles(); });
  }

  // ---------------------------------------------------------------- the four steps
  let busy = Promise.resolve(), done = 0;
  const STEPS = [
    async () => {
      cap.innerHTML = T(['<b>1. Kristal ungu</b> meresap ke dalam KEDUA-DUA sel → semua jadi ungu.', '<b>1. Crystal violet</b> soaks into BOTH cells → everything turns purple.']);
      await Promise.all([rain('cv', N, '+'), rain('cv', N, '-'), wait(900).then(() => Promise.all([tint('+', '#7a48a8'), tint('-', '#7a48a8')]))]);
    },
    async () => {
      cap.innerHTML = T(['<b>2. Iodin</b> bergabung dengan pewarna → gumpalan BESAR (kompleks CV–I).', '<b>2. Iodine</b> joins the dye → BIG clumps (CV–I complex).']);
      const go = k => { const tg = st[k].cv.map(p => p.p.clone()); return rain('io', Math.floor(N * 0.8), k, tg, 0.8); };
      await Promise.all([go('+'), go('-')]);
      // clumps form: dye particles grow and darken, iodine disappears into them
      const grow = k => { const a = st[k].cv; return tween(0.8, t => { a.forEach(p => { p.s = 1 + t * 0.9; }); st[k].io.forEach(p => { p.s = 0.8 * (1 - t); }); writeParticles(); }); };
      await Promise.all([grow('+'), grow('-'), ...['+', '-'].map(k => { const m = cells[k].parts.cv.material, from = m.color.clone(), to = new THREE.Color(C.cvi); return tween(0.8, t => m.color.copy(from).lerp(to, t)); }), tint('+', '#40196a'), tint('-', '#40196a')]);
      st['+'].io.length = 0; st['-'].io.length = 0; writeParticles();
    },
    async () => {
      cap.innerHTML = T(['<b>3. Alkohol</b> mencuci: membran luar Gram − pecah dan gumpalan TERLEPAS. Jaring tebal Gram + mengecut dan MEMERANGKAP gumpalan.', '<b>3. Alcohol</b> washes in: the Gram − outer membrane breaks and the clumps ESCAPE. The thick Gram + mesh shrinks and TRAPS them.']);
      wash.visible = true;
      const top = Math.max(cells['+'].top, cells['-'].top) + 1.5;
      await tween(1.4, t => { wash.position.y = lerp(top, -0.4, ease(t)); wash.material.opacity = 0.45 * (1 - t * 0.6); });
      // Gram −: outer membrane breaks apart
      const n = cells['-'], om = n.om, bits = om.userData.bits;
      om.visible = false; bits.visible = true;
      const neg = st['-'].cv, inMesh = neg.filter(p => p.to.y > -0.8), inside = neg.filter(p => p.to.y <= -0.8);
      neg.forEach(p => { p.from = p.p.clone(); p.to = new THREE.Vector3(p.p.x + rnd(-0.6, 0.6), n.top + rnd(1.5, 3.5), p.p.z + rnd(-0.5, 0.5)); p.d = (inMesh.includes(p) ? 0 : 0.25) + rnd(0, 0.25); });
      // Gram +: mesh shrinks (dehydrated) — pores close
      const pgp = cells['+'].pg, base = cells['+'].pgTop;
      await Promise.all([
        tween(2.6, t => {
          bits.children.forEach(b => { b.position.addScaledVector(b.userData.v, 0.016); b.rotation.x += b.userData.r.x * 0.01; b.rotation.z += b.userData.r.z * 0.01; b.material.opacity = 0.9 * (1 - t); });
          neg.forEach(p => { const u = Math.max(0, Math.min(1, (t - p.d) / (1 - p.d))); p.p.lerpVectors(p.from, p.to, ease(u)); p.s = 1.9 * (1 - Math.max(0, u - 0.7) / 0.3); });
          st['+'].cv.forEach(p => { p.p.x = p.to.x + Math.sin((t * 20) + p.to.z * 9) * 0.02; });
          writeParticles();
        }),
        tween(1.6, t => { pgp.scale.y = 1 - 0.12 * ease(t); pgp.position.y = (1 - pgp.scale.y) * base * 0.5; }),
        tint('-', C.cyto),
        tween(1.2, t => { wash.material.opacity = 0.18 * (1 - t); }).then(() => { wash.visible = false; }),
      ]);
      neg.length = 0; bits.visible = false; writeParticles();
    },
    async () => {
      cap.innerHTML = T(['<b>4. Safranin</b> mewarnakan sel Gram − yang kini tiada warna → MERAH JAMBU. Gram + kekal UNGU (ungu gelap menutup merah jambu).', '<b>4. Safranin</b> colours the now colourless Gram − cell → PINK. Gram + stays PURPLE (dark purple hides the pink).']);
      await Promise.all([rain('saf', Math.floor(N * 0.5), '+'), rain('saf', N, '-'), wait(900).then(() => tint('-', '#e2457a'))]);
      cap.innerHTML = T(['🎉 <b class="mm-gp">Gram + = UNGU</b> · <b class="mm-gn">Gram − = MERAH JAMBU</b>', '🎉 <b class="mm-gp">Gram + = PURPLE</b> · <b class="mm-gn">Gram − = PINK</b>']);
    },
  ];
  let running = false;
  const play = n => { running = true; busy = busy.then(() => { if (n === done + 1) { done = n; return STEPS[n - 1](); } }).finally(() => { running = false; }); return busy; };

  function reset() {
    tweens.length = 0;
    for (const k of ['+', '-']) { st[k].cv.length = 0; st[k].io.length = 0; st[k].saf.length = 0; cells[k].cytoMat.color.set(C.cyto); cells[k].parts.cv.material.color.set(C.cv); cells[k].pg.scale.y = 1; cells[k].pg.position.y = 0; }
    const om = cells['-'].om; om.visible = true; om.userData.bits.visible = false;
    om.userData.bits.children.forEach((b, i) => { b.position.set(-SW / 2 + SW / 12 + (i % 6) * SW / 6, om.userData.y, -SD / 3 + Math.floor(i / 6) * SD / 3); b.rotation.set(0, 0, 0); b.material.opacity = 0.9; });
    wash.visible = false; done = 0; busy = Promise.resolve();
    cap.innerHTML = T(['🔍 Zum masuk ke dinding sel', '🔍 Zooming into the cell wall']);
    writeParticles();
  }
  async function replay() { await busy; reset(); running = true; for (let i = 1; i <= 4; i++) { await play(i); running = true; await wait(700); } running = false; }

  // ---------------------------------------------------------------- view, rotation, loop
  let W = 1, H = 1;
  const resize = () => { W = host.clientWidth || 1; H = host.clientHeight || 1; renderer.setSize(W, H, false); camera.aspect = W / H; const narrow = W / H < 1.2; camera.position.set(0, narrow ? 4.4 : 3.4, narrow ? 15.5 : 11.6); camera.lookAt(0, 0.35, 0); camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  root.rotation.set(0.05, -0.32, 0);
  let held = null, lx = 0, ly = 0;
  const cv = renderer.domElement;
  const rot = (dx, dy) => { root.rotation.y = Math.max(-1.2, Math.min(1.2, root.rotation.y + dx * 0.008)); root.rotation.x = Math.max(-0.4, Math.min(0.7, root.rotation.x + dy * 0.006)); };
  cv.addEventListener('pointerdown', e => { held = 'm'; lx = e.clientX; ly = e.clientY; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (held === 'm') { rot(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; } });
  cv.addEventListener('pointerup', () => { held = null; });

  const tags = {}; overlay.querySelectorAll('[data-t],[data-l]').forEach(e => { tags[e.dataset.t || e.dataset.l] = e; });
  const v = new THREE.Vector3();
  const tagAt = (el, x, y, z, grp) => { v.set(x, y, z).applyMatrix4(grp.matrixWorld).project(camera); el.style.transform = `translate(${(v.x * 0.5 + 0.5) * W}px, ${(-v.y * 0.5 + 0.5) * H}px) translate(-50%, -50%)`; };
  let raf = 0, t0 = performance.now(), sway = 0;
  const loop = now => {
    const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
    for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; tw.t += dt / tw.dur; tw.fn(Math.min(1, tw.t)); if (tw.t >= 1) { tweens.splice(i, 1); tw.res(); } }
    if (!reduced && held === null) { sway += dt; root.rotation.y += Math.sin(sway * 0.4) * 0.0008; }
    root.updateMatrixWorld();
    renderer.render(scene, camera);
    const gp = cells['+'], gn = cells['-'];
    tagAt(tags.gp, 0, gp.top + 0.55, 0, gp.g); tagAt(tags.gn, 0, gn.top + 0.55, 0, gn.g);
    tagAt(tags.pgp, -SW / 2 - 0.15, (gp.pgTop - 0.23 * 2.5), SD / 2, gp.g);
    tagAt(tags.pgn, SW / 2 + 0.2, gn.pgTop, SD / 2, gn.g);
    tagAt(tags.om, SW / 2 + 0.2, gn.om.userData.y, SD / 2, gn.g);
    tags.om.style.opacity = gn.om.visible ? '1' : '0';
    tagAt(tags.cm, -SW / 2 - 0.15, -0.58, SD / 2, gp.g);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  return {
    play, reset, replay,
    hold: (player, x, y) => { held = player; lx = x; ly = y; },
    move: (player, x, y) => { if (held === player) { rot((x - lx) * 1.2, (y - ly) * 1.2); lx = x; ly = y; } },
    release: player => { if (held === player) held = null; },
    get busy() { return busy; },
    get running() { return running; },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); scene.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); },
  };
}
