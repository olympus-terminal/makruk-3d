// Procedural 3D Makruk pieces and board materials (Three.js). Created 2026-12-07.
// Nothing is loaded from disk or the network: pieces are lathe profiles, a few primitives and an extruded horse head.
// Unit: one board square = 1. Every piece stands on y = 0 and is centered on x = z = 0. "Forward" for White is -z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// ---------- helpers ----------
const V2 = (r, y) => new THREE.Vector2(r, y);
function arc(cr, cy, rr, ry, a0, a1, n = 10) {
  // elliptical arc in (r, y) space; angles in degrees, 0 = outward, 90 = straight up
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    pts.push(V2(Math.max(0, cr + rr * Math.cos(a)), cy + ry * Math.sin(a)));
  }
  return pts;
}
function smooth(points, n = 24) {
  return new THREE.SplineCurve(points.map(([r, y]) => V2(r, y))).getPoints(n).map((p) => V2(Math.max(0, p.x), p.y));
}
function lathe(pts, seg = 40) {
  const g = new THREE.LatheGeometry(pts, seg);
  return g.toNonIndexed();
}
function foot(R) {
  // A rounded plinth shared by every piece.
  return [V2(0, 0), V2(R, 0), V2(R + 0.012, 0.025), V2(R, 0.055), V2(R * 0.93, 0.085), V2(R * 0.8, 0.105), V2(R * 0.66, 0.125)];
}
function place(g, x = 0, y = 0, z = 0, ry = 0) {
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}
function merge(list) {
  const out = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false);
  out.computeVertexNormals();
  return out;
}
const cyl = (rt, rb, h, seg = 32) => new THREE.CylinderGeometry(rt, rb, h, seg).toNonIndexed();

// ---------- piece geometries ----------
function biaGeometry() {
  const prof = [
    ...foot(0.3),
    ...smooth([[0.2, 0.14], [0.14, 0.22], [0.115, 0.31], [0.14, 0.37]], 14),
    V2(0.215, 0.385), V2(0.225, 0.415), V2(0.19, 0.44), V2(0.12, 0.45),
  ];
  const body = lathe(prof);
  const head = new THREE.SphereGeometry(0.165, 32, 20).toNonIndexed();
  place(head, 0, 0.55, 0);
  return merge([body, head]);
}

function metGeometry() {
  const prof = [
    ...foot(0.33),
    ...smooth([[0.23, 0.16], [0.15, 0.3], [0.115, 0.46], [0.16, 0.58]], 18),
    V2(0.27, 0.6), V2(0.285, 0.635), V2(0.26, 0.665), V2(0.2, 0.68),
    ...arc(0, 0.68, 0.2, 0.2, 0, 85, 12),
  ];
  const body = lathe(prof);
  const fin = new THREE.SphereGeometry(0.055, 20, 14).toNonIndexed(); place(fin, 0, 0.9, 0);
  const stem = cyl(0.025, 0.04, 0.08, 12); place(stem, 0, 0.84, 0);
  return merge([body, stem, fin]);
}

function khonGeometry() {
  const prof = [
    ...foot(0.34),
    ...smooth([[0.24, 0.16], [0.16, 0.3], [0.125, 0.5], [0.14, 0.62]], 18),
    V2(0.25, 0.64), V2(0.26, 0.67), V2(0.2, 0.7),
  ];
  const body = lathe(prof);
  // Four-sided pyramid hat: the Khon's recognizable silhouette (also a hint that it may step straight ahead).
  const hat = cyl(0.07, 0.25, 0.3, 4); place(hat, 0, 0.84, 0, Math.PI / 4);
  const ball = new THREE.SphereGeometry(0.06, 20, 14).toNonIndexed(); place(ball, 0, 1.02, 0);
  return merge([body, hat, ball]);
}

function khunGeometry() {
  const prof = [
    ...foot(0.37),
    ...smooth([[0.27, 0.17], [0.21, 0.32], [0.14, 0.52], [0.13, 0.68]], 20),
    V2(0.2, 0.7), V2(0.3, 0.72), V2(0.305, 0.76), V2(0.27, 0.79), V2(0.19, 0.8),
  ];
  const body = lathe(prof);
  const crown = cyl(0.17, 0.2, 0.22, 8); place(crown, 0, 0.91, 0);
  const parts = [body, crown];
  for (let i = 0; i < 8; i++) { // little crown points
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const sp = new THREE.ConeGeometry(0.045, 0.12, 8).toNonIndexed();
    place(sp, Math.cos(a) * 0.165, 1.08, Math.sin(a) * 0.165);
    parts.push(sp);
  }
  const spire = new THREE.ConeGeometry(0.075, 0.28, 16).toNonIndexed(); place(spire, 0, 1.12, 0);
  const ball = new THREE.SphereGeometry(0.05, 16, 12).toNonIndexed(); place(ball, 0, 1.3, 0);
  parts.push(spire, ball);
  return merge(parts);
}

function ruaGeometry() {
  const prof = [
    ...foot(0.35),
    ...smooth([[0.28, 0.16], [0.245, 0.3], [0.24, 0.5]], 12),
    V2(0.3, 0.55), V2(0.34, 0.6), V2(0.34, 0.68), V2(0.3, 0.7), V2(0.26, 0.7), V2(0.26, 0.62), V2(0, 0.62),
  ];
  const body = lathe(prof, 36);
  const parts = [body];
  for (let i = 0; i < 6; i++) { // battlements
    const a = (i / 6) * Math.PI * 2;
    const m = new THREE.BoxGeometry(0.17, 0.14, 0.12).toNonIndexed();
    m.rotateY(-a + Math.PI / 2);
    place(m, Math.cos(a) * 0.3, 0.77, Math.sin(a) * 0.3);
    parts.push(m);
  }
  const ring = new THREE.TorusGeometry(0.255, 0.018, 8, 36).toNonIndexed(); ring.rotateX(Math.PI / 2); place(ring, 0, 0.38, 0);
  parts.push(ring);
  return merge(parts);
}

// Horse head silhouette (x = the way it faces, y = up). White knights face +x, Black knights -x, so the profile shows from either end.
// (x = forward, y = up), smoothed, extruded, then set on a plinth with a short column.
function maGeometry(facing /* +1: toward -z (White), -1: toward +z (Black) */) {
  const outline = [
    [-0.24, 0.2], [-0.27, 0.42], [-0.25, 0.6], [-0.2, 0.78], [-0.13, 0.9], [-0.11, 1.03], [-0.03, 0.93],
    [0.06, 0.9], [0.17, 0.82], [0.3, 0.7], [0.4, 0.6], [0.43, 0.52], [0.38, 0.45], [0.27, 0.47],
    [0.15, 0.5], [0.09, 0.43], [0.15, 0.32], [0.24, 0.2],
  ];
  const curve = new THREE.SplineCurve(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  curve.closed = true;
  const shape = new THREE.Shape(curve.getPoints(120));
  const head = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.045, bevelSegments: 4, curveSegments: 1 });
  head.translate(0, 0, -0.12);
  head.scale(0.9, 0.9, 1.0);
  head.rotateY(facing > 0 ? 0 : Math.PI);
  const base = lathe([...foot(0.34), V2(0.27, 0.17), V2(0.23, 0.21), V2(0.0, 0.22)]);
  // mane ridge: a few small spheres along the back of the neck
  const manes = [];
  for (const [x, y, s] of [[-0.25, 0.5, 0.06], [-0.23, 0.64, 0.065], [-0.18, 0.78, 0.065], [-0.12, 0.9, 0.06]]) {
    const m = new THREE.SphereGeometry(s * 0.9, 12, 10).toNonIndexed();
    m.scale(1, 1, 1.5);
    place(m, x * 0.9, y * 0.9, 0);
    manes.push(m);
  }
  const mane = merge(manes);
  mane.rotateY(facing > 0 ? 0 : Math.PI);
  return { body: merge([head, base, mane]), facing };
}

const cache = new Map();
export function pieceGeometry(type, color) {
  const key = type === 'N' ? 'N' + color : type;
  if (!cache.has(key)) {
    const fn = { P: biaGeometry, M: metGeometry, S: khonGeometry, K: khunGeometry, R: ruaGeometry }[type];
    cache.set(key, type === 'N' ? maGeometry(color === 'w' ? 1 : -1).body : fn());
  }
  return cache.get(key);
}

// ---------- materials ----------
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// Soft marble-like veins on a canvas, used for the squares and the pieces' roughness variation.
function marbleTexture({ base, vein, seed, size = 256, veins = 7, grain = 0.05 }) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); const rand = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  const img = g.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rand() - 0.5) * 255 * grain;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  g.lineCap = 'round';
  for (let i = 0; i < veins; i++) {
    g.strokeStyle = vein; g.globalAlpha = 0.05 + rand() * 0.1; g.lineWidth = 0.6 + rand() * 2.2;
    g.beginPath();
    let x = rand() * size, y = rand() * size; g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (rand() - 0.5) * size * 0.5; y += (rand() - 0.5) * size * 0.5; g.quadraticCurveTo(x + (rand() - 0.5) * 60, y + (rand() - 0.5) * 60, x, y); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function makeMaterials() {
  const lightSq = new THREE.MeshStandardMaterial({ map: marbleTexture({ base: '#b89f74', vein: '#6b5a3a', seed: 11 }), roughness: 0.55, metalness: 0.02 });
  const darkSq = new THREE.MeshStandardMaterial({ map: marbleTexture({ base: '#3d4f46', vein: '#a9c4b5', seed: 29, veins: 9 }), roughness: 0.5, metalness: 0.04 });
  const frame = new THREE.MeshStandardMaterial({ map: marbleTexture({ base: '#2b2f2d', vein: '#8da096', seed: 5, veins: 12 }), roughness: 0.4, metalness: 0.1 });
  const table = new THREE.MeshStandardMaterial({ color: '#1a2321', roughness: 0.9, metalness: 0 });
  const white = new THREE.MeshPhysicalMaterial({ map: marbleTexture({ base: '#e4d9bf', vein: '#a89877', seed: 71, veins: 6, grain: 0.02 }), roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.25, metalness: 0 });
  const black = new THREE.MeshPhysicalMaterial({ map: marbleTexture({ base: '#23272c', vein: '#7f9a96', seed: 93, veins: 8, grain: 0.02 }), roughness: 0.26, clearcoat: 0.7, clearcoatRoughness: 0.2, metalness: 0.05 });
  return { lightSq, darkSq, frame, table, w: white, b: black };
}
