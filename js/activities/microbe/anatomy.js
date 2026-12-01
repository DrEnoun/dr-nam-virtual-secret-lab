// Bonus game — 3D Bacteria Anatomy (Three.js, bundled for offline use).
// Explore: shoot / tap the numbered markers to learn each part. Rotate: pinch and move your hand (or drag).
// Challenge: Dr. NAM describes a job — shoot the part that does it.
import * as THREE from '../../../vendor/three/three.module.js';

const PARTS = [
  { id: 'capsule', n: ['Kapsul', 'Capsule'], f: ['Lapisan luar yang melekit. Ia melindungi bakteria dan membantunya bersembunyi daripada sistem imun.', 'A sticky outer layer. It protects the bacterium and helps it hide from the immune system.'],
    q: ['Lapisan luar yang melekit dan melindungi bakteria.', 'The sticky outer layer that protects the bacterium.'] },
  { id: 'wall', n: ['Dinding sel', 'Cell wall'], f: ['Diperbuat daripada peptidoglikan. Ia memberi bentuk dan menghalang sel daripada pecah. Tebal pada Gram + (sebab itu ia kekal ungu!).', 'Made of peptidoglycan. It gives the cell its shape and stops it from bursting. It is thick in Gram + bacteria (that is why they stay purple!).'],
    q: ['Bahagian yang memberi bentuk kepada sel dan menentukan warna pewarnaan Gram.', 'The part that gives the cell its shape and decides the Gram stain colour.'] },
  { id: 'membrane', n: ['Membran sel', 'Cell membrane'], f: ['Mengawal bahan yang masuk dan keluar dari sel.', 'Controls what goes into and out of the cell.'],
    q: ['Penjaga pintu yang mengawal bahan masuk dan keluar.', 'The gatekeeper that controls what goes in and out.'] },
  { id: 'cyto', n: ['Sitoplasma', 'Cytoplasm'], f: ['Cecair seperti jeli di dalam sel. Di sinilah tindak balas kimia berlaku.', 'The jelly-like fluid inside the cell. This is where chemical reactions happen.'],
    q: ['Cecair seperti jeli tempat tindak balas kimia berlaku.', 'The jelly-like fluid where chemical reactions happen.'] },
  { id: 'dna', n: ['Nukleoid (DNA)', 'Nucleoid (DNA)'], f: ['DNA utama bakteria. Tiada nukleus — DNA terapung bebas di dalam sitoplasma.', 'The bacterium’s main DNA. There is no nucleus — the DNA floats freely in the cytoplasm.'],
    q: ['DNA utama yang terapung bebas (tiada nukleus).', 'The main DNA, floating freely (no nucleus).'] },
  { id: 'plasmid', n: ['Plasmid', 'Plasmid'], f: ['Gelang DNA kecil. Ia boleh membawa gen rintang antibiotik dan dikongsi dengan bakteria lain!', 'A small ring of DNA. It can carry antibiotic-resistance genes and can be shared with other bacteria!'],
    q: ['Gelang DNA kecil yang boleh membawa gen rintang antibiotik.', 'A small DNA ring that can carry antibiotic-resistance genes.'] },
  { id: 'ribo', n: ['Ribosom', 'Ribosomes'], f: ['Kilang kecil yang membuat protein. Banyak antibiotik menyerang ribosom bakteria.', 'Tiny factories that make proteins. Many antibiotics attack bacterial ribosomes.'],
    q: ['Kilang kecil yang membuat protein.', 'Tiny factories that make proteins.'] },
  { id: 'flag', n: ['Flagelum', 'Flagellum'], f: ['Ekor panjang yang berpusing seperti kipas supaya bakteria boleh berenang.', 'A long tail that spins like a propeller so the bacterium can swim.'],
    q: ['Ekor panjang yang berpusing untuk berenang.', 'The long tail that spins to swim.'] },
  { id: 'pili', n: ['Pili', 'Pili'], f: ['Bulu-bulu halus untuk melekat pada permukaan (seperti sel kita) dan berkongsi DNA.', 'Tiny hairs used to stick to surfaces (like our cells) and to share DNA.'],
    q: ['Bulu halus untuk melekat pada permukaan.', 'Tiny hairs used to stick to surfaces.'] },
];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function anatomy(body, A) {
  const { T, sound, says, btn, say, finish, addCleanup } = A;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  body.innerHTML = `<div class="mm-main">
    <div class="mm-pic glass mm-3dwrap"><div class="mm-3d" id="v3"><div class="mm-markers" id="mk"></div></div>
      <div class="lw-actions mm-3dbar">${btn(T(['⟲ Pusing sendiri', '⟲ Auto spin']), 'mm-small', 'id="spin" aria-pressed="true"')}${btn(T(['Tunjuk / sorok lapisan luar', 'Show / hide outer layers']), 'mm-small', 'id="peel"')}</div></div>
    <div class="mm-side">
      <p class="mm-count" id="mode"></p>
      ${says(T(['Ini bakteria berbentuk rod dalam 3D! <b>Cubit dan gerakkan tangan</b> untuk memusingkannya (atau seret). <b>Tembak</b> nombor untuk mengenali setiap bahagian.', 'This is a rod-shaped bacterium in 3D! <b>Pinch and move your hand</b> to turn it (or drag). <b>Shoot</b> a number to learn each part.']))}
      <div class="mm-parts" id="parts"></div>
      <div class="lw-actions" id="act"></div>
    </div></div>`;
  A.guardLogos(body);
  const host = body.querySelector('#v3'), mk = body.querySelector('#mk');

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { renderer = null; }
  if (!renderer || !renderer.getContext()) {
    host.innerHTML = `<p class="lw-loading">${T(['Oops! Peranti ini tidak dapat memaparkan 3D. Cuba pelayar lain.', 'Oops! This device cannot show 3D. Please try another browser.'])}</p>`;
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  host.prepend(renderer.domElement);
  renderer.domElement.className = 'mm-3dcanvas';

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  camera.position.set(0, 0, 13.5);
  scene.add(new THREE.AmbientLight(0xffffff, 0.8));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(4, 5, 6); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x5eead4, 0.8); rim.position.set(-5, -2, -4); scene.add(rim);
  const root = new THREE.Group(); scene.add(root);
  const cell = new THREE.Group(); root.add(cell);
  cell.position.x = -1.4;
  root.rotation.set(0.35, -0.6, 0.1);

  const mat = (color, opacity = 1, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, side: opacity < 1 ? THREE.DoubleSide : THREE.FrontSide, ...extra });
  const capsuleAlongX = (r, len, m) => { const g = new THREE.CapsuleGeometry(r, len, 12, 32); const mesh = new THREE.Mesh(g, m); mesh.rotation.z = Math.PI / 2; return mesh; };
  const LEN = 3.2;
  const outer = new THREE.Group(); cell.add(outer);
  const meshCapsule = capsuleAlongX(1.32, LEN, mat('#7fe3d6', 0.16)); outer.add(meshCapsule);
  const meshWall = capsuleAlongX(1.12, LEN, mat('#9b7bd6', 0.32)); outer.add(meshWall);
  const meshMem = capsuleAlongX(1.0, LEN, mat('#fc7a7a', 0.3)); cell.add(meshMem);
  const meshCyto = capsuleAlongX(0.95, LEN, mat('#b9f3ea', 0.12)); cell.add(meshCyto);
  meshCapsule.renderOrder = 3; meshWall.renderOrder = 2; meshMem.renderOrder = 1;

  // nucleoid: a tangled DNA tube
  const pts = [];
  for (let i = 0; i < 26; i++) pts.push(new THREE.Vector3((Math.random() - 0.5) * 2.6, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9));
  const dnaCurve = new THREE.CatmullRomCurve3(pts);
  cell.add(new THREE.Mesh(new THREE.TubeGeometry(dnaCurve, 300, 0.045, 8, false), mat('#d4ff3a', 1, { emissive: new THREE.Color('#6a8a00'), emissiveIntensity: 0.4 })));
  // plasmids
  const plasPos = [new THREE.Vector3(1.6, 0.35, 0.3), new THREE.Vector3(-1.9, -0.3, -0.2)];
  plasPos.forEach((p, i) => { const t = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 10, 32), mat('#ffb938')); t.position.copy(p); t.rotation.set(0.6 * i + 0.4, 0.8, 0); cell.add(t); });
  // ribosomes
  const ribo = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 10, 8), mat('#5eead4'), 140);
  const m4 = new THREE.Matrix4(); let riboAnchor = null;
  for (let i = 0; i < 140; i++) {
    let p;
    do { p = new THREE.Vector3((Math.random() - 0.5) * 4.6, (Math.random() - 0.5) * 1.7, (Math.random() - 0.5) * 1.7); } while (p.y * p.y + p.z * p.z > 0.72);
    if (!riboAnchor && p.z > 0.4 && p.x < -0.4 && p.x > -1.2) riboAnchor = p.clone();
    m4.makeTranslation(p.x, p.y, p.z); ribo.setMatrixAt(i, m4);
  }
  riboAnchor ??= new THREE.Vector3(-0.8, -0.2, 0.6);
  cell.add(ribo);
  // flagellum: a helix from the right end
  const end = LEN / 2 + 1.0;
  class Helix extends THREE.Curve { getPoint(t, v = new THREE.Vector3()) { const x = end + t * 6.5; return v.set(x, Math.sin(t * Math.PI * 7) * 0.32 * Math.min(1, t * 4), Math.cos(t * Math.PI * 7) * 0.32 * Math.min(1, t * 4) - 0.0); } }
  const helix = new Helix();
  const flag = new THREE.Mesh(new THREE.TubeGeometry(helix, 200, 0.06, 8, false), mat('#e3eef8'));
  cell.add(flag);
  // pili
  const piliMat = mat('#c8d6ff');
  let piliTip = null;
  for (let i = 0; i < 34; i++) {
    const x = (Math.random() - 0.5) * LEN, a = Math.random() * Math.PI * 2;
    const dir = new THREE.Vector3(0, Math.cos(a), Math.sin(a));
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.55, 6), piliMat);
    c.position.set(x, 0, 0).add(dir.clone().multiplyScalar(1.32 + 0.27));
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    cell.add(c);
    if (!piliTip && dir.y > 0.6 && x < -0.6) piliTip = new THREE.Vector3(x, 0, 0).add(dir.clone().multiplyScalar(1.6));
  }
  piliTip ??= new THREE.Vector3(-1, 1.6, 0);

  const anchors = {
    capsule: new THREE.Vector3(1.2, -1.3, 0.25), wall: new THREE.Vector3(0.2, 1.1, 0.25), membrane: new THREE.Vector3(-0.5, -0.98, 0.3),
    cyto: new THREE.Vector3(0.6, -0.4, 0.55), dna: pts[13].clone(), plasmid: plasPos[0].clone(), ribo: riboAnchor,
    flag: helix.getPoint(0.55), pili: piliTip,
  };
  const order = shuffle(PARTS.map((p, i) => i)); // numbers are mixed so the challenge is fair
  const num = {}; order.forEach((pi, k) => { num[PARTS[pi].id] = k + 1; });
  mk.innerHTML = PARTS.map(p => `<button class="mm-mark" data-target data-id="${p.id}" aria-label="${num[p.id]}">${num[p.id]}</button>`).join('');
  const marks = {}; mk.querySelectorAll('.mm-mark').forEach(b => { marks[b.dataset.id] = b; });

  // ---- sizing, rotation, render loop
  let W = 1, H = 1;
  const resize = () => { W = host.clientWidth; H = host.clientHeight; renderer.setSize(W, H, false); camera.aspect = W / H; camera.fov = W < H ? 52 : 36; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  let spin = !reduced, held = null, lx = 0, ly = 0, raf = 0;
  const rotate = (dx, dy) => { root.rotation.y += dx * 0.01; root.rotation.x = Math.max(-1.3, Math.min(1.3, root.rotation.x + dy * 0.01)); };
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', e => { held = 'mouse'; lx = e.clientX; ly = e.clientY; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (held === 'mouse') { rotate(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; } });
  cv.addEventListener('pointerup', () => { held = null; });
  const inside = (x, y) => { const r = host.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const onGrab = e => { if (held === null && inside(e.detail.x, e.detail.y)) { held = e.detail.player; lx = e.detail.x; ly = e.detail.y; host.classList.add('is-held'); } };
  const onMove = e => { if (held === e.detail.player) { rotate((e.detail.x - lx) * 1.3, (e.detail.y - ly) * 1.3); lx = e.detail.x; ly = e.detail.y; } };
  const onRel = e => { if (held === e.detail.player) { held = null; host.classList.remove('is-held'); } };
  document.addEventListener('gesture-grab', onGrab); document.addEventListener('gesture-move', onMove); document.addEventListener('gesture-release', onRel);

  const v = new THREE.Vector3();
  let t0 = performance.now();
  const loop = now => {
    const dt = (now - t0) / 1000; t0 = now;
    if (spin && held === null) root.rotation.y += dt * 0.35;
    flag.rotation.x += dt * 4; // the flagellum spins
    root.updateMatrixWorld();
    renderer.render(scene, camera);
    for (const p of PARTS) {
      v.copy(anchors[p.id]).applyMatrix4(cell.matrixWorld).project(camera);
      const b = marks[p.id];
      b.style.transform = `translate(${(v.x * 0.5 + 0.5) * W}px, ${(-v.y * 0.5 + 0.5) * H}px) translate(-50%, -50%)`;
      b.style.zIndex = String(100 - Math.round(v.z * 50));
    }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  addCleanup(() => {
    cancelAnimationFrame(raf); ro.disconnect();
    document.removeEventListener('gesture-grab', onGrab); document.removeEventListener('gesture-move', onMove); document.removeEventListener('gesture-release', onRel);
    renderer.dispose();
    scene.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
  });

  const spinBtn = body.querySelector('#spin');
  spinBtn.setAttribute('aria-pressed', String(spin));
  spinBtn.addEventListener('click', () => { spin = !spin; spinBtn.setAttribute('aria-pressed', String(spin)); });
  body.querySelector('#peel').addEventListener('click', () => { outer.visible = !outer.visible; sound.select(); });

  // ---- explore, then challenge
  const seen = new Set();
  let mode = 'explore', queue = [], cur = null, miss = false, firstTry = 0;
  const partsBox = body.querySelector('#parts'), act = body.querySelector('#act'), modeEl = body.querySelector('#mode');
  const renderParts = () => {
    partsBox.innerHTML = PARTS.map(p => `<span class="mm-pchip ${seen.has(p.id) ? 'is-seen' : ''}">${seen.has(p.id) ? num[p.id] + '. ' + T(p.n) : '?'}</span>`).join('');
  };
  const explore = () => {
    modeEl.textContent = T(['Teroka', 'Explore']) + ` · ${seen.size} / ${PARTS.length}`;
    renderParts();
    act.innerHTML = btn(seen.size >= PARTS.length ? T(['Mula cabaran! →', 'Start the challenge! →']) : T([`Mula cabaran (teroka ${PARTS.length - seen.size} lagi dahulu, atau terus)`, `Start the challenge (explore ${PARTS.length - seen.size} more first, or go now)`]), 'mm-go', 'id="go"');
    act.querySelector('#go').addEventListener('click', startChallenge, { once: true });
  };
  function startChallenge() {
    mode = 'quiz'; queue = shuffle(PARTS.map(p => p.id)); act.innerHTML = '';
    outer.visible = true;
    next();
  }
  function next() {
    cur = queue.shift(); miss = false;
    if (!cur) { finish(100 * firstTry / PARTS.length, T([`Betul pada cubaan pertama: ${firstTry} / ${PARTS.length}`, `Right on the first try: ${firstTry} / ${PARTS.length}`])); return; }
    const p = PARTS.find(x => x.id === cur);
    modeEl.textContent = T(['Cabaran', 'Challenge']) + ` · ${PARTS.length - queue.length} / ${PARTS.length} · ${T(['Mata', 'Points'])} ${firstTry}`;
    say(body, `🎯 <b>${T(['Tembak bahagian ini:', 'Shoot this part:'])}</b> ${T(p.q)}`);
  }
  Object.values(marks).forEach(b => b.addEventListener('click', () => {
    const p = PARTS.find(x => x.id === b.dataset.id);
    if (mode === 'explore') {
      seen.add(p.id); sound.pop();
      Object.values(marks).forEach(m => m.classList.toggle('is-on', m === b));
      say(body, `<b>${num[p.id]}. ${T(p.n)}</b> — ${T(p.f)}`);
      explore();
      return;
    }
    if (p.id === cur) {
      if (!miss) firstTry++;
      sound.correct();
      b.classList.add('is-ok'); setTimeout(() => b.classList.remove('is-ok'), 700);
      say(body, `<b>${T(['✓ Betul! ', '✓ Correct! '])}${T(p.n)}</b> — ${T(p.f)}`);
      act.innerHTML = btn(queue.length ? T(['Seterusnya →', 'Next →']) : T(['Lihat markah', 'See score']), 'mm-go', 'id="qn"');
      act.querySelector('#qn').addEventListener('click', () => { act.innerHTML = ''; next(); }, { once: true });
      cur = null;
    } else if (cur) {
      miss = true; sound.wrong();
      b.classList.remove('mm-shake'); void b.offsetWidth; b.classList.add('mm-shake');
      say(body, `<b>${T(['✗ Itu ', '✗ That is the '])}${T(p.n)}.</b> ${T(['Cuba lagi: ', 'Try again: '])}${T(PARTS.find(x => x.id === cur).q)}`);
    }
  }));
  explore();
}
