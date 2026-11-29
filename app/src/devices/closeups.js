// Sightline: procedural close-up models of cath lab devices, shown in the device card.
// Generic devices, no branding. Each build() returns a fresh THREE.Group centred at the
// origin with its longest dimension about 2 units. Proportions are compressed on purpose
// (long shafts shortened, small tips enlarged); each entry's `size` says so.
import * as THREE from 'three';

// ---------- shared materials (module scope, reused by every build) ----------
const std = (color, metalness, roughness, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });

const M = {
  plastic: std('#eef0f2', 0.0, 0.45),
  plasticWarm: std('#e4e1da', 0.0, 0.5),
  clear: std('#dfeaf0', 0.0, 0.15, { transparent: true, opacity: 0.45, depthWrite: false }),
  steel: std('#b9c0c7', 0.9, 0.3),
  steelDark: std('#7d868f', 0.85, 0.35),
  platinum: std('#e2e2df', 1.0, 0.2),
  wire: std('#a9b1b8', 0.8, 0.35),
  charcoal: std('#3b4148', 0.1, 0.6),
  blue: std('#0072B2', 0.0, 0.4),
  sky: std('#56B4E9', 0.0, 0.4),
  orange: std('#E69F00', 0.0, 0.4),
  purple: std('#CC79A7', 0.0, 0.4),
  yellow: std('#F0E442', 0.0, 0.45),
  balloon: std('#E69F00', 0.0, 0.2, { transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }),
  lens: std('#56B4E9', 0.3, 0.05, { emissive: '#1d4f6e', emissiveIntensity: 0.6 }),
  collagen: std('#f1e4c4', 0.0, 0.95),
  anchor: std('#c9ced3', 0.0, 0.6),
  face: std('#fbfbf8', 0.0, 0.6),
  glass: std('#e8f3fa', 0.0, 0.05, { transparent: true, opacity: 0.25, depthWrite: false }),
};

// ---------- geometry helpers ----------
const UP = new THREE.Vector3(0, 1, 0);
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const _m = new THREE.Object3D();

// Cylinder geometry from point a (radius ra) to point b (radius rb), already transformed.
function segGeo(a, b, ra, rb, radial = 12, open = false) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  const g = new THREE.CylinderGeometry(rb, ra, len, radial, 1, open);
  _m.position.copy(a).addScaledVector(d, 0.5);
  _m.quaternion.setFromUnitVectors(UP, d.normalize());
  _m.scale.set(1, 1, 1);
  _m.updateMatrix();
  return g.applyMatrix4(_m.matrix);
}
const seg = (a, b, ra, rb, m, radial = 12) => new THREE.Mesh(segGeo(a, b, ra, rb, radial), m);

// Smooth tube along points.
function tube(pts, r, m, tubular = 64, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, tubular, r, radial, false), m);
  mesh.userData.curve = curve;
  return mesh;
}

// Lathe along +Y. profile: [[radius, y], ...]
function lathe(profile, m, segs = 24) {
  return new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs), m);
}

// Sphere cap for blunt tube ends.
const ball = (p, r, m, w = 10, h = 6) => {
  const s = new THREE.Mesh(new THREE.SphereGeometry(r, w, h), m);
  s.position.copy(p);
  return s;
};

// Put a local assembly (built along +Y from the origin) at point p, pointing along dir.
function attach(obj, p, dir) {
  obj.position.copy(p);
  obj.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  return obj;
}

// Concatenate already-transformed geometries into one (fewer draw calls).
function merge(geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0;
  parts.forEach((g) => { n += g.attributes.position.count; });
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}

const group = (...objs) => { const g = new THREE.Group(); objs.forEach((o) => g.add(o)); return g; };

// Centre on the origin and scale so the longest side is `target` units.
function fit(inner, target = 2) {
  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const s = target / Math.max(size.x, size.y, size.z);
  inner.scale.multiplyScalar(s);
  inner.position.sub(centre).multiplyScalar(s);
  const outer = new THREE.Group();
  outer.add(inner);
  return outer;
}

// Luer hub: built along +Y from the shaft end (y=0) backwards.
function luerHub(m, len = 0.9, r = 0.16) {
  return group(
    lathe([[0.0, 0], [r * 0.45, 0], [r * 0.55, len * 0.3], [r * 0.8, len * 0.55], [r, len * 0.62],
      [r, len * 0.9], [r * 1.25, len * 0.9], [r * 1.25, len], [r * 0.5, len], [0, len]], m, 20),
  );
}

// Strain relief cone where shaft meets hub.
const strainRelief = (r0, r1, len, m) => lathe([[0, -len], [r0, -len], [r1, 0], [0, 0]], m, 16);

// ---------- device builders ----------

function buildSheath() {
  const g = new THREE.Group();
  // Laid out along +X: hub at x=0, sheath to x=7, dilator tip beyond.
  const X = (x, y = 0, z = 0) => V(x, y, z);
  g.add(seg(X(0), X(7), 0.12, 0.12, M.plastic, 16));                 // sheath tube
  g.add(seg(X(7), X(7.25), 0.12, 0.095, M.plastic, 16));             // sheath tip taper
  g.add(seg(X(7.25), X(8.6), 0.09, 0.09, M.sky, 12));                // dilator body exposed
  g.add(seg(X(8.6), X(9.4), 0.09, 0.02, M.sky, 12));                 // dilator tapered tip
  // hub body and valve cap (along -X)
  const hub = lathe([[0, 0], [0.13, 0], [0.2, 0.25], [0.32, 0.55], [0.32, 1.0], [0, 1.0]], M.plasticWarm, 24);
  g.add(attach(hub, X(0), V(-1, 0, 0)));
  const cap = lathe([[0, 0], [0.36, 0], [0.36, 0.28], [0.2, 0.32], [0, 0.32]], M.blue, 24);
  g.add(attach(cap, X(-1.0), V(-1, 0, 0)));
  // dilator hub behind the valve
  const dHub = luerHub(M.sky, 0.8, 0.15);
  g.add(attach(dHub, X(-1.32), V(-1, 0, 0)));
  // side arm tubing with 3-way stopcock
  const armPts = [X(-0.55, 0.3), X(-0.7, 0.8), X(-1.2, 1.4), X(-2.2, 1.7), X(-3.0, 1.55)];
  g.add(tube(armPts, 0.055, M.clear, 48, 8));
  const sc = new THREE.Group();
  sc.add(seg(V(-0.35, 0, 0), V(0.35, 0, 0), 0.13, 0.13, M.plastic, 16)); // body (along local X)
  sc.add(seg(V(0, 0, 0), V(0, -0.38, 0), 0.08, 0.08, M.plastic, 12));    // third port
  sc.add(seg(V(-0.35, 0, 0), V(-0.55, 0, 0), 0.09, 0.07, M.plastic, 12));
  sc.add(seg(V(0.35, 0, 0), V(0.55, 0, 0), 0.09, 0.11, M.plastic, 12));
  sc.add(seg(V(0, 0, 0), V(0, 0.22, 0), 0.1, 0.1, M.orange, 12));        // valve knob
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.12), M.orange);
  lever.position.set(0.0, 0.24, 0);
  sc.add(lever);
  const lever2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.35), M.orange);
  lever2.position.set(0, 0.24, 0.12);
  sc.add(lever2);
  sc.position.set(-3.55, 1.55, 0);
  g.add(sc);
  g.rotation.set(0.35, 0.25, 0.3);
  return fit(group(g));
}

function buildMicropuncture() {
  const g = new THREE.Group();
  const X = (x, y = 0, z = 0) => V(x, y, z);
  g.add(seg(X(0), X(5.2), 0.045, 0.045, M.steel, 12));          // needle cannula
  g.add(seg(X(5.2), X(5.5), 0.045, 0.006, M.steel, 12));        // bevel point (simplified to a taper)
  g.add(strainRelief(0.06, 0.14, 0.5, M.steel).rotateZ(Math.PI / 2)); // collar onto the hub
  // hub: clear plastic with a neutral grip
  const hub = lathe([[0, 0], [0.14, 0], [0.2, 0.3], [0.28, 0.5], [0.28, 1.3], [0.34, 1.3], [0.34, 1.45], [0, 1.45]], M.clear, 24);
  g.add(attach(hub, X(0), V(-1, 0, 0)));
  const grip = lathe([[0.285, 0], [0.3, 0], [0.3, 0.6], [0.285, 0.6]], M.plasticWarm, 24);
  g.add(attach(grip, X(-0.6), V(-1, 0, 0)));
  // thin wire: through the hub, out of the needle tip and curving away
  g.add(seg(X(-2.0), X(0), 0.016, 0.016, M.wire, 6));
  g.add(tube([X(5.45), X(6.2, 0.05), X(7.0, 0.35, 0.1), X(7.6, 0.9, 0.2), X(7.7, 1.5, 0.2)], 0.016, M.wire, 48, 6));
  g.add(tube([X(-2.0), X(-2.6, -0.1), X(-3.1, -0.5), X(-3.2, -1.0)], 0.016, M.wire, 24, 6));
  g.rotation.set(0.3, 0.2, 0.25);
  return fit(group(g));
}

function buildWire() {
  const g = new THREE.Group();
  // Hoop dispenser: a few turns of clear tubing, wire visible inside.
  const turns = 2.25, R = 1.0, pitch = 0.09;
  const hoopPts = [];
  const N = 90;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * turns * Math.PI * 2;
    hoopPts.push(V(Math.cos(t) * R, Math.sin(t) * R, (t / (Math.PI * 2)) * pitch));
  }
  const hoop = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hoopPts), 160, 0.045, 8, false), M.clear);
  g.add(hoop);
  const inner = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hoopPts), 160, 0.014, 5, false), M.wire);
  g.add(inner);
  // clips holding the turns together
  for (const a of [0.6, 2.2, 3.8, 5.4]) {
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.32), M.blue);
    clip.position.set(Math.cos(a) * R, Math.sin(a) * R, 0.1);
    clip.rotation.z = a;
    g.add(clip);
  }
  // exit fitting at the end of the hoop
  const end = hoopPts[hoopPts.length - 1];
  const endDir = new THREE.Vector3().subVectors(end, hoopPts[hoopPts.length - 2]).normalize();
  g.add(attach(lathe([[0, 0], [0.07, 0], [0.09, 0.15], [0.05, 0.3], [0, 0.3]], M.sky, 16), end, endDir));
  // wire coming out: loose loop, then the J tip (shown enlarged)
  const p0 = end.clone().addScaledVector(endDir, 0.3);
  const loop = [p0, V(p0.x + 0.35, p0.y - 0.35, 0.35), V(1.2, -1.15, 0.6), V(1.75, -0.6, 0.55), V(1.85, 0.2, 0.45),
    V(1.65, 0.75, 0.35)];
  g.add(tube(loop, 0.016, M.wire, 64, 6));
  // J tip: semicircle curling back
  const jc = V(1.65, 0.75 + 0.2, 0.35);
  const jPts = [];
  for (let i = 0; i <= 12; i++) {
    const a = -Math.PI / 2 - (i / 12) * Math.PI;  // from bottom, around the far side to top
    jPts.push(V(jc.x - Math.cos(a) * 0.2 * -1, jc.y + Math.sin(a) * 0.2, jc.z));
  }
  g.add(tube([loop[loop.length - 1], ...jPts.slice(1)], 0.02, M.wire, 32, 6));
  g.add(ball(jPts[jPts.length - 1], 0.024, M.wire));
  g.rotation.set(-0.5, 0.35, 0);
  return fit(group(g));
}

// Shared catheter: shaft points, tip points, hub assembly.
function catheter({ pts, r, shaftMat, tipMat, hub }) {
  const g = new THREE.Group();
  const t = tube(pts, r, shaftMat, 180, 10);
  g.add(t);
  const curve = t.userData.curve;
  g.add(ball(curve.getPoint(1), r, tipMat || shaftMat));
  const start = curve.getPoint(0);
  const back = curve.getTangent(0).negate();
  g.add(attach(hub, start, back));
  return g;
}

function buildDiagCatheter() {
  const pts = [V(-2.6, -2.4, 0.2), V(-1.6, -1.9, 0.1), V(-0.4, -1.3, 0), V(0.5, -0.5, 0), V(0.95, 0.4, 0),
    V(1.0, 1.1, 0), V(1.08, 1.75, 0), V(1.35, 2.15, 0), V(1.75, 2.2, 0), V(2.05, 1.9, 0), V(2.12, 1.4, 0),
    V(2.08, 1.05, 0), V(1.92, 0.86, 0), V(1.68, 0.82, 0)];
  const hub = group(
    strainRelief(0.06, 0.13, 0.45, M.sky).translateY(0.45),
    attach(luerHub(M.sky, 0.8, 0.17), V(0, 0.45, 0), UP),
  );
  const g = catheter({ pts, r: 0.06, shaftMat: M.plastic, hub });
  g.rotation.set(0.25, -0.35, 0);
  return fit(group(g));
}

function buildGuideCatheter() {
  const pts = [V(-2.4, -2.4, 0.2), V(-1.4, -1.85, 0.1), V(-0.3, -1.2, 0), V(0.55, -0.4, 0), V(0.95, 0.5, 0),
    V(1.0, 1.3, 0), V(1.2, 2.0, 0), V(1.65, 2.35, 0), V(2.15, 2.2, 0), V(2.4, 1.7, 0), V(2.38, 1.2, 0),
    V(2.2, 0.9, 0), V(1.95, 0.72, 0)];
  // hub plus Y-connector with valve and side port, built along +Y (away from the shaft)
  const y = new THREE.Group();
  y.add(strainRelief(0.09, 0.17, 0.45, M.purple).translateY(0.45));
  y.add(attach(luerHub(M.purple, 0.6, 0.2), V(0, 0.45, 0), UP));
  y.add(seg(V(0, 1.05, 0), V(0, 2.1, 0), 0.17, 0.17, M.clear, 16));        // Y body
  y.add(seg(V(0, 1.05, 0), V(0, 2.1, 0), 0.06, 0.06, M.plastic, 8));       // lumen seen through
  y.add(seg(V(0, 1.4, 0), V(0.55, 1.95, 0), 0.11, 0.11, M.clear, 12));     // side branch
  y.add(attach(luerHub(M.plastic, 0.4, 0.12), V(0.55, 1.95, 0), V(1, 1, 0)));
  y.add(lathe([[0, 0], [0.24, 0], [0.26, 0.05], [0.26, 0.4], [0.2, 0.45], [0, 0.45]], M.orange, 12).translateY(2.1)); // valve knob (ridged)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.05), M.orange);
    rib.position.set(Math.cos(a) * 0.26, 2.32, Math.sin(a) * 0.26);
    y.add(rib);
  }
  y.add(seg(V(0, 2.55, 0), V(0, 2.75, 0), 0.08, 0.08, M.plastic, 12));
  const g = catheter({ pts, r: 0.085, shaftMat: M.plastic, hub: y });
  g.rotation.set(0.25, -0.35, 0);
  return fit(group(g));
}

function buildCoronaryWire() {
  const g = new THREE.Group();
  // proximal end, through the torque device, a loose loop, then the shaped tip
  const pts = [V(-2.2, -1.6, 0), V(-1.4, -1.25, 0), V(-0.4, -1.1, 0.1), V(0.6, -1.0, 0.2), V(1.3, -0.5, 0.25),
    V(1.4, 0.3, 0.2), V(0.9, 0.85, 0.1), V(0.1, 0.9, 0), V(-0.4, 0.6, -0.05), V(-0.2, 0.2, -0.1), V(0.5, 0.15, -0.1),
    V(1.4, 0.55, -0.05), V(2.0, 1.05, 0)];
  const body = tube(pts, 0.018, M.wire, 200, 6);
  g.add(body);
  // radiopaque distal coil and shaped tip (enlarged)
  const tipStart = V(2.0, 1.05, 0);
  const tipPts = [tipStart, V(2.25, 1.27, 0), V(2.45, 1.45, 0), V(2.55, 1.4, 0), V(2.68, 1.3, 0)];
  g.add(tube(tipPts, 0.026, M.steelDark, 32, 6));
  g.add(ball(tipPts[tipPts.length - 1], 0.028, M.steelDark));
  // torque device clipped on near the proximal end
  const tq = new THREE.Group();
  const prof = [[0, 0], [0.04, 0], [0.09, 0.12]];
  for (let i = 0; i < 6; i++) { prof.push([0.12, 0.18 + i * 0.09], [0.105, 0.225 + i * 0.09]); }
  prof.push([0.12, 0.72], [0.12, 0.78], [0.07, 0.86], [0.07, 1.05], [0.04, 1.1], [0, 1.1]);
  tq.add(lathe(prof, M.blue, 20));
  tq.add(seg(V(0, 0.86, 0), V(0, 1.05, 0), 0.085, 0.085, M.sky, 12)); // collet cap
  const c = body.userData.curve;
  g.add(attach(tq, c.getPoint(0.06), c.getTangent(0.06)));
  g.rotation.set(0.35, 0.2, 0);
  return fit(group(g));
}

function buildBalloon() {
  const g = new THREE.Group();
  const pts = [V(-2.4, -1.9, 0), V(-1.5, -1.6, 0.1), V(-0.5, -1.1, 0.1), V(0.2, -0.4, 0), V(0.55, 0.3, 0)];
  const shaft = tube(pts, 0.045, M.plastic, 64, 10);
  g.add(shaft);
  const c = shaft.userData.curve;
  // balloon assembly along +Y from the shaft end (enlarged)
  const b = new THREE.Group();
  const L = 1.5, cone = 0.3, R = 0.24, r = 0.035;
  b.add(seg(V(0, 0, 0), V(0, L + 2 * cone + 0.2, 0), r, r, M.plastic, 10));         // inner shaft
  b.add(seg(V(0, L + 2 * cone + 0.2, 0), V(0, L + 2 * cone + 0.35, 0), r, 0.015, M.plastic, 10)); // soft tip
  b.add(lathe([[0.045, 0], [0.05, 0.05], [R, cone], [R, cone + L], [0.05, 2 * cone + L - 0.05], [0.04, 2 * cone + L]], M.balloon, 28));
  for (const yy of [cone + 0.05, cone + L - 0.05]) {
    b.add(seg(V(0, yy - 0.04, 0), V(0, yy + 0.04, 0), r + 0.012, r + 0.012, M.platinum, 14)); // marker bands
  }
  g.add(attach(b, c.getPoint(1), c.getTangent(1)));
  // hub at the back
  const hub = group(strainRelief(0.05, 0.11, 0.4, M.sky).translateY(0.4), attach(luerHub(M.sky, 0.7, 0.15), V(0, 0.4, 0), UP));
  g.add(attach(hub, c.getPoint(0), c.getTangent(0).negate()));
  g.rotation.set(0.3, -0.3, 0);
  return fit(group(g));
}

function buildStent() {
  const rings = 9, crowns = 8, R = 0.42, h = 0.085, spacing = 0.235, sr = 0.016;
  const n = crowns * 2;
  const geos = [];
  const pt = (k, z) => { const a = (k / n) * Math.PI * 2; return V(Math.cos(a) * R, z, Math.sin(a) * R); };
  const z0 = -((rings - 1) * spacing) / 2;
  for (let i = 0; i < rings; i++) {
    const zc = z0 + i * spacing;
    const sign = i % 2 === 0 ? 1 : -1;
    for (let k = 0; k < n; k++) {
      const a = pt(k, zc + sign * h * (k % 2 === 0 ? 1 : -1));
      const b = pt(k + 1, zc + sign * h * ((k + 1) % 2 === 0 ? 1 : -1));
      const d = new THREE.Vector3().subVectors(b, a).normalize().multiplyScalar(sr * 0.6);
      geos.push(segGeo(a.clone().sub(d), b.clone().add(d), sr, sr, 5));
    }
    if (i < rings - 1) {
      // connectors between facing crowns, every other crown, alternating per gap
      const off = i % 2 === 0 ? 0 : 2;
      for (let k = off; k < n; k += 4) {
        const kk = sign > 0 ? k : k + 1;
        geos.push(segGeo(pt(kk, zc + h), pt(kk, zc + spacing - h), sr * 0.8, sr * 0.8, 5));
      }
    }
  }
  const mesh = new THREE.Mesh(merge(geos), M.steel);
  mesh.rotation.set(0.25, 0, Math.PI / 2 - 0.35);
  return fit(group(mesh));
}

function buildOct() {
  const g = new THREE.Group();
  const pts = [V(-2.2, -1.5, 0), V(-1.3, -1.45, 0.1), V(-0.3, -1.3, 0.2), V(0.6, -0.9, 0.2), V(1.0, -0.2, 0.1),
    V(0.6, 0.4, 0), V(-0.2, 0.55, -0.1), V(-0.6, 0.95, -0.1), V(-0.2, 1.4, 0), V(0.7, 1.55, 0)];
  const shaft = tube(pts, 0.05, M.plastic, 160, 10);
  g.add(shaft);
  const c = shaft.userData.curve;
  // distal tip (enlarged), along +Y from the shaft end
  const tip = new THREE.Group();
  tip.add(seg(V(0, 0, 0), V(0, 0.9, 0), 0.07, 0.07, M.clear, 16));     // clear lens window section
  tip.add(seg(V(0, -0.1, 0), V(0, 0.55, 0), 0.025, 0.025, M.steel, 8)); // drive shaft inside
  const lensBody = seg(V(0, 0.5, 0), V(0, 0.68, 0), 0.04, 0.04, M.steelDark, 10);
  tip.add(lensBody);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 6), M.lens);
  lens.position.set(0.03, 0.6, 0);
  tip.add(lens);
  tip.add(seg(V(0, 0.9, 0), V(0, 1.0, 0), 0.075, 0.075, M.platinum, 14)); // marker band
  tip.add(seg(V(0, 1.0, 0), V(0, 1.45, 0), 0.07, 0.035, M.plastic, 12));  // short tapered tip
  g.add(attach(tip, c.getPoint(1), c.getTangent(1)));
  // proximal connector to the imaging console
  const conn = new THREE.Group();
  conn.add(strainRelief(0.06, 0.16, 0.5, M.purple).translateY(0.5));
  const prof = [[0, 0], [0.22, 0]];
  for (let i = 0; i < 5; i++) prof.push([0.24, 0.08 + i * 0.14], [0.22, 0.15 + i * 0.14]);
  prof.push([0.22, 0.85], [0.16, 0.95], [0, 0.95]);
  conn.add(lathe(prof, M.purple, 20).translateY(0.5));
  conn.add(seg(V(0, 0.9, 0), V(0.4, 0.7, 0), 0.06, 0.06, M.plastic, 10)); // flush port
  conn.add(attach(luerHub(M.plastic, 0.3, 0.08), V(0.4, 0.7, 0), V(1, -0.5, 0)));
  g.add(attach(conn, c.getPoint(0), c.getTangent(0).negate()));
  g.rotation.set(0.35, -0.2, 0);
  return fit(group(g));
}

// Closure device parts along +Y: handle at y=0, anchor tip at y=4.25 (model units).
// Shared with the room scene (room/cathlab.js), which scales and aims it at the groin.
export function closureParts() {
  const g = new THREE.Group();
  // handle
  g.add(lathe([[0, 0], [0.22, 0], [0.26, 0.15], [0.26, 0.9], [0.2, 1.1], [0.12, 1.25], [0.1, 1.4], [0, 1.4]], M.blue, 24));
  g.add(seg(V(0, 0.3, 0), V(0, 0.75, 0), 0.27, 0.27, M.plasticWarm, 24)); // grip band
  // delivery tube
  g.add(seg(V(0, 1.4, 0), V(0, 3.6, 0), 0.09, 0.09, M.plastic, 16));
  g.add(seg(V(0, 3.6, 0), V(0, 3.68, 0), 0.09, 0.075, M.plastic, 16));
  // collagen plug pushed just out of the tube (enlarged)
  g.add(lathe([[0, 0], [0.075, 0], [0.12, 0.08], [0.125, 0.25], [0.1, 0.33], [0, 0.34]], M.collagen, 16).translateY(3.72));
  // thread linking plug and anchor
  g.add(seg(V(0, 4.0, 0), V(0, 4.22, 0), 0.012, 0.012, M.charcoal, 6));
  // small flat anchor across the tip
  const anchor = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.14), M.anchor);
  anchor.position.set(0, 4.25, 0);
  g.add(anchor);
  return g;
}

function buildClosure() {
  const g = closureParts();
  g.rotation.set(0.3, 0, -0.85);
  return fit(group(g));
}

function buildInflationDevice() {
  const g = new THREE.Group();
  const X = (x, y = 0, z = 0) => V(x, y, z);
  // barrel (clear) with graduation rings
  g.add(seg(X(-1.1), X(1.0), 0.33, 0.33, M.clear, 24));
  const rings = [];
  for (let i = 0; i < 9; i++) {
    const x = -0.9 + i * 0.2;
    rings.push(segGeo(X(x - 0.008), X(x + 0.008), 0.335, 0.335, 24, true));
  }
  g.add(new THREE.Mesh(merge(rings), M.charcoal));
  g.add(seg(X(0.95), X(1.15), 0.36, 0.36, M.plasticWarm, 24)); // back collar
  g.add(seg(X(-1.15), X(-1.05), 0.36, 0.36, M.plasticWarm, 24)); // front collar
  // plunger seal and threaded screw rod
  g.add(seg(X(-0.2), X(0.0), 0.31, 0.31, M.charcoal, 24));
  const thread = [[0, 0]];
  for (let i = 0; i < 24; i++) thread.push([0.12, 0.03 + i * 0.075], [0.095, 0.065 + i * 0.075]);
  thread.push([0.1, 1.85], [0, 1.85]);
  g.add(attach(lathe(thread, M.steel, 16), X(0.0), V(1, 0, 0)));
  // handle knob and release lever
  g.add(attach(lathe([[0, 0], [0.18, 0], [0.32, 0.1], [0.36, 0.3], [0.33, 0.5], [0.2, 0.58], [0, 0.58]], M.blue, 24), X(1.85), V(1, 0, 0)));
  const lever = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.16), M.sky);
  lever.position.set(1.1, -0.45, 0);
  lever.rotation.z = -0.35;
  g.add(lever);
  g.add(seg(X(1.05, -0.3), X(1.05, -0.36), 0.05, 0.05, M.sky, 8));
  // nozzle and short extension tubing ending in a luer
  g.add(seg(X(-1.15), X(-1.4), 0.12, 0.05, M.plasticWarm, 16));
  const tubePts = [X(-1.4), X(-1.8, -0.05, 0.05), X(-2.2, -0.35, 0.1), X(-2.3, -0.8, 0.15), X(-2.1, -1.1, 0.15)];
  const t = tube(tubePts, 0.045, M.clear, 40, 8);
  g.add(t);
  const tc = t.userData.curve;
  g.add(attach(lathe([[0, 0], [0.08, 0], [0.1, 0.12], [0.1, 0.3], [0.05, 0.38], [0, 0.38]], M.orange, 12), tc.getPoint(1), tc.getTangent(1)));
  // round pressure gauge on a stem at the front, face toward +Z
  g.add(seg(X(-0.75, 0.3), X(-0.75, 0.62), 0.07, 0.07, M.steel, 10));
  const gauge = new THREE.Group();
  gauge.add(seg(V(0, 0, -0.08), V(0, 0, 0.08), 0.46, 0.46, M.steel, 32));
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.41, 32), M.face);
  face.position.z = 0.082;
  gauge.add(face);
  const ticks = [];
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * 1.25 - (i / 12) * Math.PI * 1.5;
    const big = i % 3 === 0;
    const len = big ? 0.09 : 0.05;
    const box = new THREE.BoxGeometry(len, big ? 0.018 : 0.011, 0.005);
    _m.position.set(Math.cos(a) * (0.36 - len / 2), Math.sin(a) * (0.36 - len / 2), 0.087);
    _m.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
    _m.updateMatrix();
    ticks.push(box.applyMatrix4(_m.matrix));
  }
  gauge.add(new THREE.Mesh(merge(ticks), M.charcoal));
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.022, 0.006), M.orange);
  const na = Math.PI * 0.6;
  needle.position.set(Math.cos(na) * 0.12, Math.sin(na) * 0.12, 0.093);
  needle.rotation.z = na;
  gauge.add(needle);
  gauge.add(seg(V(0, 0, 0.085), V(0, 0, 0.1), 0.035, 0.035, M.charcoal, 12));
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.44, 32), M.glass);
  glass.position.z = 0.11;
  gauge.add(glass);
  gauge.position.set(-0.75, 1.08, 0);
  g.add(gauge);
  g.rotation.set(0.15, -0.45, 0);
  return fit(group(g));
}

// ---------- exported catalogue ----------
export const CLOSEUPS = {
  'sheath': {
    title: 'Introducer sheath',
    build: buildSheath,
    size: 'About 11 cm long, plus its side tubing',
    parts: [
      { name: 'Hub with valve', note: 'Seals so blood does not leak while catheters pass.' },
      { name: 'Sheath tube', note: 'Thin tube that sits in the artery as a doorway for other devices.' },
      { name: 'Dilator', note: 'Tapered inner rod that widens the opening; it comes out once the sheath is in.' },
      { name: 'Side arm and stopcock', note: 'Lets the team flush fluid or take blood without removing anything.' },
    ],
  },
  'micropuncture': {
    title: 'Micropuncture needle',
    build: buildMicropuncture,
    size: 'Needle about 7 cm long; wire shown shortened',
    parts: [
      { name: 'Fine needle', note: 'Very thin hollow needle that makes the first small entry into the artery.' },
      { name: 'Clear hub', note: 'Back end of the needle, where a flash of blood can be seen.' },
      { name: 'Thin wire', note: 'Fine wire passed through the needle to hold the new path open.' },
    ],
  },
  'wire': {
    title: 'Guidewire',
    build: buildWire,
    size: 'About 150 cm long, coiled in its hoop; J tip shown enlarged',
    parts: [
      { name: 'Hoop dispenser', note: 'Plastic coil that keeps the long wire tidy and clean until needed.' },
      { name: 'Guidewire', note: 'Long flexible wire that catheters slide over to reach the heart.' },
      { name: 'J-shaped tip', note: 'Curled, soft end that is blunt so it glides along the vessel wall.' },
      { name: 'Exit piece', note: 'Small fitting at the end of the hoop where the wire comes out.' },
    ],
  },
  'diag-catheter': {
    title: 'Diagnostic catheter',
    build: buildDiagCatheter,
    size: 'About 100 cm long; shaft shortened, curved tip shown enlarged',
    parts: [
      { name: 'Shaped tip', note: 'Pre-formed curve made to sit at the opening of the left coronary artery.' },
      { name: 'Shaft', note: 'Long hollow tube that carries contrast dye up to the heart.' },
      { name: 'Hub', note: 'Connector at the back end where syringes or the manifold attach.' },
    ],
  },
  'guide-catheter': {
    title: 'Guide catheter',
    build: buildGuideCatheter,
    size: 'About 100 cm long; shaft shortened, curved tip shown enlarged',
    parts: [
      { name: 'Curved tip', note: 'Rests in the coronary opening and gives support to treatment devices.' },
      { name: 'Wide shaft', note: 'Larger inner channel so wires, balloons and stents can pass through.' },
      { name: 'Y-connector valve', note: 'Lets devices in through the back while limiting blood coming out.' },
      { name: 'Side port', note: 'Branch for flushing and giving contrast dye while devices are inside.' },
    ],
  },
  'coronary-wire': {
    title: 'Coronary guidewire',
    build: buildCoronaryWire,
    size: 'About 180 cm long and very thin; shown shortened and thickened, tip enlarged',
    parts: [
      { name: 'Shaped tip', note: 'Small bend at the soft end that helps steer into the right branch.' },
      { name: 'Wire body', note: 'Very thin, long wire that balloons and stents ride along.' },
      { name: 'Torque device', note: 'Clip-on grip that makes the thin wire easier to twist.' },
    ],
  },
  'balloon': {
    title: 'Balloon catheter',
    build: buildBalloon,
    size: 'Balloon a few millimetres wide, shown inflated and enlarged; shaft shortened',
    parts: [
      { name: 'Balloon', note: 'Inflates inside the narrowed artery to press the plaque outward.' },
      { name: 'Marker bands', note: 'Metal rings that show on x-ray so the team can see the balloon.' },
      { name: 'Shaft', note: 'Thin tube that carries fluid to fill the balloon.' },
      { name: 'Hub', note: 'Back-end connector where the inflation device attaches.' },
    ],
  },
  'stent': {
    title: 'Coronary stent',
    build: buildStent,
    size: 'A few millimetres wide, shown expanded and greatly enlarged',
    parts: [
      { name: 'Zig-zag rings', note: 'Metal struts that hold the artery open after the balloon is removed.' },
      { name: 'Connectors', note: 'Short links between rings that let the stent bend with the vessel.' },
      { name: 'Thin coating', note: 'Many stents carry a coating that slowly releases medicine.' },
    ],
  },
  'oct': {
    title: 'Imaging catheter (OCT)',
    build: buildOct,
    size: 'About 135 cm long; shaft shortened, tip shown enlarged',
    parts: [
      { name: 'Lens window', note: 'Clear section near the tip where a tiny lens sends and collects light.' },
      { name: 'Imaging core', note: 'Spinning fibre inside that builds a cross-section picture of the wall.' },
      { name: 'Shaft', note: 'Long thin tube that carries the light fibre to the tip.' },
      { name: 'Connector', note: 'Plugs into the imaging console at the side of the room.' },
    ],
  },
  'closure': {
    title: 'Vascular closure device',
    build: buildClosure,
    size: 'Hand-held, about 15 cm long; plug and anchor shown enlarged',
    parts: [
      { name: 'Delivery tube', note: 'Carries the closure parts to the small hole left in the artery.' },
      { name: 'Anchor', note: 'Small flat piece that sits just inside the artery wall.' },
      { name: 'Collagen plug', note: 'Spongy plug that sits outside the wall and helps the hole seal.' },
      { name: 'Handle', note: 'Grip at the back end; the plug and anchor stay behind.' },
    ],
  },
  'inflation-device': {
    title: 'Inflation device',
    build: buildInflationDevice,
    size: 'About 20 cm long, hand-held',
    parts: [
      { name: 'Barrel', note: 'Syringe body that holds the fluid used to fill a balloon or stent.' },
      { name: 'Screw plunger', note: 'Threaded rod that moves in small, controlled steps when turned.' },
      { name: 'Handle and lever', note: 'Knob turned by hand; the lever frees the plunger for quick moves.' },
      { name: 'Pressure gauge', note: 'Dial that shows how firmly the balloon is being filled.' },
    ],
  },
};
