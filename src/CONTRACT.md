# Module contract (MVP, cath lab)

Plain ES modules, no build. `import * as THREE from 'three'` resolves via the import map in index.html to three@0.170.0.

## Coordinates
- Metres. Y up. Floor at y=0. Origin = floor point under the table centre.
- Table long axis = Z. Patient supine, HEAD toward -Z, FEET toward +Z.
- Patient's RIGHT = -X, patient's LEFT = +X.
- Table top y = 0.95. Table top spans x in [-0.3, 0.3], z in [-1.2, 1.0].
- Isocentre (heart) = (0, 1.05, -0.35).
- Room: x in [-3.5, 3.5], z in [-4, 4], ceiling y = 3.0.
- Operator stands at patient's right, x = -0.75, z = 0.2 (femoral/radial access). Scrub beside, x = -0.75, z = 0.85.
- Monitor bank: ceiling-mounted across from operator, around x = +0.9, z = -0.3, y = 1.9, facing -X.
- Ceiling shield: hangs between patient and operator's upper body, around x = -0.45, z = -0.05.
- Table-side lower shield (skirt): along x = -0.33 from z = -0.6 to 0.6, y 0.1 to 0.9.
- Back (instrument) table: foot of the bed, centre (0, 0.9, 1.9), 1.2 x 0.6 m.
- Observer default eye: (1.9, 1.65, 2.4), looking at the table.

## C-arm angles
- `lao` degrees: +ve = LAO (detector swings toward patient's LEFT, +X), -ve = RAO. Range -60..+60.
- `cranial` degrees: +ve = CRANIAL (detector tilts toward the HEAD, -Z), -ve = CAUDAL. Range -40..+40.
- At 0/0 (AP): tube directly under isocentre (y ~ 0.35), detector above (y ~ 1.6).

## src/room/cathlab.js  (owner: room agent)
export function buildCathLab() -> {
  group: THREE.Group,                       // everything, add to scene
  items: Array<{ id: string, object: THREE.Object3D }>,  // tappable; set object.userData.cardId = id on every mesh under it
  cArm: {
    setAngles(lao, cranial),                // moves the C-arm model
    getTubePosition(target: THREE.Vector3), // world position of x-ray focal spot
    getDetectorPosition(target: THREE.Vector3),
  },
  isocentre: THREE.Vector3,
  shields: Array<{ id: 'ceiling-shield'|'table-shield', box: THREE.Box3 }>,  // world-space boxes for occlusion
  people: Array<{ id, role, position: THREE.Vector3, sterile: boolean }>,   // operator, scrub, circulator, anesthesia/monitor, observer marker
}

## src/content/cards.js  (owner: sterile agent)
export const CARDS = { [id]: { title, what, who, see, dont } }   // ids match room items
export const LAYER_TEXT = { sterile: {title, rule, caption}, radiation: {title, rule, caption} }

## src/layers/sterile.js  (owner: sterile agent)
export function createSterileLayer(room) -> { group, setVisible(bool), legend: Array<{label, swatch: css color, pattern: 'hatch'|'solid'|'dash'}> }

## src/layers/radiation.js  (owner: radiation agent)
export function createRadiationLayer(room) -> {
  group, setVisible(bool),
  update({ lao, cranial, mode: 'fluoro'|'cine' }),   // main.js calls this after room.cArm.setAngles
  sampleAt(x, z, y) -> 'lower'|'medium'|'higher',    // for a "stand here" marker
  legend: Array<{label, swatch, pattern}>,
}

## Rules for all content
- No dose numbers anywhere. Never call a place "safe". Radiation drawn as "Illustrative".
- Colour-blind safe: Okabe-Ito palette, never red vs green alone; patterns/labels back up colour.
  Blue #0072B2, Sky #56B4E9, Orange #E69F00, Vermillion #D55E00, Yellow #F0E442, Bluish green #009E73, Reddish purple #CC79A7.
- Keep geometry low-poly: whole room < 60k triangles, < 150 draw calls. Use MeshStandardMaterial / MeshLambertMaterial, no textures except tiny CanvasTexture patterns.
