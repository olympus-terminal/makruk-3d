// Makruk 3D: scene, drag-and-drop interaction, game flow, lessons and UI. Created 2026-12-07.
// Libraries: three r170 (MIT) bundled by esbuild; see build_site_20261207_160500.sh.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Position, START_FEN, sqName, sqFromName, isWhite, colorOf, other, PIECE_INFO } from './makruk_engine_20261207_160500.js';
import { chooseMove, LEVELS } from './makruk_ai_20261207_160500.js';
import { pieceGeometry, makeMaterials } from './makruk_pieces_20261207_160500.js';
import { LESSONS, HOW } from './makruk_lessons_20261207_160500.js';
import workerSource from '../build/makruk_worker_bundle.txt';

const $ = (id) => document.getElementById(id);
const BY = 0.06; // board surface height
const DRAG_Y = BY + 0.4; // height a piece is carried at
const PIECE_H = { P: 0.7, M: 0.95, S: 1.1, N: 1.0, R: 0.9, K: 1.35 };
const sqPos = (sq, y = BY) => new THREE.Vector3((sq & 7) - 3.5, y, 3.5 - (sq >> 3));
const sqFromXZ = (x, z) => {
  const f = Math.round(x + 3.5), r = Math.round(3.5 - z);
  return f < 0 || f > 7 || r < 0 || r > 7 ? -1 : r * 8 + f;
};

// ======================= game state =======================
const S = {
  mode: 'learn', pos: Position.fromFEN(START_FEN), free: false, humanColor: 'w', pendingColor: 'w', level: 3, showMoves: true,
  history: [], last: null, over: false, busy: false, thinking: false, selected: null, status: { over: false },
  lessonIdx: 0, chIdx: 0, chDone: false, hintShown: false, done: new Set(), flipped: false,
};
try { for (const id of JSON.parse(localStorage.getItem('makruk3d_done') || '[]')) S.done.add(id); } catch (e) { /* ignore */ }
let aiToken = 0;

// ======================= renderer / scene =======================
const stage = $('stage');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('nogl').style.display = 'block'; $('loading').classList.add('gone');
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
stage.insertBefore(renderer.domElement, stage.firstChild);
renderer.domElement.tabIndex = 0;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d1514');
scene.fog = new THREE.Fog('#0d1514', 26, 60);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.4;

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = 0.09;
controls.enablePan = false; controls.minDistance = 7; controls.maxDistance = 45;
controls.maxPolarAngle = THREE.MathUtils.degToRad(80); controls.minPolarAngle = 0;
controls.rotateSpeed = 0.7;

scene.add(new THREE.HemisphereLight('#cfe6df', '#2a2118', 0.4));
const key = new THREE.DirectionalLight('#fff1d6', 1.7);
key.position.set(-5, 13, 8);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 2, far: 34 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
scene.add(key);
const rim = new THREE.DirectionalLight('#8fd0ff', 0.7); rim.position.set(7, 6, -9); scene.add(rim);

const M = makeMaterials();

// ---- table, board, frame, labels, trays ----
const table = new THREE.Mesh(new THREE.CircleGeometry(40, 64), M.table);
table.rotation.x = -Math.PI / 2; table.position.y = -0.42; table.receiveShadow = true; scene.add(table);
const base = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.42, 9.4), M.frame);
base.position.y = -0.21 + 0.0; base.receiveShadow = true; base.castShadow = true; scene.add(base);
const squares = [];
for (let sq = 0; sq < 64; sq++) {
  const dark = ((sq >> 3) + (sq & 7)) % 2 === 0; // a1 is dark
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.985, BY, 0.985), dark ? M.darkSq : M.lightSq);
  const p = sqPos(sq, BY / 2); m.position.copy(p); m.receiveShadow = true; m.userData.sq = sq; scene.add(m); squares.push(m);
}
function labelMesh(txt, x, z, rot) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#d9c28a'; g.font = '600 84px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false }));
  m.rotation.set(-Math.PI / 2, 0, rot); m.position.set(x, 0.012, z); scene.add(m);
}
for (let i = 0; i < 8; i++) {
  const x = i - 3.5, ch = 'abcdefgh'[i], n = String(i + 1);
  labelMesh(ch, x, 4.35, 0); labelMesh(ch, x, -4.35, Math.PI);
  labelMesh(n, -4.35, 3.5 - i, Math.PI / 2); labelMesh(n, 4.35, 3.5 - i, -Math.PI / 2);
}
for (const sx of [-1, 1]) { // captured-piece trays
  const tray = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.2, 7.4), M.frame);
  tray.position.set(sx * 5.85, -0.1, 0); tray.receiveShadow = true; scene.add(tray);
}

// ---- piece factory ----
const pieceRoots = new Map(); // square -> root Group
function makePiece(ch) {
  const t = ch.toUpperCase(), c = colorOf(ch);
  const root = new THREE.Group();
  const mesh = new THREE.Mesh(pieceGeometry(t, c), M[c]);
  mesh.castShadow = true; mesh.receiveShadow = true;
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, PIECE_H[t], 10), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.y = PIECE_H[t] / 2; hit.userData.hitbox = true;
  root.add(mesh, hit);
  root.userData = { isPiece: true, ch, t, c, h: PIECE_H[t] };
  return root;
}

// ---- trays ----
const trayCount = { w: 0, b: 0 };
function trayPos(color, i) {
  const sx = color === 'b' ? -1 : 1; // captured Black pieces rest on the left, captured White on the right
  return new THREE.Vector3(sx * (5.5 + (i % 2) * 0.6), 0, -3.2 + Math.floor(i / 2) * 0.82);
}

// ======================= tweens =======================
const tweens = new Set();
const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
function tween(dur, fn, easing = ease) {
  return new Promise((res) => {
    const t0 = performance.now();
    const tw = { step(now) { const u = Math.min(1, (now - t0) / (dur * 1000)); fn(easing(u), u); if (u >= 1) { tweens.delete(tw); res(); } } };
    tweens.add(tw);
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function glide(obj, to, { lift = 0.3, dur = 0.4 } = {}) {
  const from = obj.position.clone();
  return tween(dur, (e, u) => {
    obj.position.lerpVectors(from, to, e);
    obj.position.y = from.y + (to.y - from.y) * e + Math.sin(Math.PI * u) * lift;
  });
}

// ======================= markers (highlights on the board) =======================
const mk = { sel: [], last: [], dots: [], check: [], goal: [], hover: [], hint: [], pulse: [] };
const planeGeo = new THREE.PlaneGeometry(0.98, 0.98);
const dotGeo = new THREE.CircleGeometry(0.17, 32);
const ringGeo = new THREE.RingGeometry(0.36, 0.47, 40);
const goalGeo = new THREE.RingGeometry(0.3, 0.42, 6);
const flat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false });
function addMarker(kind, geo, color, opacity, sq, extra = {}) {
  const m = new THREE.Mesh(geo, flat(color, opacity));
  m.rotation.x = -Math.PI / 2; m.position.copy(sqPos(sq, BY + 0.006)); m.renderOrder = 2;
  m.userData = { sq, baseOpacity: opacity, ...extra };
  scene.add(m); mk[kind].push(m); return m;
}
function clearKind(kind) { for (const m of mk[kind]) { scene.remove(m); m.material.dispose(); } mk[kind] = []; }
function clearTransient() { for (const k of ['sel', 'dots', 'hover']) clearKind(k); }

function showTargets(from, moves) {
  clearKind('sel'); clearKind('dots');
  addMarker('sel', planeGeo, '#e3b95f', 0.5, from);
  if (!S.showMoves) return;
  for (const m of moves) {
    if (m.cap) { addMarker('dots', planeGeo, '#ff5a5a', 0.22, m.to); addMarker('dots', ringGeo, '#ff6b6b', 0.95, m.to, { anim: 'pulse' }); }
    else addMarker('dots', dotGeo, '#53d6b4', 0.95, m.to, { anim: 'pulse' });
  }
}
function refreshStatic() {
  clearKind('last'); clearKind('check');
  if (S.last && S.mode === 'play') { addMarker('last', planeGeo, '#f2e27a', 0.22, S.last.from); addMarker('last', planeGeo, '#f2e27a', 0.32, S.last.to); }
  if (!S.free && S.status.check) {
    const k = S.pos.kingSq(S.pos.turn);
    if (k >= 0) addMarker('check', planeGeo, '#ff3b3b', 0.55, k, { anim: 'blink' });
  }
}

// ======================= piece placement =======================
function clearPieces() {
  for (const r of pieceRoots.values()) scene.remove(r);
  pieceRoots.clear();
  for (const r of trayRoots) scene.remove(r);
  trayRoots.length = 0; trayCount.w = 0; trayCount.b = 0;
}
const trayRoots = [];
function putOnTray(root, ch, animate) {
  const c = colorOf(ch), i = trayCount[c]++;
  const to = trayPos(c, i); root.userData.tray = true; trayRoots.push(root);
  if (!animate) { root.position.copy(to); root.scale.setScalar(0.62); return Promise.resolve(); }
  const s0 = root.scale.x, from = root.position.clone();
  return tween(0.7, (e, u) => {
    root.position.lerpVectors(from, to, e); root.position.y = from.y * (1 - e) + to.y * e + Math.sin(Math.PI * u) * 1.4;
    root.rotation.y += 0.12; root.scale.setScalar(s0 + (0.62 - s0) * e);
  });
}
function rebuild(pos, { pop = true } = {}) {
  clearPieces();
  let n = 0;
  for (let sq = 0; sq < 64; sq++) {
    const ch = pos.b[sq]; if (!ch) continue;
    const r = makePiece(ch); r.position.copy(sqPos(sq)); scene.add(r); pieceRoots.set(sq, r);
    if (pop) { r.scale.setScalar(0.001); const d = n++ * 0.012, T = 0.45 + d; tween(T, (e, u) => { const k = Math.min(1, Math.max(0, (u * T - d) / 0.45)); r.scale.setScalar(Math.max(0.001, easeOut(k))); }, (u) => u); }
  }
  for (const h of S.history) if (h.cap) { const r = makePiece(h.cap); scene.add(r); putOnTray(r, h.cap, false); }
}
const easeOut = (u) => 1 - Math.pow(1 - u, 3);

// ======================= camera =======================
let camTween = 0;
function viewVector(name, dist) {
  const polar = name === 'top' ? THREE.MathUtils.degToRad(0.5) : THREE.MathUtils.degToRad(50);
  const az = name === 'black' ? Math.PI : 0;
  return new THREE.Vector3(Math.sin(polar) * Math.sin(az), Math.cos(polar), Math.sin(polar) * Math.cos(az)).multiplyScalar(dist);
}
function fitDistance() {
  const a = camera.aspect; // keep the board and both trays in view on wide and narrow windows
  return Math.max(13.5, (a < 1.1 ? 5.5 : 6.9) / (0.344 * a)); // portrait: fit the board only, the trays may fall outside
}
function setView(name, instant = false) {
  const to = viewVector(name, fitDistance());
  const id = ++camTween;
  if (instant) { camera.position.copy(to); controls.target.set(0, 0, 0); controls.update(); return; }
  const from = camera.position.clone();
  const sph0 = new THREE.Spherical().setFromVector3(from), sph1 = new THREE.Spherical().setFromVector3(to);
  let dTheta = sph1.theta - sph0.theta; while (dTheta > Math.PI) dTheta -= 2 * Math.PI; while (dTheta < -Math.PI) dTheta += 2 * Math.PI;
  tween(0.9, (e) => {
    if (id !== camTween) return;
    const s = new THREE.Spherical(THREE.MathUtils.lerp(sph0.radius, sph1.radius, e), THREE.MathUtils.lerp(sph0.phi, sph1.phi, e), sph0.theta + dTheta * e);
    camera.position.setFromSpherical(s); camera.lookAt(0, 0, 0);
  });
}
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);

// ======================= sound =======================
let audio = null, muted = false;
function sfx(kind) {
  if (muted) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime;
    const tone = (f, d, v, type = 'sine', t0 = 0, f2) => {
      const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + t0);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + t0 + d);
      g.gain.setValueAtTime(v, t + t0); g.gain.exponentialRampToValueAtTime(0.0001, t + t0 + d);
      o.connect(g).connect(audio.destination); o.start(t + t0); o.stop(t + t0 + d + 0.02);
    };
    const click = (v, t0 = 0) => {
      const len = audio.sampleRate * 0.06, buf = audio.createBuffer(1, len, audio.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      const src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
      src.buffer = buf; f.type = 'bandpass'; f.frequency.value = 1500; g.gain.value = v;
      src.connect(f).connect(g).connect(audio.destination); src.start(t + t0);
      tone(150, 0.09, v * 0.7, 'sine', t0, 60);
    };
    if (kind === 'move') click(0.5);
    else if (kind === 'capture') { click(0.8); click(0.5, 0.07); }
    else if (kind === 'check') { click(0.5); tone(660, 0.18, 0.12, 'triangle', 0.1); tone(880, 0.25, 0.1, 'triangle', 0.2); }
    else if (kind === 'good') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 0.14, 'triangle', i * 0.09));
    else if (kind === 'bad') tone(170, 0.22, 0.18, 'sawtooth', 0, 110);
    else if (kind === 'promote') [392, 587, 784, 988, 1175].forEach((f, i) => tone(f, 0.35, 0.12, 'triangle', i * 0.07));
  } catch (e) { /* audio is optional */ }
}

// ======================= HUD helpers =======================
let toastTimer = 0;
function toast(msg, kind = 'info', ms = 4200) {
  const el = $('toast'); el.textContent = msg; el.className = 'hud show ' + kind;
  clearTimeout(toastTimer); if (ms) toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}
function showInfo(ch) {
  const el = $('info');
  if (!ch) { el.classList.remove('show'); return; }
  const t = ch.toUpperCase(), i = PIECE_INFO[t];
  el.innerHTML = `<div class="nm">${i.name}<span>${i.thai}</span></div><div class="eq">${colorOf(ch) === 'w' ? 'White' : 'Black'} · like the chess ${i.chess.toLowerCase()}</div><div>${HOW[t].rule}</div>`;
  el.classList.add('show');
}
function showThink(on) { $('think').classList.toggle('show', on); }

// ======================= interaction =======================
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -DRAG_Y);
function setNDC(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
}
function pickPiece(e) {
  setNDC(e);
  const hits = raycaster.intersectObjects([...pieceRoots.values()], true);
  const rootOf = (obj) => { let o = obj; while (o && !o.userData.isPiece) o = o.parent; return o; };
  // 1) the visible piece under the pointer wins; 2) otherwise the forgiving invisible grab-box, preferring a piece we may move
  for (const h of hits) if (!h.object.userData.hitbox) { const r = rootOf(h.object); if (r) return r; }
  let first = null;
  for (const h of hits) { const r = rootOf(h.object); if (!r) continue; first = first || r; if (canMove(squareOf(r))) return r; }
  return first;
}
function pickSquare(e) {
  setNDC(e);
  const h = raycaster.intersectObjects(squares, false)[0];
  return h ? h.object.userData.sq : -1;
}
const squareOf = (root) => { for (const [sq, r] of pieceRoots) if (r === root) return sq; return -1; };

function movesFor(sq) { return S.free ? S.pos.freeMoves(sq) : S.pos.legalMoves(sq); }
function canMove(sq) {
  const ch = S.pos.b[sq];
  if (!ch || S.busy || S.over || S.thinking) return false;
  const c = colorOf(ch);
  if (S.mode === 'learn') return c === currentChallenge().side;
  return c === S.pos.turn && (S.humanColor === 'both' || S.humanColor === c);
}

function explain(from, to) {
  const pos = S.pos, p = pos.b[from], t = p.toUpperCase(), name = PIECE_INFO[t].name, tgt = pos.b[to];
  if (tgt && colorOf(tgt) === colorOf(p)) return `That square is held by your own ${PIECE_INFO[tgt.toUpperCase()].name}.`;
  const pseudo = []; pos.genFrom(from, pseudo);
  if (!pseudo.some((m) => m.to === to)) {
    const df = (to & 7) - (from & 7), dr = (to >> 3) - (from >> 3), fwd = isWhite(p) ? 1 : -1;
    if (t === 'P' && df === 0 && dr === fwd && tgt) return 'A Bia cannot capture straight ahead: a piece in front simply blocks it. Bia capture diagonally.';
    if (t === 'P' && Math.abs(df) === 1 && dr === fwd) return 'A Bia only steps diagonally to capture, and there is nothing to capture there.';
    if (t === 'P' && df === 0 && dr === 2 * fwd) return 'A Bia moves just one square. Makruk has no double step.';
    if (t === 'R' && (df === 0 || dr === 0)) return 'The Rua cannot jump over pieces: something is in the way.';
    if (t === 'S' && df === 0 && dr === -fwd) return 'The Khon never steps backward (only diagonally, or one square forward).';
    return `The ${name} cannot go there. ${HOW[t].rule}`;
  }
  if (S.free) return 'Not possible.';
  if (pos.inCheck(pos.turn)) return 'Your Khun is in check. This move does not rescue it: move the Khun, capture the attacker, or block.';
  if (t === 'K') return 'The Khun may not step onto a square the enemy attacks.';
  return `That would leave your Khun under attack, because the ${name} is shielding it.`;
}

let drag = null; // {root, from, moves, pointerId, downX, downY, t0, moved}
let hoverRoot = null, hoverTimer = 0;

function onPointerDown(e) {
  if (e.button !== undefined && e.button !== 0) return;
  S.down = { x: e.clientX, y: e.clientY, t: performance.now(), onPiece: false };
  if (S.busy && !drag) return;
  const root = pickPiece(e);
  if (!root) return;
  const from = squareOf(root); if (from < 0) return;
  S.down.onPiece = true;
  if (S.selected != null && S.selected !== from && !S.busy) { // click-to-capture: a piece is selected and this piece sits on one of its targets
    const cm = movesFor(S.selected).find((x) => x.to === from);
    if (cm) { e.stopPropagation(); S.selected = null; clearTransient(); playMove(cm, {}); return; }
  }
  if (!canMove(from)) {
    S.down.blocked = true;
    const ch = S.pos.b[from];
    if (S.mode === 'play' && !S.over && !S.thinking && colorOf(ch) !== S.pos.turn) toast(`It is ${S.pos.turn === 'w' ? 'White' : 'Black'}'s turn.`, 'info', 1800);
    else if (S.mode === 'play' && !S.over && !S.thinking && S.humanColor !== 'both' && colorOf(ch) !== S.humanColor) toast('That is the computer\'s piece. Move one of yours.', 'info', 1800);
    showInfo(ch);
    return;
  }
  e.stopPropagation(); controls.enabled = false;
  renderer.domElement.setPointerCapture?.(e.pointerId);
  const moves = movesFor(from);
  drag = { root, from, moves, pointerId: e.pointerId, downX: e.clientX, downY: e.clientY, t0: performance.now(), moved: false, hoverSq: -2 };
  showTargets(from, moves); showInfo(S.pos.b[from]);
}

function onPointerMove(e) {
  if (!drag) { hoverCheck(e); return; }
  const dx = e.clientX - drag.downX, dy = e.clientY - drag.downY;
  if (!drag.moved && Math.hypot(dx, dy) > 6) { drag.moved = true; sfx('lift'); drag.root.userData.dragging = true; }
  if (!drag.moved) return;
  setNDC(e);
  const hit = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(dragPlane, hit)) {
    drag.root.position.set(THREE.MathUtils.clamp(hit.x, -6.6, 6.6), DRAG_Y + Math.sin(performance.now() / 160) * 0.02, THREE.MathUtils.clamp(hit.z, -4.8, 4.8));
    const sq = sqFromXZ(hit.x, hit.z);
    if (sq !== drag.hoverSq) {
      drag.hoverSq = sq; clearKind('hover');
      if (sq >= 0 && sq !== drag.from) {
        const ok = drag.moves.some((m) => m.to === sq);
        addMarker('hover', planeGeo, ok ? '#53d6b4' : '#ff6b6b', ok ? 0.45 : 0.28, sq);
      }
    }
  }
}

function onPointerUp(e) {
  const d = S.down; S.down = null;
  if (drag) {
    const dr = drag; drag = null; controls.enabled = true;
    renderer.domElement.releasePointerCapture?.(e.pointerId);
    dr.root.userData.dragging = false; clearKind('hover');
    if (!dr.moved) { // a click on a piece
      if (S.selected === dr.from) { S.selected = null; clearTransient(); } else { S.selected = dr.from; showTargets(dr.from, dr.moves); }
      return;
    }
    const to = dr.hoverSq;
    const m = dr.moves.find((x) => x.to === to);
    if (m) { S.selected = null; clearTransient(); playMove(m, { fromDrag: dr.root }); return; }
    // illegal drop: send the piece home and explain
    S.busy = true;
    if (to >= 0 && to !== dr.from) { toast(explain(dr.from, to), 'bad', 6000); sfx('bad'); }
    glide(dr.root, sqPos(dr.from), { lift: 0.15, dur: 0.28 }).then(() => { S.busy = false; });
    return;
  }
  if (!d || d.onPiece) return;
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5 && performance.now() - d.t < 500 && !S.busy) onClickSquare(pickSquare(e));
}

function onClickSquare(sq) {
  if (sq < 0) return;
  if (S.selected != null) {
    const m = movesFor(S.selected).find((x) => x.to === sq);
    if (m) { S.selected = null; clearTransient(); playMove(m, {}); return; }
    if (S.pos.b[sq] && canMove(sq)) { S.selected = sq; showTargets(sq, movesFor(sq)); return; }
    if (sq !== S.selected && !S.pos.b[sq] || (S.pos.b[sq] && !canMove(sq))) toast(explain(S.selected, sq), 'bad', 5000);
    S.selected = null; clearTransient();
  }
}

function hoverCheck(e) {
  if (e.pointerType === 'touch') return;
  const root = S.busy ? null : pickPiece(e);
  if (root === hoverRoot) return;
  hoverRoot = root;
  renderer.domElement.style.cursor = root && canMove(squareOf(root)) ? 'grab' : 'default';
  clearTimeout(hoverTimer);
  if (root) {
    const sq = squareOf(root);
    showInfo(S.pos.b[sq]);
    if (S.selected == null && canMove(sq) && S.showMoves) { clearKind('dots'); for (const m of movesFor(sq)) addMarker('dots', m.cap ? ringGeo : dotGeo, m.cap ? '#ff6b6b' : '#53d6b4', 0.55, m.to); }
  } else {
    if (S.selected == null) clearKind('dots');
    hoverTimer = setTimeout(() => { if (!drag && S.mode === 'play') showInfo(null); }, 1200);
  }
}
const dom = renderer.domElement;
stage.addEventListener('pointerdown', onPointerDown, true);
window.addEventListener('pointermove', onPointerMove);
window.addEventListener('pointerup', onPointerUp);
window.addEventListener('pointercancel', (e) => { if (drag) { drag.root.position.copy(sqPos(drag.from)); drag = null; controls.enabled = true; clearTransient(); } });
dom.addEventListener('pointerleave', () => { if (!drag) { if (S.selected == null) clearKind('dots'); hoverRoot = null; } });

// ======================= playing moves =======================
function currentChallenge() { return LESSONS[S.lessonIdx].challenges[S.chIdx] || { side: 'w', goal: { type: 'none' }, mode: 'free' }; }

async function playMove(m, { fromDrag = null, silent = false } = {}) {
  if (S.busy && !fromDrag) return;
  S.busy = true;
  const pos = S.pos;
  const legal = S.free ? null : pos.legalMoves();
  const san = S.free ? null : pos.notate(m, legal);
  const mover = pieceRoots.get(m.from);
  const victim = m.cap ? pieceRoots.get(m.to) : null;
  pos.make(m, S.free);
  const check = !S.free && pos.inCheck(pos.turn);
  pieceRoots.delete(m.from);
  if (victim) pieceRoots.delete(m.to);
  pieceRoots.set(m.to, mover);
  S.last = { from: m.from, to: m.to };
  if (S.mode === 'play') S.history.push({ m, san: san + (check ? '+' : ''), cap: m.cap });
  clearTransient();
  const dest = sqPos(m.to), dist = Math.hypot((m.to & 7) - (m.from & 7), (m.to >> 3) - (m.from >> 3));
  const isN = m.piece.toUpperCase() === 'N';
  const startedLifted = !!fromDrag;
  mover.userData.dragging = false;
  await glide(mover, dest, { lift: startedLifted ? 0.05 : isN ? 0.9 : 0.28, dur: silent ? 0.01 : (startedLifted ? 0.16 : 0.3 + 0.06 * dist) });
  mover.position.copy(dest);
  if (!silent) sfx(victim ? 'capture' : 'move');
  squash(mover);
  if (victim) { if (S.mode === 'play') putOnTray(victim, m.cap, true); else fadeAway(victim); }
  if (m.promo) await promoteVisual(m);
  await afterMove(m, check);
  S.busy = false;
  if (S.mode === 'play') maybeAI();
}

function squash(root) { tween(0.22, (e, u) => { const k = Math.sin(Math.PI * u) * 0.06; root.scale.set(1 + k, 1 - k * 1.2, 1 + k); }); }
function fadeAway(root) {
  tween(0.5, (e) => { root.scale.setScalar(Math.max(0.001, 1 - e)); root.position.y = BY + e * 0.8; root.rotation.y += 0.2; }).then(() => scene.remove(root));
}
function burst(sq, color = '#ffd36a') {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.3, 40), flat(color, 0.9));
  ring.rotation.x = -Math.PI / 2; ring.position.copy(sqPos(sq, BY + 0.01)); scene.add(ring);
  tween(0.8, (e) => { ring.scale.setScalar(1 + e * 4); ring.material.opacity = 0.9 * (1 - e); }).then(() => { scene.remove(ring); ring.material.dispose(); });
  const n = 18, parts = [];
  for (let i = 0; i < n; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), flat(color, 1));
    const a = (i / n) * Math.PI * 2, v = 0.8 + Math.random() * 1.2;
    p.position.copy(sqPos(sq, BY + 0.4)); p.userData = { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 1.5 + Math.random() * 1.5 };
    scene.add(p); parts.push(p);
  }
  tween(0.9, (e, u) => parts.forEach((p) => { p.position.x += p.userData.vx * 0.016; p.position.z += p.userData.vz * 0.016; p.position.y += (p.userData.vy - u * 5) * 0.016; p.material.opacity = 1 - u; }), (u) => u)
    .then(() => parts.forEach((p) => { scene.remove(p); p.material.dispose(); p.geometry.dispose(); }));
}
async function promoteVisual(m) {
  const w = isWhite(m.piece), old = pieceRoots.get(m.to);
  burst(m.to);
  sfx('promote');
  await tween(0.25, (e) => old.scale.setScalar(1 - e * 0.99));
  scene.remove(old);
  const r = makePiece(w ? 'M' : 'm'); r.position.copy(sqPos(m.to)); r.scale.setScalar(0.01); scene.add(r); pieceRoots.set(m.to, r);
  await tween(0.4, (e) => r.scale.setScalar(Math.max(0.01, e)), easeOut);
  toast('Promotion! The Bia becomes a Met.', 'good', 3500);
}

async function afterMove(m, check) {
  const pos = S.pos;
  if (S.mode === 'learn') { learnAfterMove(m); return; }
  S.status = pos.status();
  refreshStatic(); renderPanel();
  const st = S.status;
  if (st.over) { endGame(st); return; }
  if (check) { sfx('check'); toast(`${pos.turn === 'w' ? 'White' : 'Black'} is in check!`, 'bad', 2600); }
}

// ======================= game over =======================
function endGame(st) {
  S.over = true; sfx(st.winner ? 'good' : 'move');
  const who = (c) => (c === 'w' ? 'White' : 'Black');
  const txt = {
    checkmate: [`Checkmate! ${who(st.winner)} wins`, `The ${who(other(st.winner))} Khun is attacked and has no escape.`],
    stalemate: ['Stalemate: draw', `${who(S.pos.turn)} has no legal move but is not in check. In Makruk that is a draw.`],
    count: ['Draw by counting', 'The counting limit ran out before a checkmate was found.'],
    repetition: ['Draw by repetition', 'The same position occurred three times.'],
    bare: ['Draw', 'Only the two Khuns are left: nobody can mate.'],
  }[st.result];
  $('endTitle').textContent = txt[0]; $('endText').textContent = txt[1];
  $('end').classList.add('show'); showThink(false);
  if (st.result === 'checkmate') burst(S.pos.kingSq(S.pos.turn), '#ff6b6b');
  renderPanel();
}

// ======================= computer opponent =======================
let worker = null; const pending = new Map(); let reqId = 0;
try {
  worker = new Worker(URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' })));
  worker.onmessage = (e) => { const p = pending.get(e.data.id); if (p) { pending.delete(e.data.id); p(e.data.result); } };
  worker.onerror = () => { worker = null; };
} catch (e) { worker = null; }
function askAI(fen, level) {
  if (!worker) return new Promise((res) => setTimeout(() => res(chooseMove(fen, level)), 30));
  return new Promise((res) => { const id = ++reqId; pending.set(id, res); worker.postMessage({ id, fen, level }); });
}
async function maybeAI() {
  if (S.mode !== 'play' || S.over || S.humanColor === 'both' || S.pos.turn === S.humanColor || S.busy) return;
  const token = ++aiToken;
  S.thinking = true; showThink(true);
  const t0 = performance.now();
  const res = await askAI(S.pos.toFEN(), S.level);
  const wait = Math.max(0, 450 - (performance.now() - t0)); if (wait) await sleep(wait);
  if (token !== aiToken) return;
  S.thinking = false; showThink(false);
  if (!res || !res.move) return;
  const m = S.pos.legalMoves().find((x) => x.from === res.move.from && x.to === res.move.to);
  if (m) playMove(m, {});
}
async function giveHint() {
  if (S.over || S.busy || S.thinking || S.humanColor !== 'both' && S.pos.turn !== S.humanColor) return;
  toast('Looking for a good move…', 'info', 1500);
  const res = await askAI(S.pos.toFEN(), 4);
  if (!res || !res.move) return;
  clearKind('hint');
  const mv = S.pos.legalMoves().find((x) => x.from === res.move.from && x.to === res.move.to);
  addMarker('hint', planeGeo, '#74c7ff', 0.55, res.move.from, { anim: 'blink' }); addMarker('hint', planeGeo, '#74c7ff', 0.55, res.move.to, { anim: 'blink' });
  const name = PIECE_INFO[S.pos.b[res.move.from].toUpperCase()].name;
  toast(`Hint: ${name} ${sqName(res.move.from)} → ${sqName(res.move.to)}${mv && mv.cap ? ' (captures)' : ''}`, 'info', 5000);
  setTimeout(() => clearKind('hint'), 5000);
}

// ======================= play mode =======================
function newGame() {
  aiToken++; S.thinking = false; showThink(false); $('end').classList.remove('show');
  S.humanColor = S.pendingColor;
  S.mode = 'play'; S.free = false; S.pos = Position.fromFEN(START_FEN); S.history = []; S.last = null; S.over = false; S.busy = false; S.selected = null;
  S.status = S.pos.status(); clearTransient(); clearKind('goal'); clearKind('pulse'); clearKind('hint');
  rebuild(S.pos); refreshStatic(); renderPanel(); showInfo(null);
  setView(S.humanColor === 'b' ? 'black' : 'white');
  toast(S.humanColor === 'both' ? 'Two players: White moves first.' : `You play ${S.humanColor === 'w' ? 'White' : 'Black'}. Drag a piece to move.`, 'info', 3500);
  maybeAI();
}
function undo() {
  if (S.mode !== 'play' || S.busy || !S.history.length) return;
  aiToken++; S.thinking = false; showThink(false); $('end').classList.remove('show');
  const n = S.humanColor === 'both' ? 1 : (S.pos.turn === S.humanColor ? 2 : 1);
  for (let i = 0; i < n && S.history.length; i++) { S.pos.unmake(); S.history.pop(); }
  S.last = S.history.length ? { from: S.history[S.history.length - 1].m.from, to: S.history[S.history.length - 1].m.to } : null;
  S.over = false; S.selected = null; S.status = S.pos.status(); clearTransient(); clearKind('hint');
  rebuild(S.pos, { pop: false }); refreshStatic(); renderPanel();
}

// ======================= learn mode =======================
function startLesson(i) {
  S.mode = 'learn'; S.lessonIdx = i; S.chIdx = 0; aiToken++; S.thinking = false; showThink(false); $('end').classList.remove('show'); S.over = false;
  startChallenge();
}
function startChallenge() {
  const L = LESSONS[S.lessonIdx], ch = L.challenges[S.chIdx];
  S.chDone = false; S.hintShown = false; S.selected = null; S.busy = false; S.last = null; S.history = [];
  clearTransient(); ['goal', 'pulse', 'hint', 'last', 'check'].forEach(clearKind);
  if (!ch) { S.pos = Position.fromFEN(START_FEN); S.free = true; rebuild(S.pos); showInfo(null); renderPanel(); return; }
  S.free = ch.mode === 'free'; S.pos = Position.fromFEN(ch.fen); S.status = S.free ? { over: false } : S.pos.status();
  rebuild(S.pos); refreshStatic();
  const g = ch.goal;
  if (g.type === 'reach') addMarker('goal', goalGeo, '#74c7ff', 0.95, sqFromName(g.sq), { anim: 'spin' });
  if (g.type === 'capture') addMarker('goal', ringGeo, '#ff6b6b', 0.95, sqFromName(g.sq), { anim: 'spin' });
  showInfo(null); renderPanel();
  if (L.tour) setView('white'); else if (S.chIdx === 0) setView('white');
}
function learnAfterMove(m) {
  const ch = currentChallenge(), g = ch.goal;
  const st = S.free ? null : S.pos.status();
  clearKind('check');
  if (!S.free) S.pos.turn = ch.side; // the opponent never answers in a lesson
  let ok = false;
  if (g.type === 'reach') ok = m.to === sqFromName(g.sq);
  else if (g.type === 'capture') ok = !!m.cap && m.to === sqFromName(g.sq);
  else if (g.type === 'promote') ok = !!m.promo;
  else if (g.type === 'legal') ok = true;
  else if (g.type === 'mate') ok = st.result === 'checkmate';
  if (g.type === 'mate' && !ok) {
    toast(st.check ? 'Check, but the Khun can still escape or capture. Look again.' : 'That is not even check. Try again.', 'bad', 2600); sfx('bad');
    setTimeout(startChallenge, 1700); return;
  }
  if (g.type === 'reach' && ok) clearKind('goal');
  if (ok) {
    S.chDone = true; sfx('good');
    const L = LESSONS[S.lessonIdx];
    if (S.chIdx >= L.challenges.length - 1) { S.done.add(L.id); try { localStorage.setItem('makruk3d_done', JSON.stringify([...S.done])); } catch (e) { /* ignore */ } }
    if (g.type === 'mate') burst(S.pos.kingSq(other(ch.side)), '#ff6b6b'); else burst(m.to, '#53d6b4');
    toast('Well done!', 'good', 2500);
  }
  renderPanel();
}
function nextStep() {
  const L = LESSONS[S.lessonIdx];
  if (S.chIdx < L.challenges.length - 1) { S.chIdx++; startChallenge(); }
  else if (S.lessonIdx < LESSONS.length - 1) startLesson(S.lessonIdx + 1);
  else { setMode('play'); }
}

// ======================= panel rendering =======================
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
function renderPanel() {
  const el = $('panel');
  $('tabLearn').classList.toggle('on', S.mode === 'learn'); $('tabPlay').classList.toggle('on', S.mode === 'play');
  el.innerHTML = S.mode === 'learn' ? learnHTML() : playHTML();
}
function learnHTML() {
  const L = LESSONS[S.lessonIdx], ch = L.challenges[S.chIdx], n = L.challenges.length;
  let h = `<div class="chips">${LESSONS.map((x, i) => `<button class="chip ${i === S.lessonIdx ? 'on' : ''} ${S.done.has(x.id) ? 'done' : ''}" data-act="lesson" data-i="${i}" title="${esc(x.title)}">${S.done.has(x.id) && i !== S.lessonIdx ? '✓' : i + 1}</button>`).join('')}</div>`;
  h += `<h3>Lesson ${S.lessonIdx + 1} of ${LESSONS.length}</h3><h2>${esc(L.title)}</h2>${L.text}`;
  if (L.tour) {
    h += `<h3>The six kinds of pieces</h3><div class="pieces">${['K', 'M', 'S', 'N', 'R', 'P'].map((t) => `<button class="pbtn" data-act="tour" data-t="${t}"><b>${PIECE_INFO[t].name}</b><small>${PIECE_INFO[t].thai} · ${PIECE_INFO[t].chess}</small></button>`).join('')}</div>`;
  }
  if (ch && !L.tour) {
    h += `<div class="dots">${L.challenges.map((_, i) => `<i class="${i < S.chIdx || (i === S.chIdx && S.chDone) ? 'done' : i === S.chIdx ? 'on' : ''}"></i>`).join('')}</div>`;
    h += `<div class="card ${S.chDone ? 'ok' : 'goal'}"><div class="muted big">CHALLENGE ${S.chIdx + 1} OF ${n}</div><p style="margin:4px 0 0"><b>${esc(ch.prompt)}</b></p>${S.hintShown && ch.hint ? `<p class="muted" style="margin:8px 0 0">Hint: ${esc(ch.hint)}</p>` : ''}${S.chDone ? '<p style="margin:8px 0 0;color:var(--teal)"><b>✓ Done!</b></p>' : ''}</div>`;
    h += `<div class="row"><button class="btn" data-act="reset">Reset</button>${ch.hint ? '<button class="btn" data-act="hint">Hint</button>' : ''}<button class="btn ${S.chDone ? 'primary' : ''}" data-act="next">${S.chDone ? (S.chIdx < n - 1 ? 'Next challenge →' : (S.lessonIdx < LESSONS.length - 1 ? 'Next lesson →' : 'Play a game →')) : 'Skip'}</button></div>`;
  } else {
    h += `<div class="row" style="margin-top:14px"><button class="btn primary" data-act="next">${S.lessonIdx < LESSONS.length - 1 ? 'Next lesson →' : 'Play a game →'}</button></div>`;
  }
  h += `<h3>Controls</h3><p class="muted">Drag a piece to a glowing square. You can also click a piece, then click a square. Drag empty space to orbit, scroll to zoom.</p>`;
  return h;
}
function playHTML() {
  const seg = (name, opts, cur) => `<div class="seg">${opts.map(([v, t]) => `<button class="${String(cur) === String(v) ? 'on' : ''}" data-act="${name}" data-v="${v}">${t}</button>`).join('')}</div>`;
  let h = '<h2>Play Makruk</h2>';
  const turn = S.pos.turn === 'w' ? 'White' : 'Black';
  const st = S.status;
  let line = S.over ? 'Game over' : S.thinking ? 'The computer is thinking…' : `${turn} to move${st.check ? ' · <b style="color:var(--red)">check!</b>' : ''}`;
  h += `<div class="card"><b>${line}</b>`;
  const c = S.pos.count;
  if (c && c.mode !== 'bare') {
    const mv = Math.ceil(c.n / 2), lim = c.limit / 2;
    h += `<div class="muted" style="margin-top:4px;font-size:13px">Counting (${c.mode === 'board' ? "board's honor" : "piece's honor"}): move ${mv} of ${lim}</div>`;
  }
  h += '</div>';
  h += `<div class="row"><button class="btn primary" data-act="new">New game</button><button class="btn" data-act="undo" ${S.history.length && !S.busy ? '' : 'disabled'}>Undo</button><button class="btn" data-act="gethint" ${S.over ? 'disabled' : ''}>Hint</button></div>`;
  h += `<h3>You play</h3>${seg('color', [['w', 'White'], ['b', 'Black'], ['both', 'Two players']], S.pendingColor)}`;
  h += `<h3>Computer level</h3>${seg('level', Object.entries(LEVELS).map(([k, v]) => [k, v.name]), S.level)}`;
  h += `<h3>Help</h3><label class="chk"><input type="checkbox" data-act="showmoves" ${S.showMoves ? 'checked' : ''}> Show legal moves while dragging</label>`;
  h += `<p class="muted" style="font-size:13px">Your color applies to the next new game. The computer level applies right away.</p>`;
  h += '<h3>Moves</h3>';
  if (!S.history.length) h += '<p class="muted">No moves yet.</p>';
  else {
    let rows = '';
    for (let i = 0; i < S.history.length; i += 2) rows += `<span class="n">${i / 2 + 1}.</span><span class="${i === S.history.length - 1 ? 'cur' : ''}">${S.history[i].san}</span><span class="${i + 1 === S.history.length - 1 ? 'cur' : ''}">${S.history[i + 1] ? S.history[i + 1].san : ''}</span>`;
    h += `<div class="moves">${rows}</div>`;
  }
  return h;
}
function pulseType(t) {
  clearKind('pulse');
  for (const [sq, r] of pieceRoots) if (r.userData.t === t) addMarker('pulse', ringGeo, colorOf(r.userData.ch) === 'w' ? '#ffe9a8' : '#74c7ff', 0.95, sq, { anim: 'pulse' });
  setTimeout(() => clearKind('pulse'), 3500);
}

$('panel').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act, v = b.dataset.v;
  if (a === 'lesson') startLesson(+b.dataset.i);
  else if (a === 'tour') { pulseType(b.dataset.t); showInfo(b.dataset.t); }
  else if (a === 'reset') startChallenge();
  else if (a === 'hint') { S.hintShown = true; renderPanel(); }
  else if (a === 'next') nextStep();
  else if (a === 'new') newGame();
  else if (a === 'undo') undo();
  else if (a === 'gethint') giveHint();
  else if (a === 'color') { S.pendingColor = v; renderPanel(); }
  else if (a === 'level') { S.level = +v; renderPanel(); }
  else if (a === 'showmoves') { S.showMoves = b.checked; }
});
$('tabLearn').onclick = () => setMode('learn');
$('tabPlay').onclick = () => setMode('play');
function setMode(m) {
  if (m === 'learn') startLesson(S.lessonIdx);
  else newGame();
}
document.querySelectorAll('#views [data-view]').forEach((b) => (b.onclick = () => setView(b.dataset.view)));
$('btnSound').onclick = () => { muted = !muted; $('btnSound').textContent = muted ? 'Muted' : 'Sound'; };
$('endNew').onclick = () => newGame();
$('endClose').onclick = () => $('end').classList.remove('show');
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { S.selected = null; clearTransient(); } });

// ======================= main loop =======================
const clock = new THREE.Clock();
function frame() {
  const now = performance.now(), t = clock.getElapsedTime();
  for (const tw of [...tweens]) tw.step(now);
  for (const kind of ['dots', 'goal', 'pulse', 'check', 'hint']) for (const m of mk[kind]) {
    const a = m.userData.anim;
    if (a === 'pulse') { const s = 1 + 0.14 * Math.sin(t * 5); m.scale.set(s, s, s); }
    else if (a === 'spin') { m.rotation.z = t * 1.2; const s = 1 + 0.12 * Math.sin(t * 4); m.scale.set(s, s, s); m.material.opacity = 0.7 + 0.3 * Math.sin(t * 4); }
    else if (a === 'blink') m.material.opacity = m.userData.baseOpacity * (0.55 + 0.45 * Math.sin(t * 6));
  }
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ======================= boot =======================
resize();
setView('white', true);
startLesson(0);
requestAnimationFrame(frame);
setTimeout(() => $('loading').classList.add('gone'), 250);

// Small debug/test hook (used by tests/browser_test_*.mjs): screen position of a square, state snapshot.
window.__makruk = {
  S, pieceRoots,
  screenOf(name, lift = 0.35) {
    const v = sqPos(sqFromName(name), BY + lift).project(camera), r = renderer.domElement.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  },
  fen: () => S.pos.toFEN(),
};
