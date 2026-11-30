// Radiation layer: QUALITATIVE, rule-based scatter schematic (stage 1). Not physics.
// Rules expressed:
//  1. Staff are never in the primary beam; exposure is scatter from the patient.
//  2. Scatter comes mainly from where the beam enters the patient (tube side).
//  3. It falls with distance, is stronger back toward the tube side, and cine > fluoro.
//  4. Shields cut it.
// No dose numbers anywhere. Tones and thresholds are illustrative.

import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Pure math (no THREE), exported as _math for node testing.
// ---------------------------------------------------------------------------

const ENTRANCE_DEPTH = 0.12;   // scatter source sits this far from isocentre toward the tube
const ANISO = 0.8;             // backscatter (toward tube side) boost: factor 1 + ANISO * cos
const FALLOFF_LEN = 1.2;       // extra gentle falloff (body/room self-shielding stand-in), metres
const SHIELD_FACTOR = 0.2;     // multiplier when the S->point segment crosses a shield
const MODE_GAIN = { fluoro: 1, cine: 3.5 };
// Illustrative thresholds on the relative field (fluoro AP, K = 1).
const T_HIGHER = 0.4;
const T_MEDIUM = 0.055;
const LOG_T_HIGHER = Math.log(T_HIGHER);
const LOG_T_MEDIUM = Math.log(T_MEDIUM);

// Segment (s -> p) vs axis-aligned box {minX,minY,minZ,maxX,maxY,maxZ}. Slab test.
function segmentHitsBox(sx, sy, sz, px, py, pz, b) {
  let t0 = 0, t1 = 1;
  let r = slab(sx, px - sx, b.minX, b.maxX, t0, t1); if (r === null) return false; t0 = r0; t1 = r1;
  r = slab(sy, py - sy, b.minY, b.maxY, t0, t1); if (r === null) return false; t0 = r0; t1 = r1;
  r = slab(sz, pz - sz, b.minZ, b.maxZ, t0, t1); return r !== null;
}
let r0 = 0, r1 = 1;
function slab(o, d, mn, mx, t0, t1) {
  if (Math.abs(d) < 1e-9) {
    if (o < mn || o > mx) return null;
    r0 = t0; r1 = t1; return true;
  }
  let ta = (mn - o) / d, tb = (mx - o) / d;
  if (ta > tb) { const t = ta; ta = tb; tb = t; }
  if (ta > t0) t0 = ta;
  if (tb < t1) t1 = tb;
  if (t0 > t1) return null;
  r0 = t0; r1 = t1; return true;
}

// Build the scalar state from tube + isocentre positions (plain {x,y,z}).
function makeState(tube, iso, boxes, mode) {
  let ux = tube.x - iso.x, uy = tube.y - iso.y, uz = tube.z - iso.z;
  const len = Math.hypot(ux, uy, uz) || 1;
  ux /= len; uy /= len; uz /= len;
  return {
    sx: iso.x + ux * ENTRANCE_DEPTH,
    sy: iso.y + uy * ENTRANCE_DEPTH,
    sz: iso.z + uz * ENTRANCE_DEPTH,
    ux, uy, uz,
    boxes: boxes || [],
    gain: MODE_GAIN[mode] || 1,
  };
}

// Relative scatter field at a point. Unitless, illustrative.
function intensityAt(px, py, pz, st) {
  const dx = px - st.sx, dy = py - st.sy, dz = pz - st.sz;
  const r2 = Math.max(dx * dx + dy * dy + dz * dz, 0.04);
  const r = Math.sqrt(r2);
  const cos = (dx * st.ux + dy * st.uy + dz * st.uz) / r;
  let v = st.gain * (1 + ANISO * cos) * Math.exp(-r / FALLOFF_LEN) / r2;
  for (let i = 0; i < st.boxes.length; i++) {
    if (segmentHitsBox(st.sx, st.sy, st.sz, px, py, pz, st.boxes[i])) { v *= SHIELD_FACTOR; break; }
  }
  return v;
}

function classify(v) {
  return v >= T_HIGHER ? 'higher' : v >= T_MEDIUM ? 'medium' : 'lower';
}

// Fallback C-arm geometry from angles (used only if room.cArm is missing).
function tubeFromAngles(lao, cranial, iso) {
  const a = (lao * Math.PI) / 180, c = (cranial * Math.PI) / 180;
  const dx = Math.sin(a) * Math.cos(c), dy = Math.cos(a) * Math.cos(c), dz = -Math.sin(c);
  return {
    tube: { x: iso.x - dx * 0.7, y: iso.y - dy * 0.7, z: iso.z - dz * 0.7 },
    detector: { x: iso.x + dx * 0.55, y: iso.y + dy * 0.55, z: iso.z + dz * 0.55 },
  };
}

export const _math = {
  segmentHitsBox, makeState, intensityAt, classify, tubeFromAngles,
  T_HIGHER, T_MEDIUM, SHIELD_FACTOR, MODE_GAIN,
};

// ---------------------------------------------------------------------------
// Visual layer
// ---------------------------------------------------------------------------

const X0 = -3.2, X1 = 3.2, Z0 = -3.6, Z1 = 3.6;
const NX = 48, NZ = 54;               // cells (square, ~0.133 m)
const SUB = 4;                        // texels per cell for stipple + contours
const TW = NX * SUB, TH = NZ * SUB;

const SLICES = [
  { id: 'below', y: 0.5, allOpacity: 1.0 },
  { id: 'chest', y: 1.2, allOpacity: 0.7 },
  { id: 'head', y: 1.6, allOpacity: 0.45 },
];

// tone index: 0 lower, 1 medium, 2 higher
const TONE_RGB = [[86, 180, 233], [230, 159, 0], [213, 94, 0]];
const TONE_A = [31, 89, 140];
const DOT_STEP = [12, 6, 3];          // stipple density increases with tone
const CONTOUR = [25, 25, 25, 220];

function makeLabelSprite(text, { bg = 'rgba(20,20,20,0.82)', fg = '#ffffff', border = null, width = 0.62 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 112;
  const ctx = canvas.getContext('2d');
  const draw = (t) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = '600 52px system-ui, -apple-system, sans-serif';
    const w = Math.min(canvas.width - 8, ctx.measureText(t).width + 48);
    const x = (canvas.width - w) / 2;
    ctx.fillStyle = bg;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, 8, w, 96, 48); else ctx.rect(x, 8, w, 96);
    ctx.fill();
    if (border) { ctx.lineWidth = 6; ctx.strokeStyle = border; ctx.stroke(); }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(t, canvas.width / 2, 58);
  };
  draw(text);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(width, width * (112 / 512), 1);
  sprite.renderOrder = 20;
  return sprite;
}

function boxToPlain(b) {
  return { minX: b.min.x, minY: b.min.y, minZ: b.min.z, maxX: b.max.x, maxY: b.max.y, maxZ: b.max.z };
}

export function createRadiationLayer(room) {
  const group = new THREE.Group();
  group.name = 'radiation-layer';
  group.visible = false;

  const iso = room?.isocentre ? room.isocentre.clone() : new THREE.Vector3(0, 1.05, -0.35);
  const shieldEntries = Array.isArray(room?.shields) ? room.shields : [];
  const tube = new THREE.Vector3();
  const det = new THREE.Vector3();
  let state = null;
  let currentSlice = 'chest';

  // ---- Slices -------------------------------------------------------------
  const field = new Float32Array((NX + 1) * (NZ + 1));   // log intensity at grid vertices
  const toneBuf = new Uint8Array(TW * TH);
  const slices = SLICES.map((s) => {
    const data = new Uint8Array(TW * TH * 4);
    const tex = new THREE.DataTexture(data, TW, TH, THREE.RGBAFormat);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0);
    geo.rotateX(-Math.PI / 2);   // local +Y -> world -Z, so v=0 is z=Z1
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 1,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((X0 + X1) / 2, s.y, (Z0 + Z1) / 2);
    mesh.renderOrder = 5;
    mesh.name = `radiation-slice-${s.id}`;
    group.add(mesh);
    return { ...s, data, tex, mat, mesh };
  });

  // ---- Primary beam -------------------------------------------------------
  const beamGeo = new THREE.CylinderGeometry(0.1, 0.012, 1, 20, 1, true);
  beamGeo.translate(0, 0.5, 0);          // base (narrow) at tube, top (wide) at detector
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xF0E442, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.renderOrder = 6;
  beam.name = 'primary-beam';
  group.add(beam);
  const beamEdgeMat = new THREE.LineBasicMaterial({ color: 0xF0E442, transparent: true, opacity: 0.8 });
  const beamEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.1, 0.012, 1, 4, 1, true).translate(0, 0.5, 0)), beamEdgeMat);
  beam.add(beamEdges);

  // ---- Labels -------------------------------------------------------------
  const beamLabel = makeLabelSprite('Primary beam: never in it', { border: '#F0E442', width: 0.9 });
  const higherLabel = makeLabelSprite('Higher', { border: '#D55E00', width: 0.5 });
  const lowerLabel = makeLabelSprite('Lower', { border: '#56B4E9', width: 0.5 });
  const illusLabel = makeLabelSprite('Illustrative', { bg: 'rgba(255,255,255,0.88)', fg: '#111111', width: 0.6 });
  illusLabel.position.set(0.55, 1.35, 1.0);
  group.add(beamLabel, higherLabel, lowerLabel, illusLabel);

  const UP = new THREE.Vector3(0, 1, 0);
  const tmpDir = new THREE.Vector3();
  const tmpSide = new THREE.Vector3();

  function readGeometry(lao, cranial) {
    if (room?.cArm?.getTubePosition && room?.cArm?.getDetectorPosition) {
      room.cArm.getTubePosition(tube);
      room.cArm.getDetectorPosition(det);
    } else {
      const g = tubeFromAngles(lao || 0, cranial || 0, iso);
      tube.set(g.tube.x, g.tube.y, g.tube.z);
      det.set(g.detector.x, g.detector.y, g.detector.z);
    }
  }

  function fillSlice(slice) {
    // 1) field at grid vertices (row 0 = z = Z1, matching texture v = 0)
    const y = slice.y;
    for (let r = 0; r <= NZ; r++) {
      const z = Z1 - (r / NZ) * (Z1 - Z0);
      for (let c = 0; c <= NX; c++) {
        const x = X0 + (c / NX) * (X1 - X0);
        field[r * (NX + 1) + c] = Math.log(intensityAt(x, y, z, state));
      }
    }
    // 2) classify each texel with bilinear-interpolated log field
    for (let ty = 0; ty < TH; ty++) {
      const fr = (ty + 0.5) / SUB;
      const r0 = Math.min(NZ - 1, fr | 0);
      const wr = fr - r0;
      for (let tx = 0; tx < TW; tx++) {
        const fc = (tx + 0.5) / SUB;
        const c0 = Math.min(NX - 1, fc | 0);
        const wc = fc - c0;
        const i00 = r0 * (NX + 1) + c0;
        const a = field[i00] * (1 - wc) + field[i00 + 1] * wc;
        const b = field[i00 + NX + 1] * (1 - wc) + field[i00 + NX + 2] * wc;
        const L = a * (1 - wr) + b * wr;
        toneBuf[ty * TW + tx] = L >= LOG_T_HIGHER ? 2 : L >= LOG_T_MEDIUM ? 1 : 0;
      }
    }
    // 3) paint: tone fill + stipple + contour lines between tones
    const d = slice.data;
    for (let ty = 0; ty < TH; ty++) {
      for (let tx = 0; tx < TW; tx++) {
        const i = ty * TW + tx;
        const t = toneBuf[i];
        const o = i * 4;
        const edge = (tx + 1 < TW && toneBuf[i + 1] !== t) || (ty + 1 < TH && toneBuf[i + TW] !== t);
        if (edge) {
          d[o] = CONTOUR[0]; d[o + 1] = CONTOUR[1]; d[o + 2] = CONTOUR[2]; d[o + 3] = CONTOUR[3];
          continue;
        }
        const rgb = TONE_RGB[t];
        const step = DOT_STEP[t];
        const off = (ty / step) & 1 ? step >> 1 : 0;     // staggered dot grid
        if (tx % step === off && ty % step === 0) {
          d[o] = rgb[0] * 0.4; d[o + 1] = rgb[1] * 0.4; d[o + 2] = rgb[2] * 0.4;
          d[o + 3] = t === 0 ? 120 : 210;
        } else {
          d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = TONE_A[t];
        }
      }
    }
    slice.tex.needsUpdate = true;
  }

  function labelSlice() {
    return slices.find((s) => s.id === (currentSlice === 'all' ? 'chest' : currentSlice));
  }

  function placeRegionLabels() {
    const s = labelSlice();
    const y = s.y;
    let best = -Infinity, bx = 0, bz = 0;
    let lowBest = Infinity, lx = 1.6, lz = 1.6;
    // "Lower" target: away from the table, toward the observer corner.
    const tgx = 1.8, tgz = 1.8;
    for (let r = 0; r <= NZ; r += 2) {
      const z = Z1 - (r / NZ) * (Z1 - Z0);
      for (let c = 0; c <= NX; c += 2) {
        const x = X0 + (c / NX) * (X1 - X0);
        const v = intensityAt(x, y, z, state);
        const onTable = x > -0.45 && x < 0.45 && z > -1.3 && z < 1.1;
        if (!onTable && v > best) { best = v; bx = x; bz = z; }
        if (v < T_MEDIUM) {
          const dd = (x - tgx) ** 2 + (z - tgz) ** 2;
          if (dd < lowBest) { lowBest = dd; lx = x; lz = z; }
        }
      }
    }
    higherLabel.visible = best >= T_HIGHER;
    higherLabel.position.set(bx, y + 0.18, bz);
    lowerLabel.visible = lowBest < Infinity;
    lowerLabel.position.set(lx, y + 0.18, lz);
  }

  function applySliceVisibility() {
    for (const s of slices) {
      const on = currentSlice === 'all' || currentSlice === s.id;
      s.mesh.visible = on;
      s.mat.opacity = currentSlice === 'all' ? s.allOpacity : 1;
    }
  }

  function update({ lao = 0, cranial = 0, mode = 'fluoro' } = {}) {
    readGeometry(lao, cranial);
    const boxes = shieldEntries.filter((e) => e && e.box).map((e) => boxToPlain(e.box));
    state = makeState(tube, iso, boxes, mode);

    // beam frustum tube -> detector
    tmpDir.subVectors(det, tube);
    const len = tmpDir.length() || 1;
    tmpDir.divideScalar(len);
    beam.position.copy(tube);
    beam.quaternion.setFromUnitVectors(UP, tmpDir);
    beam.scale.set(1, len, 1);

    // beam label: beside the beam, toward the observer side (+X, +Z)
    tmpSide.set(1, 0, 0.6).normalize();
    beamLabel.position.copy(tube).addScaledVector(tmpDir, len * 0.75).addScaledVector(tmpSide, 0.45);

    for (const s of slices) fillSlice(s);
    placeRegionLabels();
  }

  function setSlice(id) {
    if (!['below', 'chest', 'head', 'all'].includes(id)) return;
    currentSlice = id;
    applySliceVisibility();
    if (state) placeRegionLabels();
  }

  function setVisible(v) { group.visible = !!v; }

  function sampleAt(x, z, y = 1.2) {
    if (!state) update();
    return classify(intensityAt(x, y, z, state));
  }

  const legend = [
    { label: 'Higher scatter', swatch: '#D55E00', pattern: 'dots-dense' },
    { label: 'Medium scatter', swatch: '#E69F00', pattern: 'dots' },
    { label: 'Lower scatter', swatch: '#56B4E9', pattern: 'dots-sparse' },
    { label: 'Primary beam: never in it', swatch: '#F0E442', pattern: 'solid' },
  ];

  applySliceVisibility();
  update({ lao: 0, cranial: 0, mode: 'fluoro' });

  return { group, setVisible, update, sampleAt, setSlice, getSlice: () => currentSlice, legend };
}
