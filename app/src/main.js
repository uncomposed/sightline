import * as THREE from 'three';
import { createLook } from './look.js';

const BUILD = 'mvp-2 states · 2026-11-29';
const $ = id => document.getElementById(id);
const showErr = msg => { const e = $('err'); e.textContent = 'Something broke: ' + msg; e.hidden = false; };
window.addEventListener('error', e => showErr(e.message));
window.addEventListener('unhandledrejection', e => showErr(e.reason?.message || String(e.reason)));

// Load content modules defensively so one broken module doesn't blank the page.
async function load(path) { try { return await import(path); } catch (err) { console.error(path, err); showErr(path + ': ' + err.message); return {}; } }
const [{ buildCathLab }, sterileMod, radMod, content, procEngine, femoral] = await Promise.all([
  load('./room/cathlab.js'), load('./layers/sterile.js'), load('./layers/radiation.js'), load('./content/cards.js'),
  load('./procedure/engine.js'), load('./procedure/femoral.js'),
]);
const CARDS = content.CARDS || {};
const LAYER_TEXT = content.LAYER_TEXT || {};
const FIVE_RULES = content.FIVE_RULES || [];

// ---------- renderer, scene, camera ----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#1b2027');
scene.add(new THREE.HemisphereLight(0xf4f7fb, 0x5b6470, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(2.5, 6, 3); scene.add(sun);
const fill = new THREE.DirectionalLight(0xdfe8ff, 0.5); fill.position.set(-3, 4, -2); scene.add(fill);

const camera = new THREE.PerspectiveCamera(65, 1, 0.05, 60);
const look = createLook(camera, canvas);

const room = buildCathLab ? buildCathLab() : null;
if (room) scene.add(room.group);
const iso = room?.isocentre?.clone() || new THREE.Vector3(0, 1.05, -0.35);

let sterile = null, rad = null;
try { if (room && sterileMod.createSterileLayer) { sterile = sterileMod.createSterileLayer(room); scene.add(sterile.group); sterile.setVisible(false); } } catch (e) { showErr('sterile layer: ' + e.message); }
try { if (room && radMod.createRadiationLayer) { rad = radMod.createRadiationLayer(room); scene.add(rad.group); rad.setVisible(false); } } catch (e) { showErr('radiation layer: ' + e.message); }

// ---------- viewpoints ----------
const EYE = 1.65;
const VIEWS = {
  observer: { pos: new THREE.Vector3(0.5, EYE, 3.1), target: iso },
  operator: { pos: new THREE.Vector3(-0.75, 1.7, 0.2), target: new THREE.Vector3(0.6, 1.15, -0.55) },
  top: { pos: new THREE.Vector3(0, 10.5, 0.2), target: new THREE.Vector3(0, 0, 0.2) },
};
let view = 'observer';
function setView(name) {
  view = name;
  ['observer', 'operator', 'top'].forEach(v => $('view-' + v).classList.toggle('on', v === name));
  const v = VIEWS[name];
  camera.position.copy(v.pos);
  if (name === 'top') {
    look.setLocked(true);
    camera.up.set(0, 0, -1); camera.lookAt(v.target); camera.up.set(0, 1, 0);
  } else {
    look.setLocked(false);
    look.lookAt(v.target);
  }
  updateHere();
}

// ---------- resize + loop ----------
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  VIEWS.top.pos.y = w < h ? 12 : 9;
  if (view === 'top') camera.position.y = VIEWS.top.pos.y;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize); resize();
// Hide any figure you are standing inside (operator view, double-tap moves).
const figures = room?.group.getObjectByName('people')?.children ?? [];
function hideFiguresAtCamera() {
  for (const f of figures) f.visible = f.userData.shown !== false && Math.hypot(f.position.x - camera.position.x, f.position.z - camera.position.z) > 0.5;
}
// Labels never look bigger than they would from LABEL_NEAR metres away.
const LABEL_NEAR = 4;
const spritePos = new THREE.Vector3();
function capLabelSize() {
  scene.traverseVisible(o => {
    if (!o.isSprite) return;
    if (!o.userData.baseScale) o.userData.baseScale = o.scale.clone();
    const d = o.getWorldPosition(spritePos).distanceTo(camera.position);
    o.scale.copy(o.userData.baseScale).multiplyScalar(Math.min(1, d / LABEL_NEAR));
  });
}
let lastT = performance.now();
renderer.setAnimationLoop(() => {
  const now = performance.now(); const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  proc?.update(dt); look.update(); hideFiguresAtCamera(); capLabelSize(); renderer.render(scene, camera);
});

// ---------- tap: cards ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tappables = (room?.items || []).map(i => i.object);
function pick(pt) {
  ndc.set((pt.x / window.innerWidth) * 2 - 1, -(pt.y / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(tappables, true);
  for (const h of hits) {
    let o = h.object; while (o && !o.userData.cardId) o = o.parent;
    if (o) return o.userData.cardId;
  }
  return null;
}
function showCard(id) {
  const c = CARDS[id]; if (!c) return;
  $('card-title').textContent = c.title; $('card-what').textContent = c.what; $('card-who').textContent = c.who;
  $('card-see').textContent = c.see; $('card-dont').textContent = c.dont;
  $('card').hidden = false; $('list').hidden = true;
}
look.on('tap', pt => { const id = pick(pt); if (id) showCard(id); else $('card').hidden = true; });
$('card-close').onclick = () => { $('card').hidden = true; };

// ---------- double tap: stand there ----------
const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPt = new THREE.Vector3();
look.on('doubleTap', pt => {
  ndc.set((pt.x / window.innerWidth) * 2 - 1, -(pt.y / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (!ray.ray.intersectPlane(floor, hitPt)) return;
  hitPt.x = THREE.MathUtils.clamp(hitPt.x, -3.2, 3.2); hitPt.z = THREE.MathUtils.clamp(hitPt.z, -3.7, 3.7);
  if (view === 'top') { setView('observer'); }
  camera.position.set(hitPt.x, EYE, hitPt.z);
  $('view-observer').classList.toggle('on', true); $('view-operator').classList.remove('on');
  view = 'observer';
  updateHere(true);
});

// ---------- layers ----------
const layerState = { sterile: false, radiation: false };
const swatchCss = s => s.pattern === 'hatch' ? `repeating-linear-gradient(45deg, ${s.swatch} 0 3px, transparent 3px 6px)`
  : s.pattern === 'dash' ? `repeating-linear-gradient(90deg, ${s.swatch} 0 5px, transparent 5px 8px)`
  : s.pattern === 'dot' ? `radial-gradient(${s.swatch} 30%, transparent 32%) 0 0/5px 5px` : s.swatch;
function showLayerInfo(key) {
  const t = LAYER_TEXT[key] || {}; const layer = key === 'sterile' ? sterile : rad;
  $('layer-title').textContent = t.title || key; $('layer-rule').textContent = t.rule || '';
  $('layer-caption').textContent = t.caption || '';
  const ul = $('layer-legend'); ul.textContent = '';
  (layer?.legend || []).forEach(s => {
    const li = document.createElement('li'); const sw = document.createElement('span'); sw.className = 'sw';
    sw.style.background = swatchCss(s); li.append(sw, document.createTextNode(s.label)); ul.append(li);
  });
  $('layer-info').hidden = false;
}
function setLayer(key, on) {
  layerState[key] = on;
  $(key === 'sterile' ? 'chip-sterile' : 'chip-rad').setAttribute('aria-pressed', String(on));
  if (key === 'sterile') sterile?.setVisible(on);
  if (key === 'radiation') { rad?.setVisible(on && beamOn()); $('rad-panel').hidden = !on; if (on) applyRad(); }
  if (on) showLayerInfo(key); else if (!layerState.sterile && !layerState.radiation) $('layer-info').hidden = true;
  else showLayerInfo(layerState.radiation ? 'radiation' : 'sterile');
  updateHere();
}
$('chip-sterile').onclick = () => setLayer('sterile', !layerState.sterile);
$('chip-rad').onclick = () => setLayer('radiation', !layerState.radiation);
$('layer-close').onclick = () => { $('layer-info').hidden = true; };

// ---------- radiation controls ----------
const radState = { lao: 0, cranial: 0, mode: 'fluoro' };
function applyRad() {
  room?.cArm?.setAngles(radState.lao, radState.cranial);
  $('rad-lao-v').textContent = (radState.lao >= 0 ? 'LAO ' : 'RAO ') + Math.abs(radState.lao) + '°';
  $('rad-cran-v').textContent = (radState.cranial >= 0 ? 'Cran ' : 'Caud ') + Math.abs(radState.cranial) + '°';
  $('rad-lao').value = radState.lao; $('rad-cran').value = radState.cranial;
  try { rad?.update({ ...radState }); } catch (e) { showErr('radiation update: ' + e.message); }
  updateHere();
}
let radPending = false;
const scheduleRad = () => { if (radPending) return; radPending = true; requestAnimationFrame(() => { radPending = false; applyRad(); }); };
$('rad-lao').oninput = e => { radState.lao = +e.target.value; scheduleRad(); };
$('rad-cran').oninput = e => { radState.cranial = +e.target.value; scheduleRad(); };
document.querySelectorAll('.presets button').forEach(b => b.onclick = () => {
  const [l, c] = b.dataset.p.split(',').map(Number); radState.lao = l; radState.cranial = c; applyRad();
});
function setMode(m) { radState.mode = m; $('mode-fluoro').classList.toggle('on', m === 'fluoro'); $('mode-cine').classList.toggle('on', m === 'cine'); applyRad(); }
$('mode-fluoro').onclick = () => setMode('fluoro');
$('mode-cine').onclick = () => setMode('cine');
$('rad-slice').onchange = e => rad?.setSlice?.(e.target.value);

// where you stand, while radiation is on
let hereTimer = null;
function updateHere(flash) {
  const el = $('here');
  if (!layerState.radiation || !rad?.sampleAt || view === 'top') { el.hidden = true; return; }
  if (!beamOn()) { el.textContent = 'X-ray is off in this step'; el.hidden = false; return; }
  const tone = rad.sampleAt(camera.position.x, camera.position.z, 1.2);
  el.textContent = `Where you stand: ${tone} (illustrative)`;
  el.hidden = false;
  if (flash) { clearTimeout(hereTimer); el.style.borderColor = 'var(--orange)'; hereTimer = setTimeout(() => el.style.borderColor = '', 900); }
}

// ---------- motion ----------
let motionOn = false;
function toast(msg, actions = []) {
  const t = $('toast'); t.textContent = ''; const span = document.createElement('span'); span.textContent = msg; t.append(span);
  actions.forEach(([label, fn]) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { t.hidden = true; fn?.(); }; t.append(b); });
  if (!actions.length) { const b = document.createElement('button'); b.textContent = 'OK'; b.onclick = () => t.hidden = true; t.append(b); }
  t.hidden = false;
}
$('btn-motion').onclick = async () => {
  if (view === 'top') setView('observer');
  if (!motionOn) {
    const r = await look.enableGyro();
    if (!r.ok) { toast(r.reason); return; }
    motionOn = true; $('btn-recenter').hidden = false;
  } else {
    look.disableGyro(); motionOn = false; $('btn-recenter').hidden = true;
  }
  $('btn-motion').setAttribute('aria-pressed', String(motionOn));
};
$('btn-recenter').onclick = () => { look.state.mode === 'gyro' && (look.state.vehicleSafe ? look.lookAt(iso) : look.recenter()); };
look.on('vehicle', () => toast('Looks like you are moving in a vehicle. Turn on vehicle-safe motion?', [
  ['Yes', () => { look.setVehicleSafe(true); $('vehicle-safe').checked = true; }], ['No', null]]));
$('vehicle-safe').onchange = e => look.setVehicleSafe(e.target.checked);

// ---------- views, list, info ----------
['observer', 'operator', 'top'].forEach(v => $('view-' + v).onclick = () => setView(v));
const list = $('list-items');
(room?.items || []).forEach(({ id, object }) => {
  const c = CARDS[id]; if (!c) return;
  const li = document.createElement('li'); const b = document.createElement('button'); b.textContent = c.title;
  b.onclick = () => {
    if (view !== 'top') { const box = new THREE.Box3().setFromObject(object); look.lookAt(box.getCenter(new THREE.Vector3())); }
    showCard(id);
  };
  li.append(b); list.append(li);
});
$('btn-list').onclick = () => { $('list').hidden = !$('list').hidden; $('card').hidden = true; };
$('list-close').onclick = () => { $('list').hidden = true; };
$('btn-info').onclick = () => { $('settings').hidden = false; };
$('settings-close').onclick = () => { $('settings').hidden = true; };
$('intro-body').textContent = LAYER_TEXT.intro?.body || 'Orientation only. Your host’s instructions override anything here. Not medical advice and not training to perform any procedure.';
$('about-body').textContent = $('intro-body').textContent;
FIVE_RULES.forEach(r => { const li = document.createElement('li'); li.textContent = r; $('rules').append(li); });
$('build').textContent = BUILD;
$('btn-start').onclick = () => { $('intro').hidden = true; };

// ---------- procedure stepper ----------
let proc = null;
// Beam is on unless a procedure step says it's off (free exploring keeps the old behaviour).
function beamOn() { return !proc?.current || proc.current.beam !== 'off'; }
function renderStep() {
  const s = proc.current, n = proc.states.length, i = proc.index;
  $('step-count').textContent = `${i + 1}/${n}`;
  $('step-title').textContent = s.title; $('step-short').textContent = s.short;
  const b = $('step-beam'); b.hidden = s.beam === 'off'; b.textContent = s.beam === 'cine' ? 'Cine' : 'Fluoro'; b.classList.toggle('cine', s.beam === 'cine');
  $('step-prev').disabled = i === 0; $('step-next').disabled = i === n - 1;
  $('step-sheet-title').textContent = `${i + 1}. ${s.title}`;
  $('step-happening').textContent = s.happening; $('step-where').textContent = s.whereToBe;
  const ul = $('step-who'); ul.textContent = '';
  (s.who || []).forEach(w => { const li = document.createElement('li'); const r = document.createElement('b'); r.textContent = w.role + ': '; li.append(r, document.createTextNode(w.does)); ul.append(li); });
  $('step-xray').textContent = s.beam === 'off' ? 'Off.' : s.beam === 'cine' ? 'On: cine (recording). More scatter than fluoro.' : 'On: fluoro (live view).';
  $('step-note').textContent = femoral.PROCEDURE.note || '';
  rad?.setVisible(layerState.radiation && beamOn());
  updateHere();
}
if (procEngine.createProcedure && femoral.PROCEDURE && room?.stage) {
  try {
    proc = procEngine.createProcedure({
      room, sterile, scene, procedure: femoral.PROCEDURE,
      onApplied: (s, c) => { // C-arm finished moving: sync the radiation controls to it
        if (!c.park) { radState.lao = Math.round(c.lao); radState.cranial = Math.round(c.cran); }
        if (s.beam !== 'off') setMode(s.beam === 'cine' ? 'cine' : 'fluoro'); else applyRad();
      },
    });
    proc.go(0, false);
    $('stepper').hidden = false;
    renderStep();
    const step = d => { if (d > 0) proc.next(); else proc.prev(); renderStep(); };
    $('step-prev').onclick = () => step(-1);
    $('step-next').onclick = () => step(1);
    $('step-mid').onclick = () => { $('step-sheet').hidden = !$('step-sheet').hidden; $('card').hidden = true; $('list').hidden = true; };
    $('step-close').onclick = () => { $('step-sheet').hidden = true; };
  } catch (e) { showErr('procedure: ' + e.message); }
}

setView('observer');
if (rad) applyRad();
window.__sightline = { scene, camera, room, rad, sterile, look, renderer, proc }; // for debugging
