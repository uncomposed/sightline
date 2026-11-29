// Sterile field layer: what is sterile, the 12 in (30 cm) keep-away margin,
// and the non-sterile area behind the anesthesia drape.
// Colour is always backed by a pattern (hatch / dash / dot) and a text label.
import * as THREE from 'three';

const BLUE = '#0072B2';
const ORANGE = '#E69F00';
const GREY = '#8a8a8a';
const MARGIN = 0.3; // 12 inches

// Geometry from the task brief / CONTRACT.md
const TABLE_FIELD = { x0: -0.45, x1: 0.45, z0: -1.0, z1: 1.05, y: 0.99 }; // draped area
const BACK_TABLE = { cx: 0, cz: 1.9, w: 1.2, d: 0.6, y: 0.95 };
const DRAPE_LINE_Z = -1.1; // anesthesia drape; head side of this is not sterile
const PERSON_R = 0.3; // floor footprint radius of a scrubbed person

const DEFAULT_STERILE_PEOPLE = [
  { id: 'operator', role: 'operator', position: new THREE.Vector3(-0.75, 0, 0.2), sterile: true },
  { id: 'scrub', role: 'scrub', position: new THREE.Vector3(-0.75, 0, 0.85), sterile: true },
];

// ---------- textures ----------
function hatchTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(0,114,178,0.35)';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = 7;
  // diagonal stripes that tile seamlessly
  for (let o = -64; o <= 128; o += 32) {
    g.beginPath();
    g.moveTo(o, 64);
    g.lineTo(o + 64, 0);
    g.stroke();
  }
  g.strokeStyle = BLUE;
  g.lineWidth = 4;
  for (let o = -48; o <= 144; o += 32) {
    g.beginPath();
    g.moveTo(o, 64);
    g.lineTo(o + 64, 0);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function dashTexture(color) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 8;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 64, 8);
  g.fillStyle = color;
  g.fillRect(0, 0, 40, 8); // dash 62%, gap 38%
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(138,138,138,0.25)';
  g.fillRect(0, 0, 32, 32);
  g.fillStyle = 'rgba(70,70,70,0.9)';
  g.beginPath();
  g.arc(8, 8, 4, 0, Math.PI * 2);
  g.arc(24, 24, 4, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function overlayMaterial(map, opts = {}) {
  return new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    ...opts,
  });
}

// ---------- geometry helpers ----------
// Flat horizontal rectangle with a hatch texture sized so stripes stay ~constant in metres.
function flatRect(tex, x0, x1, z0, z1, y, tile = 0.25) {
  const w = x1 - x0;
  const d = z1 - z0;
  const t = tex.clone();
  t.needsUpdate = true;
  t.repeat.set(w / tile, d / tile);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), overlayMaterial(t));
  m.rotation.x = -Math.PI / 2;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  m.renderOrder = 2;
  return m;
}

function flatDisc(tex, x, z, r, y, tile = 0.25) {
  const t = tex.clone();
  t.needsUpdate = true;
  t.repeat.set((2 * r) / tile, (2 * r) / tile);
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), overlayMaterial(t));
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.renderOrder = 3;
  return m;
}

// Flat ribbon along a closed XZ polyline; u runs along length so a repeating texture dashes it.
function ribbon(points, y, width, tex, period = 0.2, closed = true) {
  const pos = [];
  const uv = [];
  const idx = [];
  let dist = 0;
  const n = closed ? points.length : points.length - 1;
  for (let i = 0; i < n; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    const nx = (-dz / len) * (width / 2);
    const nz = (dx / len) * (width / 2);
    const base = pos.length / 3;
    pos.push(a[0] + nx, y, a[1] + nz, a[0] - nx, y, a[1] - nz, b[0] + nx, y, b[1] + nz, b[0] - nx, y, b[1] - nz);
    const u0 = dist / period;
    const u1 = (dist + len) / period;
    uv.push(u0, 1, u0, 0, u1, 1, u1, 0);
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    dist += len;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, overlayMaterial(tex));
  m.renderOrder = 4;
  return m;
}

function circlePoints(cx, cz, r, seg = 48) {
  const pts = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return pts;
}

// Text sprite, ~0.35 m tall, world-scaled (sizeAttenuation true), readable on a phone.
function label(text, { color = '#ffffff', bg = 'rgba(20,20,20,0.82)', border = BLUE, height = 0.35 } = {}) {
  const fontPx = 64;
  const pad = 28;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = `600 ${fontPx}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + pad * 2;
  const h = fontPx + pad * 2;
  c.width = w;
  c.height = h;
  g.font = font;
  g.fillStyle = bg;
  const r = 22;
  g.beginPath();
  g.moveTo(r, 0);
  g.arcTo(w, 0, w, h, r);
  g.arcTo(w, h, 0, h, r);
  g.arcTo(0, h, 0, 0, r);
  g.arcTo(0, 0, w, 0, r);
  g.closePath();
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = border;
  g.stroke();
  g.fillStyle = color;
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const mat = new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: true });
  const s = new THREE.Sprite(mat);
  s.scale.set(height * (w / h), height, 1);
  s.renderOrder = 10;
  return s;
}

// ---------- layer ----------
export function createSterileLayer(room) {
  const group = new THREE.Group();
  group.name = 'sterile-layer';
  group.visible = false;

  const hatch = hatchTexture();
  const dots = dotTexture();

  // 1. Sterile field: draped table top and back table, raised overlay + floor footprint.
  // Parts let procedure states show only what is sterile right now.
  const tag = (o, part) => { o.userData.part = part; return o; };
  const tf = TABLE_FIELD;
  group.add(tag(flatRect(hatch, tf.x0, tf.x1, tf.z0, tf.z1, tf.y), 'table'));
  group.add(tag(flatRect(hatch, tf.x0, tf.x1, tf.z0, tf.z1, 0.012), 'table'));

  const bt = BACK_TABLE;
  const bx0 = bt.cx - bt.w / 2, bx1 = bt.cx + bt.w / 2;
  const bz0 = bt.cz - bt.d / 2, bz1 = bt.cz + bt.d / 2;
  group.add(tag(flatRect(hatch, bx0, bx1, bz0, bz1, bt.y), 'back'));
  group.add(tag(flatRect(hatch, bx0, bx1, bz0, bz1, 0.012), 'back'));

  // 2. Scrubbed people: hatch disc + solid blue ring on the floor.
  const people = (Array.isArray(room?.people) ? room.people : DEFAULT_STERILE_PEOPLE).filter((p) => p && p.sterile);
  const ringMat = overlayMaterial(null, { color: BLUE, opacity: 0.95 });
  for (const p of people) {
    const { x, z } = p.position;
    group.add(tag(flatDisc(hatch, x, z, PERSON_R, 0.014), 'person:' + p.id));
    const ring = new THREE.Mesh(new THREE.RingGeometry(PERSON_R - 0.04, PERSON_R, 40), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.016, z);
    ring.renderOrder = 3;
    group.add(tag(ring, 'person:' + p.id));
  }

  // 3. Keep-away margin: orange dashed outline 0.3 m outside the field footprint.
  // Head edge stops at the anesthesia drape line (behind it is a separate, non-sterile area).
  const orangeDash = dashTexture(ORANGE);
  const mx0 = tf.x0 - MARGIN, mx1 = tf.x1 + MARGIN;
  const bmx0 = bx0 - MARGIN, bmx1 = bx1 + MARGIN;
  const joinZ = bz0 - MARGIN; // where the back-table margin begins
  const fieldOutline = [
    [mx0, DRAPE_LINE_Z],
    [mx1, DRAPE_LINE_Z],
    [mx1, joinZ],
    [bmx1, joinZ],
    [bmx1, bz1 + MARGIN],
    [bmx0, bz1 + MARGIN],
    [bmx0, joinZ],
    [mx0, joinZ],
  ];
  group.add(tag(ribbon(fieldOutline, 0.02, 0.06, orangeDash), 'table'));
  for (const p of people) {
    group.add(tag(ribbon(circlePoints(p.position.x, p.position.z, PERSON_R + MARGIN), 0.02, 0.06, orangeDash), 'person:' + p.id));
  }

  // 4. Non-sterile area behind the anesthesia drape (head end), grey dots + dotted edge.
  const nz0 = -2.4, nz1 = DRAPE_LINE_Z;
  const nx0 = -1.1, nx1 = 1.1;
  group.add(tag(flatRect(dots, nx0, nx1, nz0, nz1, 0.008, 0.2), 'table'));
  group.add(tag(ribbon([[nx0, nz1], [nx1, nz1]], 0.018, 0.05, dashTexture(GREY), 0.08, false), 'table'));

  // 5. Labels.
  const lField = label('Sterile field', { border: BLUE });
  lField.position.set(0, 1.75, -0.1);
  group.add(tag(lField, 'table'));

  const lBack = label('Sterile back table', { border: BLUE });
  lBack.position.set(bt.cx, 1.55, bt.cz);
  group.add(tag(lBack, 'back'));

  const lKeep = label('Keep 12 in (30 cm) away', { border: ORANGE });
  lKeep.position.set(mx1 + 0.15, 0.45, 0.2); // observer side of the table, near floor margin
  group.add(tag(lKeep, 'table'));

  const lKeepBack = label('Keep 12 in (30 cm) away', { border: ORANGE });
  lKeepBack.position.set(bmx1 + 0.1, 0.45, bz1 + MARGIN);
  group.add(tag(lKeepBack, 'back'));

  const lNot = label('Not sterile: behind the drape', { border: GREY });
  lNot.position.set(0, 1.35, (nz0 + nz1) / 2);
  group.add(tag(lNot, 'table'));

  // Mark every mesh so a tap on the overlay is not mistaken for a room item.
  group.traverse((o) => {
    o.userData.layer = 'sterile';
  });

  function setVisible(v) {
    group.visible = !!v;
  }

  // parts: { table: bool, back: bool, people: Set of person ids }. Omit to show everything.
  function setParts(parts) {
    for (const o of group.children) {
      const part = o.userData.part;
      if (!part || !parts) { o.visible = true; continue; }
      if (part.startsWith('person:')) o.visible = !!parts.people?.has(part.slice(7));
      else o.visible = !!parts[part];
    }
  }

  const legend = [
    { label: 'Sterile field and scrubbed staff', swatch: BLUE, pattern: 'hatch' },
    { label: 'Keep-away margin, 12 in (30 cm)', swatch: ORANGE, pattern: 'dash' },
    { label: 'Not sterile: behind the drape', swatch: GREY, pattern: 'dot' },
  ];

  return { group, setVisible, setParts, legend };
}
