// Sightline: procedural cardiac cath lab (flat, matte, low-poly).
// Coordinates and conventions: see ../CONTRACT.md.
import * as THREE from 'three';
import { closureParts } from '../devices/closeups.js';

const DEG = Math.PI / 180;

// ---------- shared materials (reused everywhere) ----------
const matCache = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshLambertMaterial({ color, ...opts }));
  }
  return matCache.get(key);
}

const C = {
  floor: '#d4d7db',
  wallUpper: '#f2f0eb',
  wallLower: '#dcd9d2',
  machine: '#e8ebee',      // off-white equipment shells
  machineDark: '#8a939c',
  steel: '#b9c0c7',
  charcoal: '#3b4148',
  gown: '#0072B2',
  gownLight: '#56B4E9',
  drape: '#4a9bd1',        // lighter blue drape
  drapeDark: '#2f7fb8',
  scrubs: '#6b7f99',       // non-sterile grey-blue
  skin: '#c9b39a',
  orange: '#E69F00',
  purple: '#CC79A7',
  door: '#b8a58a',
  desk: '#9a8f80',
};

const screenMat = new THREE.MeshLambertMaterial({ color: '#1d2733', emissive: '#22344a' });
const leadGlass = new THREE.MeshLambertMaterial({
  color: '#9fd3ef', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide,
});

// ---------- geometry helpers ----------
const boxGeoCache = new Map();
function boxGeo(w, h, d) {
  const k = `${w}|${h}|${d}`;
  if (!boxGeoCache.has(k)) boxGeoCache.set(k, new THREE.BoxGeometry(w, h, d));
  return boxGeoCache.get(k);
}
function box(parent, w, h, d, material, x, y, z) {
  const m = new THREE.Mesh(boxGeo(w, h, d), material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function cyl(parent, rTop, rBot, h, material, x, y, z, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function sphere(parent, r, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// ---------- main builder ----------
export function buildCathLab() {
  const group = new THREE.Group();
  group.name = 'cathlab';
  const items = [];
  const isocentre = new THREE.Vector3(0, 1.05, -0.35);
  const stage = {}; // handles for procedure states (see procedure/engine.js)

  function item(id) {
    const g = new THREE.Group();
    g.name = id;
    group.add(g);
    items.push({ id, object: g });
    return g;
  }

  // ===== Room shell: floor, walls (darker lower band), door, ceiling rails =====
  const shell = new THREE.Group();
  shell.name = 'room-shell';
  group.add(shell);
  box(shell, 7, 0.02, 8, mat(C.floor), 0, -0.01, 0);
  const H = 3.0, LOW = 1.2, T = 0.1;
  const wl = mat(C.wallLower), wu = mat(C.wallUpper);
  // -Z wall (head) and -X wall: full
  box(shell, 7, LOW, T, wl, 0, LOW / 2, -4 - T / 2);
  box(shell, 7, H - LOW, T, wu, 0, LOW + (H - LOW) / 2, -4 - T / 2);
  box(shell, T, LOW, 8, wl, -3.5 - T / 2, LOW / 2, 0);
  box(shell, T, H - LOW, 8, wu, -3.5 - T / 2, LOW + (H - LOW) / 2, 0);
  // +Z wall (foot) with door at x = -1.8
  box(shell, 7, LOW, T, wl, 0, LOW / 2, 4 + T / 2);
  box(shell, 7, H - LOW, T, wu, 0, LOW + (H - LOW) / 2, 4 + T / 2);
  box(shell, 1.3, 2.2, 0.04, mat(C.door), -1.8, 1.1, 4 - 0.02);
  box(shell, 0.05, 0.05, 0.2, mat(C.steel), -1.3, 1.05, 3.92);
  // +X wall with control-room window opening z in [-1, 1.6], y in [1.2, 2.2]
  box(shell, T, LOW, 8, wl, 3.5 + T / 2, LOW / 2, 0);
  box(shell, T, H - LOW, 3, wu, 3.5 + T / 2, LOW + (H - LOW) / 2, -2.5);
  box(shell, T, H - LOW, 2.4, wu, 3.5 + T / 2, LOW + (H - LOW) / 2, 2.8);
  box(shell, T, H - 2.2, 2.6, wu, 3.5 + T / 2, 2.2 + (H - 2.2) / 2, 0.3);
  // ceiling rails (no ceiling plane, so top views stay open)
  const rail = mat(C.steel);
  box(shell, 0.08, 0.06, 6, rail, -0.5, 2.97, -0.5);
  box(shell, 0.08, 0.06, 6, rail, 0.5, 2.97, -0.5);
  box(shell, 2.4, 0.06, 0.08, rail, 0, 2.97, -1.6);

  // ===== Patient table with draped patient =====
  {
    const g = item('patient-table');
    box(g, 0.6, 0.06, 2.2, mat(C.charcoal), 0, 0.92, -0.1);          // top: y 0.89..0.95
    box(g, 0.62, 0.03, 2.2, mat(C.steel), 0, 0.875, -0.1);            // rail
    box(g, 0.35, 0.8, 0.45, mat(C.machine), 0, 0.46, 0.6);            // pedestal toward foot
    box(g, 0.7, 0.06, 0.9, mat(C.machineDark), 0, 0.03, 0.6);         // base plate
    // patient (supine, head -Z) under drape; no face
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 1.3, 4, 10), mat(C.drape));
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 1.08, 0.05);
    g.add(body);
    const sheet = box(g, 0.72, 0.1, 1.85, mat(C.drape), 0, 1.0, 0.07);              // drape sheet, overhangs sides
    const hangR = box(g, 0.02, 0.35, 1.85, mat(C.drapeDark), -0.36, 0.83, 0.07);    // drape hanging, right
    const hangL = box(g, 0.02, 0.35, 1.85, mat(C.drapeDark), 0.36, 0.83, 0.07);     // drape hanging, left
    const head = sphere(g, 0.11, mat(C.skin), 0, 1.06, -0.98);                      // head
    const hair = sphere(g, 0.115, mat(C.gownLight), 0, 1.045, -1.0); // hair cover: crown and back of head (face points up)
    // procedure-state extras: antiseptic prep at both groins, drape window at the right groin
    const prepMat = mat('#c98a3a');
    const prepR = box(g, 0.16, 0.012, 0.26, prepMat, -0.09, 1.215, 0.3);
    const prepL = box(g, 0.16, 0.012, 0.26, prepMat, 0.09, 1.215, 0.3);
    const window_ = box(g, 0.1, 0.012, 0.14, prepMat, -0.09, 1.252, 0.3);
    stage.patient = { body, sheet, hangR, hangL, head, hair, prepR, prepL, window: window_,
      drapeMat: mat(C.drape), gownMat: mat('#c4cad2') };
  }

  // ===== C-arm (ceiling-mounted, C in the sagittal plane, back toward the head) =====
  // Hierarchy: laoPivot (rotation.z) > cranPivot (rotation.x). Both at isocentre.
  const cArmGroup = item('c-arm');
  const laoPivot = new THREE.Group();
  laoPivot.position.copy(isocentre);
  cArmGroup.add(laoPivot);
  const cranPivot = new THREE.Group();
  laoPivot.add(cranPivot);

  const R = 0.88;                 // C radius
  const TUBE_Y = -0.66;           // focal spot (world y ~0.39 at AP)
  const DET_Y = 0.47;             // detector face (world y ~1.52 at AP); SID ~1.13 m
  {
    const shellMat = mat(C.machine);
    const darkMat = mat(C.machineDark);
    // C arc: semicircle from -Y through -Z to +Y, in the YZ plane
    const arcGeo = new THREE.TorusGeometry(R, 0.06, 8, 24, Math.PI);
    arcGeo.rotateZ(-Math.PI / 2);
    arcGeo.rotateY(Math.PI / 2);
    const arc = new THREE.Mesh(arcGeo, shellMat);
    arc.scale.set(1.6, 1, 1); // flatten-ish: wider in X
    cranPivot.add(arc);
    // tube housing below
    box(cranPivot, 0.12, R + TUBE_Y - 0.12, 0.14, shellMat, 0, (-R + TUBE_Y - 0.12) / 2, 0);
    box(cranPivot, 0.32, 0.22, 0.32, darkMat, 0, TUBE_Y - 0.11, 0);
    cyl(cranPivot, 0.09, 0.12, 0.04, mat(C.charcoal), 0, TUBE_Y + 0.02, 0); // collimator
    // flat-panel detector above
    box(cranPivot, 0.12, R - DET_Y - 0.1, 0.14, shellMat, 0, (R + DET_Y + 0.1) / 2, 0);
    box(cranPivot, 0.48, 0.1, 0.48, shellMat, 0, DET_Y + 0.05, 0);
    box(cranPivot, 0.42, 0.01, 0.42, mat(C.charcoal), 0, DET_Y - 0.002, 0);
    // carriage the C slides through (on the LAO pivot, at the back of the C)
    box(laoPivot, 0.26, 0.3, 0.2, darkMat, 0, 0, -R - 0.02);
    box(laoPivot, 0.14, 0.14, 0.4, darkMat, 0, 0, -R - 0.3);
    // fixed L-arm/column from carriage hub up to ceiling rail
    const hubZ = isocentre.z - R - 0.5;
    box(cArmGroup, 0.22, 0.22, 0.22, darkMat, 0, isocentre.y, hubZ);
    box(cArmGroup, 0.18, 2.97 - isocentre.y, 0.18, shellMat, 0, (2.97 + isocentre.y) / 2, hubZ);
    box(cArmGroup, 0.5, 0.1, 0.4, darkMat, 0, 2.9, hubZ);
  }
  const tubeMarker = new THREE.Object3D();
  tubeMarker.position.set(0, TUBE_Y, 0);
  cranPivot.add(tubeMarker);
  const detMarker = new THREE.Object3D();
  detMarker.position.set(0, DET_Y, 0);
  cranPivot.add(detMarker);

  const cArm = {
    setAngles(lao = 0, cranial = 0) {
      const l = THREE.MathUtils.clamp(lao, -60, 60);
      const c = THREE.MathUtils.clamp(cranial, -40, 40);
      laoPivot.rotation.z = -l * DEG;   // +LAO: detector toward +X
      cranPivot.rotation.x = -c * DEG;  // +cranial: detector toward -Z
      laoPivot.updateMatrixWorld(true);
    },
    getTubePosition(target = new THREE.Vector3()) {
      return tubeMarker.getWorldPosition(target);
    },
    getDetectorPosition(target = new THREE.Vector3()) {
      return detMarker.getWorldPosition(target);
    },
    // 0 = over the patient, 1 = slid along the ceiling rails toward the head, out of the way
    setPark(t = 0) {
      cArmGroup.position.z = -1.3 * THREE.MathUtils.clamp(t, 0, 1);
      cArmGroup.updateMatrixWorld(true);
    },
  };

  // ===== Ceiling shield (leaded acrylic on a ceiling arm) =====
  let ceilingPanel;
  {
    const g = item('ceiling-shield');
    ceilingPanel = box(g, 0.02, 0.62, 0.62, leadGlass, -0.45, 1.46, -0.05);
    box(g, 0.03, 0.03, 0.64, mat(C.steel), -0.45, 1.78, -0.05);       // top frame
    box(g, 0.04, 2.97 - 1.79, 0.04, mat(C.steel), -0.45, (2.97 + 1.79) / 2, -0.3);
    box(g, 0.04, 0.04, 0.3, mat(C.steel), -0.45, 1.8, -0.2);
  }

  // ===== Table-side lower shield (lead skirt on operator side) =====
  let skirtPanel;
  {
    const g = item('table-shield');
    skirtPanel = box(g, 0.02, 0.8, 1.2, mat('#5c6f82', { transparent: true, opacity: 0.85 }), -0.39, 0.5, 0);
    box(g, 0.04, 0.03, 1.22, mat(C.steel), -0.39, 0.9, 0);
  }

  // ===== Monitor bank (ceiling-suspended, across from operator, facing -X) =====
  {
    const g = item('monitor-bank');
    const frame = mat(C.charcoal);
    const cx = 0.9, cy = 1.9, cz = -0.3;
    box(g, 0.08, 0.9, 1.75, frame, cx + 0.03, cy, cz);                // back frame
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 3; col++) {
        const y = cy - 0.21 + row * 0.42;
        const z = cz - 0.56 + col * 0.56;
        box(g, 0.02, 0.36, 0.52, screenMat, cx - 0.02, y, z);
      }
    }
    box(g, 0.08, 2.97 - (cy + 0.45), 0.08, mat(C.steel), cx + 0.05, (2.97 + cy + 0.45) / 2, cz);
    box(g, 0.6, 0.05, 0.12, mat(C.steel), cx + 0.25, 2.94, cz);
  }

  // ===== Contrast injector (pedestal, operator side, toward head) =====
  {
    const g = item('contrast-injector');
    box(g, 0.45, 0.04, 0.45, mat(C.machineDark), -0.75, 0.02, -0.85);
    cyl(g, 0.035, 0.035, 1.0, mat(C.steel), -0.75, 0.52, -0.85, 8);
    box(g, 0.16, 0.16, 0.32, mat(C.machine), -0.7, 1.08, -0.85);      // head
    cyl(g, 0.04, 0.04, 0.2, leadGlass, -0.62, 1.08, -0.85, 10).rotation.z = Math.PI / 2; // syringe
    box(g, 0.2, 0.14, 0.03, screenMat, -0.75, 1.3, -0.85);            // small display
  }

  // ===== Manifold (on table near access site, operator side) =====
  {
    const g = item('manifold');
    box(g, 0.16, 0.02, 0.3, mat(C.machine), -0.22, 1.06, 0.4);        // board
    cyl(g, 0.014, 0.014, 0.22, mat('#f4f4f4', { transparent: true, opacity: 0.8 }), -0.22, 1.085, 0.4, 8).rotation.x = Math.PI / 2;
    for (let i = 0; i < 3; i++) box(g, 0.05, 0.025, 0.02, mat(C.gownLight), -0.19, 1.09, 0.33 + i * 0.07); // stopcocks
  }

  // ===== Back table (instrument table at foot, draped) =====
  {
    const g = item('back-table');
    const btTop = box(g, 1.2, 0.04, 0.6, mat(C.drape), 0, 0.9, 1.9);
    const btHangA = box(g, 1.22, 0.4, 0.02, mat(C.drapeDark), 0, 0.7, 2.2);
    const btHangB = box(g, 1.22, 0.4, 0.02, mat(C.drapeDark), 0, 0.7, 1.6);
    for (const [x, z] of [[-0.55, 1.65], [0.55, 1.65], [-0.55, 2.15], [0.55, 2.15]]) {
      box(g, 0.03, 0.5, 0.03, mat(C.steel), x, 0.25, z);
    }
    const btTray = box(g, 0.3, 0.05, 0.2, mat(C.steel), -0.3, 0.945, 1.85);           // tray
    const btKit = box(g, 0.2, 0.08, 0.12, mat('#e8e8e8'), 0.25, 0.96, 1.95);          // bowl/kit
    stage.backTable = { top: btTop, hangs: [btHangA, btHangB], laidOut: [btTray, btKit], drapeMat: mat(C.drape), bareMat: mat(C.steel) };
  }

  // ===== OCT / imaging console (mobile cart) =====
  {
    const g = item('oct-console');
    const x = 1.6, z = 2.6;
    box(g, 0.55, 0.9, 0.5, mat(C.machine), x, 0.55, z);
    box(g, 0.6, 0.08, 0.55, mat(C.machineDark), x, 0.08, z);
    cyl(g, 0.03, 0.03, 0.4, mat(C.steel), x, 1.2, z, 8);
    const scr = box(g, 0.5, 0.34, 0.04, screenMat, x, 1.5, z);
    scr.rotation.y = Math.atan2(-x, -z + 0.3); // turn toward table
    box(g, 0.4, 0.03, 0.25, mat(C.charcoal), x, 1.02, z - 0.1);
  }

  // ===== Haemodynamic monitoring system (head-end left corner) =====
  {
    const g = item('hemodynamic-system');
    const x = 2.8, z = -3.3;
    box(g, 1.3, 0.04, 0.7, mat(C.desk), x, 0.75, z);
    box(g, 1.3, 0.73, 0.04, mat(C.desk), x, 0.37, z - 0.33);
    box(g, 0.45, 0.6, 0.6, mat(C.charcoal), x + 0.35, 0.3, z);          // rack
    box(g, 0.55, 0.36, 0.04, screenMat, x - 0.3, 1.0, z - 0.2);
    box(g, 0.55, 0.36, 0.04, screenMat, x + 0.3, 1.0, z - 0.2);
    box(g, 0.4, 0.02, 0.15, mat(C.machineDark), x, 0.78, z + 0.1);     // keyboard
  }

  // ===== Crash cart (dark grey, orange stripe; no red) =====
  {
    const g = item('crash-cart');
    const x = -3.15, z = 2.2;
    box(g, 0.5, 0.95, 0.75, mat(C.charcoal), x, 0.55, z);
    box(g, 0.51, 0.08, 0.76, mat(C.orange), x, 0.75, z);
    for (let i = 0; i < 3; i++) box(g, 0.01, 0.02, 0.6, mat(C.steel), x + 0.255, 0.3 + i * 0.15, z);
    box(g, 0.4, 0.15, 0.3, mat(C.machine), x, 1.1, z - 0.1);            // defibrillator
    box(g, 0.01, 0.1, 0.18, screenMat, x + 0.2, 1.11, z - 0.1);
  }

  // ===== Anaesthesia/sedation area (head end; no drape screen: cath labs rarely use one) =====
  {
    const g = item('anesthesia-area');
    // anaesthesia cart + monitor pole, head-end patient's right
    const x = -1.05, z = -1.75;
    box(g, 0.6, 1.0, 0.5, mat(C.machine), x, 0.55, z);
    box(g, 0.62, 0.06, 0.52, mat(C.machineDark), x, 0.06, z);
    cyl(g, 0.025, 0.025, 1.0, mat(C.steel), x + 0.2, 1.55, z, 8);
    const mon = box(g, 0.4, 0.3, 0.04, screenMat, x + 0.2, 1.85, z + 0.05);
    mon.rotation.y = 0.6;
    cyl(g, 0.06, 0.06, 0.4, mat(C.gownLight), x - 0.18, 1.25, z, 10);  // gas cylinder/vaporiser
  }

  // ===== Control-room window (x = +3.5 wall) with desk behind =====
  {
    const g = item('control-room-window');
    box(g, 0.03, 1.0, 2.6, leadGlass, 3.5, 1.7, 0.3);
    const fr = mat(C.machineDark);
    box(g, 0.08, 0.05, 2.7, fr, 3.5, 2.2, 0.3);
    box(g, 0.08, 0.05, 2.7, fr, 3.5, 1.2, 0.3);
    box(g, 0.08, 1.0, 0.05, fr, 3.5, 1.7, -1.0);
    box(g, 0.08, 1.0, 0.05, fr, 3.5, 1.7, 1.6);
    // control room behind: floor, back wall, desk, screens
    box(g, 1.4, 0.02, 3.0, mat('#c3c6ca'), 4.25, 0.0, 0.3);
    box(g, 0.1, 3.0, 3.0, mat(C.wallLower), 4.95, 1.5, 0.3);
    box(g, 0.6, 0.04, 2.4, mat(C.desk), 4.0, 0.95, 0.3);
    box(g, 0.04, 0.35, 0.55, screenMat, 4.15, 1.2, -0.3);
    box(g, 0.04, 0.35, 0.55, screenMat, 4.15, 1.2, 0.35);
    box(g, 0.04, 0.35, 0.55, screenMat, 4.15, 1.2, 1.0);
  }

  // ===== Lead apron rack (-X wall) =====
  {
    const g = item('lead-aprons');
    const x = -3.42, z = -2.6;
    box(g, 0.1, 0.05, 1.3, mat(C.steel), x, 1.75, z);
    const cols = [C.gown, C.scrubs, C.purple, C.orange];
    cols.forEach((col, i) => {
      box(g, 0.05, 0.75, 0.24, mat(col), x + 0.06, 1.33, z - 0.45 + i * 0.3);
    });
  }

  // ===== People (not tappable) =====
  const peopleGroup = new THREE.Group();
  peopleGroup.name = 'people';
  group.add(peopleGroup);
  const bodyGeo = new THREE.CapsuleGeometry(0.19, 0.95, 4, 10);
  const headGeo = new THREE.SphereGeometry(0.11, 12, 8);
  function figure(x, z, bodyColor, capColor) {
    const f = new THREE.Group();
    f.position.set(x, 0, z);
    const b = new THREE.Mesh(bodyGeo, mat(bodyColor));
    b.position.y = 0.19 + 0.95 / 2 + 0.1; // feet ~0.1 above floor, top ~1.43
    f.add(b);
    const h = new THREE.Mesh(headGeo, mat(C.skin));
    h.position.y = 1.56;
    f.add(h);
    const cap = new THREE.Mesh(headGeo, mat(capColor));
    cap.position.y = 1.6;
    cap.scale.set(1.14, 0.78, 1.14);
    f.add(cap);
    peopleGroup.add(f);
    return f;
  }
  const people = [];
  stage.figures = {};
  function person(id, role, x, z, sterile, bodyColor, capColor) {
    stage.figures[id] = figure(x, z, bodyColor, capColor);
    people.push({ id, role, position: new THREE.Vector3(x, 0, z), sterile });
  }
  person('operator', 'Operator (interventional cardiologist)', -0.75, 0.2, true, C.gown, C.gownLight);
  person('scrub', 'Scrub nurse/technologist', -0.75, 0.85, true, C.gown, C.gownLight);
  person('circulator', 'Circulating nurse', 1.0, 1.9, false, C.scrubs, C.scrubs);
  person('recorder', 'Monitoring/recording technologist', 2.6, -2.6, false, C.scrubs, C.scrubs);
  // Observer: position only, no figure (the camera is the observer).
  people.push({ id: 'observer', role: 'Observer (you)', position: new THREE.Vector3(1.9, 0, 2.4), sterile: false, marker: true });

  // ===== Procedure devices (schematic; drawn just above the drape so they can be seen) =====
  {
    const dev = new THREE.Group(); dev.name = 'devices'; group.add(dev);
    const DEV = mat('#CC79A7');          // reddish purple: devices
    const WIRE = mat('#f4f4f4');
    const groin = new THREE.Vector3(-0.09, 1.27, 0.3);
    const heart = new THREE.Vector3(0.03, 1.3, -0.45);
    const mk = (name, ...objs) => { const g = new THREE.Group(); g.name = name; objs.forEach(o => g.add(o)); g.visible = false; dev.add(g); return g; };
    const tube = (pts, r, m) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 6), m);
    // sheath: short tube entering the groin, hub and side arm
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), DEV);
    sh.position.set(-0.09, 1.3, 0.38); sh.rotation.x = -1.1;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.05, 10), DEV);
    hub.position.set(-0.09, 1.34, 0.45); hub.rotation.x = -1.1;
    const arm = tube([new THREE.Vector3(-0.09, 1.34, 0.45), new THREE.Vector3(-0.2, 1.3, 0.55), new THREE.Vector3(-0.22, 1.27, 0.7)], 0.005, DEV);
    // catheter path: groin, up the aorta, over the arch to the coronary origin
    const path = [groin, new THREE.Vector3(-0.04, 1.29, 0.0), new THREE.Vector3(0.0, 1.3, -0.4), new THREE.Vector3(0.05, 1.31, -0.62),
      new THREE.Vector3(0.1, 1.3, -0.52), heart];
    const cath = tube(path, 0.007, DEV);
    const ext = tube([new THREE.Vector3(-0.09, 1.34, 0.45), new THREE.Vector3(-0.15, 1.2, 0.5), new THREE.Vector3(-0.22, 1.09, 0.42)], 0.006, DEV); // to manifold
    const guide = tube(path, 0.011, DEV);
    const wire = tube([new THREE.Vector3(-0.09, 1.34, 0.45), ...path, new THREE.Vector3(0.0, 1.3, -0.37)], 0.003, WIRE);
    const cwireCurve = new THREE.CatmullRomCurve3([heart, new THREE.Vector3(-0.02, 1.3, -0.38), new THREE.Vector3(-0.08, 1.29, -0.3), new THREE.Vector3(-0.1, 1.28, -0.2)]);
    const cwire = new THREE.Mesh(new THREE.TubeGeometry(cwireCurve, 40, 0.003, 6), WIRE);
    // balloon and stent ride on the coronary wire: centre on the curve, long axis along its tangent
    const onWire = (mesh, t) => {
      mesh.position.copy(cwireCurve.getPointAt(t));
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), cwireCurve.getTangentAt(t));
    };
    const balloon = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.05, 4, 10), mat(C.orange));
    onWire(balloon, 0.45);
    const stent = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.065, 10, 3, true), new THREE.MeshLambertMaterial({ color: C.steel, wireframe: true }));
    onWire(stent, 0.45);
    const oct = tube([heart, new THREE.Vector3(-0.03, 1.3, -0.37), new THREE.Vector3(-0.08, 1.29, -0.29)], 0.006, mat(C.gownLight));
    // Closure device: the same model as its close-up, about 18 cm long, entering along the sheath's line.
    // Its +Y axis points into the body; the plug sits at the skin, the handle angles out toward the feet.
    const plug = new THREE.Group();
    const parts = closureParts(); parts.position.y = -3.9; plug.add(parts);
    plug.scale.setScalar(0.18 / 4.3);
    plug.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -0.45, -0.89).normalize());
    plug.position.copy(groin).add(new THREE.Vector3(0, 0.02, 0.02));
    stage.devices = {
      sheath: mk('sheath', sh, hub, arm), wire: mk('wire', wire), 'diag-catheter': mk('diag-catheter', cath, ext.clone()),
      'guide-catheter': mk('guide-catheter', guide, ext), 'coronary-wire': mk('coronary-wire', cwire),
      balloon: mk('balloon', balloon), stent: mk('stent', stent), oct: mk('oct', oct), closure: mk('closure', plug),
    };
    stage.anchors = {
      door: new THREE.Vector3(-1.8, 2.3, 3.7), table: new THREE.Vector3(0, 1.5, 0), groin: groin.clone().setY(1.45),
      heart: heart.clone().setY(1.5), 'back-table': new THREE.Vector3(0, 1.3, 1.9), injector: new THREE.Vector3(-0.7, 1.5, -0.85),
      'c-arm': new THREE.Vector3(0, 1.9, -0.35), 'oct-console': new THREE.Vector3(1.6, 1.85, 2.6), monitors: new THREE.Vector3(0.85, 2.45, -0.3),
    };
    stage.doorway = new THREE.Vector3(-1.8, 0, 3.4);
  }

  // ===== Tag tappable meshes =====
  for (const { id, object } of items) {
    object.userData.cardId = id;
    object.traverse((o) => { o.userData.cardId = id; });
  }

  // ===== Shield boxes (world space) =====
  cArm.setAngles(0, 0);
  group.updateMatrixWorld(true);
  const shields = [
    { id: 'ceiling-shield', box: new THREE.Box3().setFromObject(ceilingPanel) },
    { id: 'table-shield', box: new THREE.Box3().setFromObject(skirtPanel) },
  ];

  return { group, items, cArm, isocentre, shields, people, stage };
}
