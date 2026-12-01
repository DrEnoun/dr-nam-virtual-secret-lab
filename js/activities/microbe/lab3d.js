// Bonus game — 3D Bacteria Lab (Three.js + real 3D models from NIH 3D, bundled for offline use).
// Four tabs:
//   Shapes     — 12 shapes and arrangements (coccus … spirochete), coloured by their Gram result
//   Cell walls — Gram + and Gram − walls (NIH 3D models), tap a layer to learn it, or compare both
//   Gram stain — add the four reagents to real 3D cells and watch the colours change
//   Quiz       — 10 questions on the 3D models (score /100)
// Rotate: pinch and move your hand (or drag). Text and model credits: data/microbe/lab3d.json.
import * as THREE from '../../../vendor/three/three.module.js';
import { GLTFLoader } from '../../../vendor/three/addons/loaders/GLTFLoader.js';

const MODELS = 'data/microbe/models/';
let dataP = null, modelP = null;
const loadData = () => (dataP ??= fetch('data/microbe/lab3d.json').then(r => { if (!r.ok) throw new Error('lab3d'); return r.json(); }));
const loadGlb = f => new Promise((res, rej) => new GLTFLoader().load(MODELS + f, g => res(g.scene), undefined, rej));
// Geometry is loaded once and shared between visits (never disposed).
const loadModels = D => (modelP ??= Promise.all([loadGlb('coccus.glb'), loadGlb('rod.glb'), loadGlb('vibrio.glb'), loadGlb(D.walls['+'].file), loadGlb(D.walls['-'].file)])
  .then(([c, r, v, wp, wn]) => {
    // The files store compact (quantized) numbers plus a scale on the parent node.
    // Turn the first mesh into plain float geometry in real units, so cells can be placed side by side.
    const first = s => {
      let m = null; s.traverse(o => { if (!m && o.isMesh) m = o; });
      s.updateMatrixWorld(true);
      const src = m.geometry, g = new THREE.BufferGeometry();
      for (const name of ['position', 'normal']) {
        const a = src.attributes[name], f = new Float32Array(a.count * 3);
        for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); }
        g.setAttribute(name, new THREE.BufferAttribute(f, 3));
      }
      g.setIndex(src.index);
      g.applyMatrix4(m.matrixWorld);
      g.center();
      return g;
    };
    return { coccus: first(c), rod: first(r), vibrio: first(v), spiral: spiralGeo(0.5, 1.7, 2.6, 0.2), spirochete: spiralGeo(0.24, 0.62, 10, 0.085), wall: { '+': wp, '-': wn } };
  })
  .catch(e => { modelP = null; throw e; }));

/** A helix tube with round ends (spirillum: wide and stiff; spirochete: tight and thin). */
function spiralGeo(R, pitch, turns, r) {
  const len = pitch * turns;
  class Helix extends THREE.Curve {
    getPoint(t, v = new THREE.Vector3()) { const a = t * turns * Math.PI * 2; return v.set(t * len - len / 2, Math.cos(a) * R, Math.sin(a) * R); }
  }
  const tube = new THREE.TubeGeometry(new Helix(), Math.round(turns * 48), r, 18, false);
  // close both ends with half spheres so it looks like one smooth cell
  const h = new Helix(), parts = [tube];
  for (const t of [0, 1]) {
    const cap = new THREE.SphereGeometry(r, 18, 12);
    const p = h.getPoint(t); cap.translate(p.x, p.y, p.z); parts.push(cap);
  }
  const merged = mergeGeos(parts);
  parts.forEach(g => g.dispose());
  return merged;
}
function mergeGeos(list) {
  const geos = list.map(g => (g.index ? g.toNonIndexed() : g));
  let n = 0; geos.forEach(g => { n += g.attributes.position.count; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0;
  geos.forEach(g => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geos.forEach((g, i) => { if (g !== list[i]) g.dispose(); });
  return out;
}

// Where each cell sits in an arrangement (cell diameter = 1).
const HEX = [[0, 0, 0], [1, 0, 0], [0.5, 0.87, 0], [-0.5, 0.87, 0], [-1, 0, 0], [-0.5, -0.87, 0], [0.5, -0.87, 0], [0, 0.55, 0.82], [0.5, -0.32, 0.82], [-0.5, -0.32, 0.82], [0.02, -0.58, -0.82], [0.5, 0.3, -0.82]];
const LAYOUT = {
  single: [[0, 0, 0]],
  pair: [[-0.47, 0, 0], [0.47, 0, 0]],
  chain: [0, 1, 2, 3, 4, 5, 6].map(i => [(i - 3) * 0.96, Math.sin(i * 0.9) * 0.22, Math.cos(i * 0.7) * 0.15]),
  cluster: HEX.map(([x, y, z], i) => [x * 0.97 + ((i * 37) % 7 - 3) * 0.02, y * 0.97, z * 0.97]),
  tetrad: [[-0.49, -0.49, 0], [0.49, -0.49, 0], [-0.49, 0.49, 0], [0.49, 0.49, 0]],
  cube: [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => [x * 0.49, y * 0.49, z * 0.49]))),
};

const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function lab3d(body, A) {
  const { T, sound, says, btn, say, finish, addCleanup } = A;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let alive = true;
  addCleanup(() => { alive = false; });

  body.innerHTML = `<div class="mm-main mm-lab">
    <div class="mm-pic glass mm-3dwrap">
      <div class="lw-actions mm-tabs" role="tablist">
        ${btn(T(['Bentuk', 'Shapes']), 'mm-small mm-tab', 'data-tab="shapes" aria-pressed="true"')}
        ${btn(T(['Dinding sel', 'Cell walls']), 'mm-small mm-tab', 'data-tab="walls" aria-pressed="false"')}
        ${btn(T(['Pewarnaan Gram', 'Gram stain']), 'mm-small mm-tab', 'data-tab="stain" aria-pressed="false"')}
        ${btn(T(['Kuiz', 'Quiz']), 'mm-small mm-tab', 'data-tab="quiz" aria-pressed="false"')}
      </div>
      <div class="mm-3d" id="v3"><div class="mm-markers" id="tags"></div><p class="lw-loading mm-lab-load" id="load">${T(['Memuatkan model 3D…', 'Loading 3D models…'])}</p></div>
      <div class="lw-actions mm-3dbar">${btn(T(['⟲ Pusing sendiri', '⟲ Auto spin']), 'mm-small', `id="spin" aria-pressed="${!reduced}"`)}${btn(T(['Terima kasih model 3D', '3D model thanks']), 'mm-small', 'id="cred"')}</div>
      <div class="mm-credits" id="credits" hidden></div>
    </div>
    <div class="mm-side" id="side"></div></div>`;
  A.guardLogos(body);
  const host = body.querySelector('#v3'), tagsEl = body.querySelector('#tags'), side = body.querySelector('#side');

  // ---------------------------------------------------------------- viewer
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { renderer = null; }
  if (!renderer || !renderer.getContext()) {
    host.innerHTML = `<p class="lw-loading">${T(['Oops! Peranti ini tidak dapat memaparkan 3D. Cuba pelayar lain.', 'Oops! This device cannot show 3D. Please try another browser.'])}</p>`;
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.domElement.className = 'mm-3dcanvas';
  host.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 200);
  scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(4, 6, 7); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x5eead4, 0.9); rim.position.set(-6, -2, -5); scene.add(rim);
  const root = new THREE.Group(); scene.add(root);
  const homeRot = () => root.rotation.set(0.35, -0.55, 0);
  homeRot();
  let content = null, fitR = 1, tags = [], spinOn = !reduced, held = null, lx = 0, ly = 0, raf = 0, W = 1, H = 1;
  const owned = []; // materials made here (disposed on exit)
  const mat = (color, extra = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.04, ...extra }); owned.push(m); return m; };

  const fit = () => {
    const halfV = THREE.MathUtils.degToRad(camera.fov / 2);
    const halfH = Math.atan(Math.tan(halfV) * camera.aspect);
    camera.position.set(0, 0, (fitR / Math.sin(Math.min(halfV, halfH))) * 1.04);
    camera.near = fitR / 50; camera.far = fitR * 50; camera.updateProjectionMatrix();
  };
  function show(obj, opts = {}) {
    if (content) {
      root.remove(content);
      content.traverse(o => { if (o.isMesh) o.material.dispose(); }); // every view makes fresh materials
    }
    content = obj; root.add(obj);
    const box = new THREE.Box3().setFromObject(obj);
    obj.position.sub(box.getCenter(new THREE.Vector3()));
    fitR = box.getBoundingSphere(new THREE.Sphere()).radius * (opts.zoom || 1);
    if (opts.home !== false) homeRot();
    setTags(opts.tags || []);
    fit();
  }
  function setTags(list) {
    tagsEl.innerHTML = list.map((t, i) => `<span class="mm-tag ${t.cls || ''}" data-i="${i}">${t.html}</span>`).join('');
    tags = list.map((t, i) => ({ el: tagsEl.querySelector(`[data-i="${i}"]`), p: t.p }));
  }
  const resize = () => { W = host.clientWidth; H = host.clientHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.fov = W < H ? 50 : 36; fit(); };
  const ro = new ResizeObserver(resize); ro.observe(host); resize();

  const rotate = (dx, dy) => { root.rotation.y += dx * 0.01; root.rotation.x = Math.max(-1.4, Math.min(1.4, root.rotation.x + dy * 0.01)); };
  const cv = renderer.domElement;
  let downX = 0, downY = 0;
  cv.addEventListener('pointerdown', e => { held = 'mouse'; lx = downX = e.clientX; ly = downY = e.clientY; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (held === 'mouse') { rotate(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; } });
  cv.addEventListener('pointerup', e => { held = null; if (Math.hypot(e.clientX - downX, e.clientY - downY) < 6) onTap?.(e.clientX, e.clientY); });
  const inside = (x, y) => { const r = host.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const onGrab = e => { if (held === null && inside(e.detail.x, e.detail.y)) { held = e.detail.player; lx = e.detail.x; ly = e.detail.y; host.classList.add('is-held'); } };
  const onMove = e => { if (held === e.detail.player) { rotate((e.detail.x - lx) * 1.3, (e.detail.y - ly) * 1.3); lx = e.detail.x; ly = e.detail.y; } };
  const onRel = e => { if (held === e.detail.player) { held = null; host.classList.remove('is-held'); } };
  document.addEventListener('gesture-grab', onGrab); document.addEventListener('gesture-move', onMove); document.addEventListener('gesture-release', onRel);

  // tap on the 3D view (mouse / touch) → which mesh?
  let onTap = null;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pick = (x, y) => {
    if (!content) return null;
    const r = cv.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(content, true).find(h => h.object.visible && h.object.material.opacity > 0.3);
    return hit ? hit.object : null;
  };

  const v = new THREE.Vector3();
  let anim = null; // per-frame hook for the current tab
  let t0 = performance.now();
  const loop = now => {
    const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
    if (spinOn && held === null) root.rotation.y += dt * 0.3;
    anim?.(dt);
    root.updateMatrixWorld();
    renderer.render(scene, camera);
    for (const t of tags) {
      v.copy(t.p).applyMatrix4(content.matrixWorld).project(camera);
      t.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * W}px, ${(-v.y * 0.5 + 0.5) * H}px) translate(-50%, -50%)`;
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  addCleanup(() => {
    cancelAnimationFrame(raf); ro.disconnect();
    document.removeEventListener('gesture-grab', onGrab); document.removeEventListener('gesture-move', onMove); document.removeEventListener('gesture-release', onRel);
    owned.forEach(m => m.dispose());
    renderer.dispose();
  });

  const spinBtn = body.querySelector('#spin');
  spinBtn.addEventListener('click', () => { spinOn = !spinOn; spinBtn.setAttribute('aria-pressed', String(spinOn)); sound.select(); });

  // ---------------------------------------------------------------- builders
  let D, G;
  function buildShape(sh, color) {
    const g = new THREE.Group(), m = mat(color);
    const add = (geo, p = [0, 0, 0], rot = [0, 0, 0], sc = [1, 1, 1]) => { const o = new THREE.Mesh(geo, m); o.position.set(...p); o.rotation.set(...rot); o.scale.set(...sc); g.add(o); return o; };
    if (sh.model === 'coccus') LAYOUT[sh.layout].forEach(p => add(G.coccus, p, [p[0] * 3, p[1] * 2, 0]));
    else if (sh.model === 'rod') {
      if (sh.layout === 'short') add(G.rod, [0, 0, 0], [0, 0, 0], [0.62, 1, 1]);
      else if (sh.layout === 'rodchain') [0, 1, 2, 3].forEach(i => add(G.rod, [(i - 1.5) * 1.97, Math.sin(i * 1.3) * 0.12, 0], [0, 0, (i % 2 ? 0.06 : -0.05)]));
      else add(G.rod);
    } else add(G[sh.model]);
    return g;
  }
  function buildWall(gram, offsetX = 0) {
    const w = D.walls[gram], g = new THREE.Group(), byMesh = {};
    const src = G.wall[gram].clone(true);
    src.rotation.x = Math.PI / 2; // the outside of the cell points up
    w.parts.forEach(p => p.mesh.forEach(n => { byMesh[n] = p; }));
    src.traverse(o => {
      if (!o.isMesh) return;
      const p = byMesh[o.name] || w.parts[0];
      const tail = /tail/.test(o.name), periplasm = gram === '-' && p.id === 'pg';
      o.material = mat(tail ? '#fff1c9' : p.c, periplasm ? { transparent: true, opacity: 0.55, depthWrite: false } : {});
      o.userData = { part: p.id, base: o.material.opacity };
    });
    src.updateMatrixWorld(true);
    src.position.sub(new THREE.Box3().setFromObject(src).getCenter(new THREE.Vector3())); // centre: outside at +y, inside at −y
    g.add(src);
    g.position.x = offsetX;
    return g;
  }
  const highlight = (group, id) => group.traverse(o => {
    if (!o.isMesh) return;
    const on = !id || o.userData.part === id, m = o.material;
    m.transparent = !on || o.userData.base < 1; m.opacity = on ? o.userData.base : 0.1; m.depthWrite = on && o.userData.base >= 1;
    m.emissive.set(on && id ? '#222' : '#000'); m.needsUpdate = true;
  });

  // ---------------------------------------------------------------- tabs
  let tab = 'shapes';
  const tabBtns = body.querySelectorAll('.mm-tab');
  tabBtns.forEach(b => b.addEventListener('click', () => { if (D && G) { sound.select(); openTab(b.dataset.tab); } }));
  function openTab(id) {
    tab = id; anim = null; onTap = null;
    tabBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === id)));
    ({ shapes, walls, stain, quiz })[id]();
  }

  // ---- 1. Shapes
  const seenShapes = new Set();
  let curShape = 0;
  function shapes() {
    side.innerHTML = `<p class="mm-count" id="mode"></p>
      ${says(T(['Bakteria datang dalam banyak bentuk! <b>Tembak</b> satu nama untuk melihatnya dalam 3D. Warna menunjukkan keputusan Gram: <b class="mm-gp">ungu = Gram +</b>, <b class="mm-gn">merah jambu = Gram −</b>.', 'Bacteria come in many shapes! <b>Shoot</b> a name to see it in 3D. The colour shows the Gram result: <b class="mm-gp">purple = Gram +</b>, <b class="mm-gn">pink = Gram −</b>.']))}
      <div class="mm-shapes">${D.shapes.map((s, i) => btn(T(s.n), 'mm-small mm-shape', `data-i="${i}" aria-pressed="false"`)).join('')}</div>
      <div class="mm-info glass" id="info"></div>`;
    A.guardLogos(side);
    side.querySelectorAll('.mm-shape').forEach(b => b.addEventListener('click', () => { sound.pop(); pickShape(+b.dataset.i); }));
    pickShape(curShape);
  }
  function pickShape(i) {
    curShape = i; seenShapes.add(i);
    const s = D.shapes[i];
    show(buildShape(s, D.gramColour[s.gram]), { zoom: s.layout === 'single' && s.model === 'coccus' ? 1.7 : 1 });
    side.querySelectorAll('.mm-shape').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.i === i)));
    side.querySelector('#mode').textContent = T(['Teroka', 'Explore']) + ` · ${seenShapes.size} / ${D.shapes.length}`;
    side.querySelector('#info').innerHTML = `<h3>${T(s.n)} <span class="mm-gtag ${s.gram === '+' ? 'is-gp' : 'is-gn'}">Gram ${s.gram === '+' ? '+' : '−'}</span></h3>
      <p>${T(s.like)}</p><p class="mm-ex">${T(s.ex)}</p><p>💡 ${T(s.size)}</p>`;
  }

  // ---- 2. Cell walls
  let wallMode = '+', wallPart = null;
  function walls() {
    side.innerHTML = `<div class="lw-actions mm-wallmodes">
        ${btn('Gram +', 'mm-small mm-wm', 'data-m="+"')}${btn('Gram −', 'mm-small mm-wm', 'data-m="-"')}${btn(T(['Banding kedua-dua', 'Compare both']), 'mm-small mm-wm', 'data-m="both"')}
      </div>
      ${says('')}
      <div class="mm-parts" id="wparts"></div>
      <div id="wextra"></div>`;
    A.guardLogos(side);
    side.querySelectorAll('.mm-wm').forEach(b => b.addEventListener('click', () => { sound.select(); wallMode = b.dataset.m; wallPart = null; drawWall(); }));
    drawWall();
  }
  function drawWall() {
    side.querySelectorAll('.mm-wm').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.m === wallMode)));
    const out = [T(['Luar sel ↑', 'Outside the cell ↑']), T(['Dalam sel (sitoplasma) ↓', 'Inside the cell (cytoplasm) ↓'])];
    const partsBox = side.querySelector('#wparts'), extra = side.querySelector('#wextra');
    if (wallMode === 'both') {
      const g = new THREE.Group(); g.add(buildWall('+', -2.7), buildWall('-', 2.7));
      show(g, { tags: [
        { html: 'Gram +', cls: 'is-big is-gp', p: new THREE.Vector3(-2.7, 2.35, 0) }, { html: 'Gram −', cls: 'is-big is-gn', p: new THREE.Vector3(2.7, 2.35, 0) },
        { html: out[1], p: new THREE.Vector3(0, -2.25, 0) }] });
      root.rotation.set(0.2, 0, 0);
      say(side, T(['Bandingkan! Gram + ada <b>span tebal</b> (peptidoglikan). Gram − ada <b>span nipis</b> dan <b>baju hujan</b> (membran luar).', 'Compare! Gram + has a <b>thick sponge</b> (peptidoglycan). Gram − has a <b>thin sponge</b> and a <b>raincoat</b> (outer membrane).']));
      partsBox.innerHTML = '';
      extra.innerHTML = `<table class="mm-table glass">${D.walls.compare.map((r, k) => `<tr>${r.map(c => (k ? '<td>' : '<th>') + T(c)).join('')}</tr>`).join('')}</table>`;
      onTap = null;
      return;
    }
    const w = D.walls[wallMode], g = buildWall(wallMode);
    show(g, { zoom: 0.82, tags: [{ html: out[0], p: new THREE.Vector3(0, 2.1, 0) }, { html: out[1], p: new THREE.Vector3(0, -2.1, 0) }] });
    say(side, `<b>${T(w.n)}</b> — ${T(w.intro)} ${T(['<b>Tembak</b> satu lapisan (atau ketuk model).', '<b>Shoot</b> a layer (or tap the model).'])}`);
    partsBox.innerHTML = w.parts.map(p => btn(`<i class="mm-dot" style="background:${p.c}"></i>${T(p.n)}`, 'mm-small mm-wpart', `data-id="${p.id}" aria-pressed="false"`)).join('');
    extra.innerHTML = '';
    const choose = id => {
      wallPart = wallPart === id ? null : id;
      highlight(g, wallPart);
      partsBox.querySelectorAll('.mm-wpart').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === wallPart)));
      const p = w.parts.find(x => x.id === wallPart);
      say(side, p ? `<b>${T(p.n)}</b> — ${T(p.f)}` : `<b>${T(w.n)}</b> — ${T(w.intro)}`);
    };
    partsBox.querySelectorAll('.mm-wpart').forEach(b => b.addEventListener('click', () => { sound.pop(); choose(b.dataset.id); }));
    onTap = (x, y) => { const o = pick(x, y); if (o) { sound.pop(); choose(o.userData.part); } };
  }

  // ---- 3. Gram stain
  function stain() {
    const gp = buildShape(D.shapes.find(s => s.id === 'staphylococcus'), '#efe9df');
    const gn = new THREE.Group();
    [[0, 0, 0, 0.3], [0.4, 1.25, 0.3, -0.5], [-0.3, -1.3, -0.2, 0.9], [1.5, -0.3, 0.4, 1.4]].forEach(([x, y, z, a]) => {
      const o = new THREE.Mesh(G.rod, mat('#efe9df')); o.position.set(x, y, z); o.rotation.set(a * 0.4, a * 0.7, a); gn.add(o);
    });
    gp.position.x = -2.3; gn.position.x = 2.3;
    const g = new THREE.Group(); g.add(gp, gn);
    show(g, { tags: [{ html: '<i>Staphylococcus</i>', cls: 'is-big', p: new THREE.Vector3(-2.3, 2.1, 0) }, { html: '<i>E. coli</i>', cls: 'is-big', p: new THREE.Vector3(2.3, 2.1, 0) }] });
    root.rotation.set(0.15, 0, 0);
    const colorOf = { '+': new THREE.Color(D.gramColour['+']), '-': new THREE.Color(D.gramColour['-']), n: new THREE.Color('#efe9df') };
    const target = [colorOf.n, colorOf.n];
    const mats = [[], []];
    gp.traverse(o => { if (o.isMesh) mats[0].push(o.material); });
    gn.traverse(o => { if (o.isMesh) mats[1].push(o.material); });
    anim = dt => { [0, 1].forEach(k => mats[k].forEach(m => m.color.lerp(target[k], Math.min(1, dt * 3)))); };
    let step = 0;
    side.innerHTML = `${says(T(['Ini sel <b>Staphylococcus</b> dan <b>E. coli</b> yang belum diwarnakan. Yang mana Gram +? <b>Tembak</b> botol mengikut urutan 1 → 4 dan ramalkan!', 'These are unstained <b>Staphylococcus</b> and <b>E. coli</b> cells. Which one is Gram +? <b>Shoot</b> the bottles in order 1 → 4 and predict!']))}
      <div class="mm-steps">${D.stain.map((r, i) => `<button class="sticker mm-small mm-step" data-target data-i="${i}"><i class="mm-dot" style="background:${r.c}"></i>${i + 1}. ${T(r.n)}</button>`).join('')}</div>
      <ol class="mm-log" id="slog"></ol>
      <div class="lw-actions">${btn(T(['↺ Mula semula', '↺ Start again']), 'mm-small', 'id="sreset"')}</div>`;
    A.guardLogos(side);
    const log = side.querySelector('#slog');
    side.querySelectorAll('.mm-step').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.i;
      if (i !== step) { sound.wrong(); b.classList.remove('mm-shake'); void b.offsetWidth; b.classList.add('mm-shake'); say(side, T(['Ikut urutan: tembak botol nombor ', 'Follow the order: shoot bottle number ']) + (step + 1) + '.'); return; }
      const r = D.stain[i];
      sound.pop(); step++; b.disabled = true; b.classList.add('is-used');
      target[0] = colorOf[r.after[0]]; target[1] = colorOf[r.after[1]];
      log.insertAdjacentHTML('beforeend', `<li><b>${T(r.n)}</b></li>`);
      say(side, `<b>${i + 1}. ${T(r.n)}</b> — ${T(r.f)}`);
      if (step === 4) setTimeout(() => alive && tab === 'stain' && say(side, T(['🎉 Siap! Adakah ramalan anda betul? <i>Staphylococcus</i> = <b class="mm-gp">Gram + (UNGU)</b> — span tebal memerangkap pewarna. <i>E. coli</i> = <b class="mm-gn">Gram − (MERAH JAMBU)</b> — warna ungu tercuci, kemudian safranin. Lihat tab <b>Dinding sel</b> untuk melihat sebabnya.', '🎉 Done! Was your prediction right? <i>Staphylococcus</i> = <b class="mm-gp">Gram + (PURPLE)</b> — the thick sponge traps the dye. <i>E. coli</i> = <b class="mm-gn">Gram − (PINK)</b> — the purple washes out, then safranin. Open the <b>Cell walls</b> tab to see why.'])), 1200);
    }));
    side.querySelector('#sreset').addEventListener('click', () => { sound.select(); stain(); });
  }

  // ---- 4. Quiz
  function quiz() {
    const qs = [];
    shuffle(D.shapes).slice(0, 5).forEach(s => {
      const others = shuffle(D.shapes.filter(x => x.id !== s.id)).slice(0, 3);
      qs.push({ kind: 'shape', s, q: ['Apakah bentuk atau susunan ini?', 'What is this shape or arrangement?'], opts: [s, ...others].map(x => x.n), why: s.like });
    });
    shuffle(['+', '-']).forEach(gram => {
      const w = D.walls[gram], p = shuffle(w.parts)[0];
      qs.push({ kind: 'part', gram, part: p.id, q: [`Apakah bahagian yang bercahaya pada dinding ${gram === '+' ? 'Gram +' : 'Gram −'} ini?`, `What is the glowing part of this ${gram === '+' ? 'Gram +' : 'Gram −'} wall?`], opts: [p, ...shuffle(w.parts.filter(x => x.id !== p.id)).slice(0, 3)].map(x => x.n), why: p.f });
    });
    const g1 = Math.random() < 0.5 ? '+' : '-';
    qs.push({ kind: 'wall', gram: g1, q: ['Dinding sel ini Gram + atau Gram −?', 'Is this cell wall Gram + or Gram −?'], opts: g1 === '+' ? [['Gram +', 'Gram +'], ['Gram −', 'Gram −']] : [['Gram −', 'Gram −'], ['Gram +', 'Gram +']],
      why: g1 === '+' ? ['Ada satu membran dan span peptidoglikan yang tebal — itu Gram +.', 'One membrane and a thick peptidoglycan sponge — that is Gram +.'] : ['Ada dua membran (dengan LPS di luar) dan span yang nipis — itu Gram −.', 'Two membranes (with LPS outside) and a thin sponge — that is Gram −.'] });
    qs.push({ kind: 'text', q: ['Langkah manakah yang mencuci warna ungu daripada sel Gram −?', 'Which step washes the purple out of Gram − cells?'], opts: [D.stain[2].n, D.stain[0].n, D.stain[1].n, D.stain[3].n], why: D.stain[2].f });
    qs.push({ kind: 'text', q: ['Kenapa banyak antibiotik sukar masuk ke dalam bakteria Gram −?', 'Why do many antibiotics find it hard to get into Gram − bacteria?'], opts: [['Membran luar menghalangnya, seperti baju hujan', 'The outer membrane keeps them out, like a raincoat'], ['Peptidoglikan sangat tebal', 'The peptidoglycan is very thick'], ['Mereka tiada membran sel', 'They have no cell membrane'], ['Mereka sangat besar', 'They are very big']],
      why: D.walls['-'].parts.find(p => p.id === 'om').f });
    const order = shuffle(qs.slice(0, 7)).concat(qs.slice(7)); // 5 shapes + 2 wall parts (mixed), then 3 Gram questions
    let k = 0, score = 0;
    const next = () => {
      if (!alive || tab !== 'quiz') return;
      if (k >= order.length) { finish(100 * score / order.length, T([`Betul: ${score} / ${order.length}`, `Correct: ${score} / ${order.length}`])); return; }
      const q = order[k];
      if (q.kind === 'shape') show(buildShape(q.s, D.gramColour.n), { zoom: q.s.layout === 'single' && q.s.model === 'coccus' ? 1.7 : 1 });
      else if (q.kind === 'part' || q.kind === 'wall') {
        const g = buildWall(q.gram); show(g, { zoom: 0.82 });
        if (q.kind === 'part') highlight(g, q.part);
      }
      const opts = shuffle(q.opts.map((o, i) => [o, i]));
      side.innerHTML = `<p class="mm-count">${T(['Kuiz', 'Quiz'])} · ${k + 1} / ${order.length} · ${T(['Mata', 'Points'])} ${score}</p>
        <div class="mm-quiz glass"><h3>${T(q.q)}</h3><div class="mm-opts">${opts.map(([o, i]) => `<button class="sticker mm-opt" data-target data-i="${i}">${T(o)}</button>`).join('')}</div><div class="mm-why" hidden></div></div>`;
      if (q.kind === 'text') show(new THREE.Group().add(buildShape(D.shapes[3], D.gramColour['+']).translateX(-1.8), buildShape(D.shapes[6], D.gramColour['-']).translateX(1.8)));
      side.querySelectorAll('.mm-opt').forEach(b => b.addEventListener('click', () => {
        const box = side.querySelector('.mm-quiz');
        if (box.dataset.done) return;
        box.dataset.done = '1';
        const ok = +b.dataset.i === 0;
        if (ok) score++;
        ok ? sound.correct() : sound.wrong();
        box.querySelectorAll('.mm-opt').forEach(x => { x.disabled = true; if (+x.dataset.i === 0) x.classList.add('is-right'); });
        if (!ok) b.classList.add('is-wrong');
        if (q.kind === 'shape') { show(buildShape(q.s, D.gramColour[q.s.gram]), { home: false, zoom: q.s.layout === 'single' && q.s.model === 'coccus' ? 1.7 : 1 }); }
        const w = box.querySelector('.mm-why');
        w.hidden = false;
        w.innerHTML = `${says(`<b>${ok ? T(['✓ Betul! ', '✓ Correct! ']) : T(['✗ Hampir! ', '✗ Not quite! '])}</b>${T(q.why)}`)}<div class="lw-actions">${btn(k + 1 < order.length ? T(['Seterusnya →', 'Next →']) : T(['Lihat markah', 'See score']), 'mm-go', 'id="qn"')}</div>`;
        A.guardLogos(w);
        w.querySelector('#qn').addEventListener('click', () => { k++; next(); }, { once: true });
      }));
    };
    next();
  }

  // ---------------------------------------------------------------- credits
  const credBtn = body.querySelector('#cred'), credBox = body.querySelector('#credits');
  credBtn.addEventListener('click', () => {
    sound.select();
    credBox.hidden = !credBox.hidden;
    credBtn.setAttribute('aria-pressed', String(!credBox.hidden));
  });

  // ---------------------------------------------------------------- start
  loadData().then(d => { D = d; return loadModels(d); }).then(g => {
    if (!alive) return;
    G = g;
    body.querySelector('#load').remove();
    credBox.innerHTML = `<p><b>${T(['Terima kasih kepada pembuat model 3D di NIH 3D!', 'Thank you to the 3D model makers on NIH 3D!'])}</b> ${T(['Model bentuk lingkaran dibuat oleh Makmal Dr. NAM.', 'The spiral models were made by Dr. NAM’s lab.'])}</p>
      <ul>${D.credits.map(c => `<li><a href="${c.url}" target="_blank" rel="noopener">${c.title}</a> (${c.id}) — ${c.by}. <b>${c.license}</b>. ${T(c.changes)}</li>`).join('')}</ul>`;
    openTab('shapes');
  }).catch(() => {
    if (!alive) return;
    const l = body.querySelector('#load');
    if (l) l.textContent = T(['Oops! Sila cuba lagi.', 'Oops! Please try again.']);
  });
}
