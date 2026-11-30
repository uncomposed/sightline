import * as THREE from 'three';
import { createLook } from './look.js';

const BUILD = 'mvp-4 feedback · 2026-11-29';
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
// Optional extras: missing ones just mean fewer details on cards.
async function optional(path) { try { return await import(path); } catch (err) { console.warn('optional', path, err.message); return {}; } }
const [devCards, linksMod, closeupMod, viewerMod] = await Promise.all([
  optional('./content/device-cards.js'), optional('./content/links.js'), optional('./devices/closeups.js'), optional('./devices/viewer.js'),
]);
const statusMod = await optional('./procedure/femoral-status.js');
const outlineMod = await optional('./layers/outline.js');
const STATUS = statusMod.STATUS || {}, SEDATION = statusMod.SEDATION || {};
const meter = lvl => lvl < 0 ? '' : '●'.repeat(lvl + 1) + '○'.repeat(3 - lvl);
const PEOPLE_CARDS = devCards.PEOPLE_CARDS || {};
const CARDS = { ...(content.CARDS || {}), ...(devCards.DEVICE_CARDS || {}), ...PEOPLE_CARDS };
const LINKS = linksMod.LINKS || {};
const CLOSEUPS = closeupMod.CLOSEUPS || {};
const TOOL_IDS = ['micropuncture', 'sheath', 'wire', 'diag-catheter', 'guide-catheter', 'coronary-wire', 'balloon', 'inflation-device', 'stent', 'oct', 'closure'];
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
  proc?.update(dt); privacy?.update(); look.update(); hideFiguresAtCamera(); capLabelSize(); renderer.render(scene, camera);
});

// ---------- tap: cards ----------
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const tappables = (room?.items || []).map(i => i.object);
// Procedure devices and the patient are tappable too.
for (const [id, g] of Object.entries(room?.stage?.devices || {})) { g.traverse(o => { o.userData.cardId = id; }); tappables.push(g); }
// Staff figures: tap to see their role and what they're doing in this step.
for (const [id, f] of Object.entries(room?.stage?.figures || {})) {
  if (!PEOPLE_CARDS[id]) continue;
  f.traverse(o => { o.userData.cardId = id; }); tappables.push(f);
}
for (const k of ['body', 'head', 'hair', 'sheet', 'hangR', 'hangL', 'window', 'prepR', 'prepL']) { const m = room?.stage?.patient?.[k]; if (m) m.userData.cardId = 'patient'; }
function pick(pt) {
  ndc.set((pt.x / window.innerWidth) * 2 - 1, -(pt.y / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(tappables, true);
  for (const h of hits) {
    if (!h.object.visible || !isShown(h.object)) continue;
    let o = h.object; while (o && !o.userData.cardId) o = o.parent;
    if (o) return o.userData.cardId;
  }
  return null;
}
function isShown(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
let viewer = null, openCardId = null;
// "Right now" box: what this patient or machine is doing in the current procedure step.
function renderNow(id) {
  const s = proc?.current, st = s && STATUS[s.id];
  const isPatient = id === 'patient' || id === 'patient-table';
  const person = PEOPLE_CARDS[id];
  let text = null;
  if (person && s) text = personNow(id, s);
  else if (st) text = isPatient ? st.patient : st.equipment?.[id] || null;
  $('card-now').hidden = !text;
  if (text) {
    $('card-now-step').textContent = `Right now · step ${proc.index + 1}: ${s.title}`;
    $('card-now-text').textContent = text;
    const lvl = SEDATION[st.sedation]?.level ?? -1;
    $('card-now-meter').hidden = !isPatient || !!person || lvl < 0; $('card-now-meter').textContent = meter(lvl);
    $('card-now-meter').setAttribute('aria-label', 'Sedation level ' + (lvl + 1) + ' of 4');
  }
  // patient: timeline of every step, tap to jump there
  const tl = $('card-timeline'); tl.textContent = '';
  $('card-timeline-wrap').hidden = !((id === 'patient' || person) && proc);
  if (person && proc) {
    proc.states.forEach((x, i) => {
      const li = document.createElement('li'); if (i === proc.index) li.className = 'cur';
      const b = document.createElement('button');
      const n = document.createElement('span'); n.className = 'n'; const ns = document.createElement('span'); ns.textContent = i + 1; n.append(ns);
      const t = document.createElement('span'); t.textContent = x.title;
      const l = document.createElement('span'); l.className = 'lvl'; l.textContent = personTag(id, x);
      b.append(n, t, l); b.onclick = () => { proc.go(i); renderStep(); };
      li.append(b); tl.append(li);
    });
    $('card-ga').textContent = '';
  }
  if (id === 'patient' && proc) {
    proc.states.forEach((x, i) => {
      const li = document.createElement('li'); if (i === proc.index) li.className = 'cur';
      const b = document.createElement('button');
      const n = document.createElement('span'); n.className = 'n'; const ns = document.createElement('span'); ns.textContent = i + 1; n.append(ns);
      const t = document.createElement('span'); t.textContent = x.title;
      const l = document.createElement('span'); l.className = 'lvl'; const sd = SEDATION[STATUS[x.id]?.sedation];
      l.textContent = sd ? `${sd.label} ${meter(sd.level)}` : '';
      b.append(n, t, l); b.onclick = () => { proc.go(i); renderStep(); };
      li.append(b); tl.append(li);
    });
    $('card-ga').textContent = statusMod.GA_NOTE || '';
  }
}
// What a staff member is doing in step s, from the step's `who` list.
function personNow(id, s) {
  const role = PEOPLE_CARDS[id].role;
  if ((id === 'operator' || id === 'scrub') && s.staff?.[id] !== 'gowned') {
    const w = s.who?.find(x => x.role === role);
    return w ? w.does : 'Not gowned yet; usually scrubbing in or getting ready outside the sterile area.';
  }
  const w = s.who?.find(x => x.role === role);
  return w ? w.does : 'No special task in this step; watching and ready to help.';
}
function personTag(id, s) {
  if (id === 'operator' || id === 'scrub') return s.staff?.[id] === 'gowned' ? 'Gowned' : 'Not gowned';
  return s.who?.some(x => x.role === PEOPLE_CARDS[id].role) ? 'Task' : 'Watching';
}
function showCard(id) {
  const c = CARDS[id]; if (!c) return;
  openCardId = id; renderNow(id);
  $('card-title').textContent = c.title; $('card-what').textContent = c.what; $('card-who').textContent = c.who;
  $('card-see').textContent = c.see; $('card-dont').textContent = c.dont;
  $('card').hidden = false; $('list').hidden = true; $('step-sheet').hidden = true;
  $('card').scrollTop = 0;
  // close-up
  const cu = CLOSEUPS[id];
  $('card-closeup').hidden = !cu;
  if (cu && viewerMod.createCloseupViewer) {
    try {
      viewer ??= viewerMod.createCloseupViewer($('closeup-canvas'));
      viewer.show(cu.build); $('closeup-size').textContent = [cu.size, 'Drag to turn.'].filter(Boolean).join(' · ');
    } catch (e) { console.error(e); $('card-closeup').hidden = true; }
  } else viewer?.hide();
  // parts
  const parts = cu?.parts || []; $('card-parts-wrap').hidden = !parts.length;
  const pl = $('card-parts'); pl.textContent = '';
  parts.forEach(p => { const li = document.createElement('li'); const b = document.createElement('b'); b.textContent = p.name + ': '; li.append(b, document.createTextNode(p.note)); pl.append(li); });
  // links
  const links = (LINKS[id] || []).filter(l => /^https:\/\//.test(l.url));
  $('card-links-wrap').hidden = !links.length;
  const ll = $('card-links'); ll.textContent = '';
  links.forEach(l => {
    const li = document.createElement('li'); const a = document.createElement('a');
    a.href = l.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    const t = document.createElement('span'); t.textContent = l.label;
    const src = document.createElement('span'); src.className = 'src'; src.textContent = l.source;
    a.append(t, src); li.append(a); ll.append(li);
  });
}
look.on('tap', pt => { const id = pick(pt); if (id) showCard(id); else { $('card').hidden = true; viewer?.hide(); } });
$('card-close').onclick = () => { $('card').hidden = true; openCardId = null; viewer?.hide(); };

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

// ---------- views (one overlay at a time, chosen with the view switcher) ----------
const layerState = { sterile: false, radiation: false };
// Equipment view: outline everything you can tap. Privacy view: outline what shows or holds patient information.
let equip = null, privacy = null;
try {
  if (outlineMod.outlineObjects) {
    equip = outlineMod.outlineObjects(tappables, '#56B4E9');
    const st = room?.stage || {}, byId = id => room?.items.find(i => i.id === id)?.object;
    const pat = st.patient || {};
    const privTargets = [byId('monitor-bank'), byId('hemodynamic-system'), byId('control-room-window'), pat.body, pat.head, pat.hair, pat.sheet].filter(Boolean);
    const lines = outlineMod.outlineObjects(privTargets, '#D55E00', { threshold: 30 });
    const VERM = '#D55E00';
    const tags = [
      ['Screens show patient details', new THREE.Vector3(0.85, 2.6, -0.3)],
      ['Patient record', new THREE.Vector3(2.8, 1.5, -3.3)],
      ['Records and images', new THREE.Vector3(3.5, 2.45, 0.3)],
      ['No photos or recordings', (st.anchors?.door || new THREE.Vector3(-1.8, 2.3, 3.7)).clone()],
    ].map(([t, at]) => { const s = outlineMod.tagSprite(t, VERM); s.position.copy(at); s.visible = false; scene.add(s); return s; });
    const patTag = outlineMod.tagSprite('Patient: keep covered', VERM); patTag.position.set(0.3, 1.8, 0.15); patTag.visible = false; scene.add(patTag);
    let on = false;
    privacy = {
      setVisible(v) { on = !!v; lines.setVisible(on); tags.forEach(s => { s.visible = on; }); this.update(); },
      update() { patTag.visible = on && pat.body?.visible !== false; },
      legend: [{ label: 'Outlined: the patient, and anything showing their information', swatch: VERM }],
    };
    equip.legend = [{ label: 'Outlined: tap it for a card', swatch: '#56B4E9' }];
  }
} catch (e) { showErr('outline views: ' + e.message); }

const VIEW_DEFS = [
  { key: 'room', name: 'Room', swatch: 'sw-room', note: 'Just the room, no overlay.' },
  { key: 'equipment', name: 'Equipment', swatch: 'sw-equip', note: 'Outlines everything you can tap.', layer: () => equip },
  { key: 'sterile', name: 'Sterile field', swatch: 'sw-sterile', note: 'What is sterile and how far to keep away.', layer: () => sterile },
  { key: 'radiation', name: 'Radiation', swatch: 'sw-rad', note: 'Illustrative scatter when the x-ray is on.', layer: () => rad },
  { key: 'privacy', name: 'Privacy', swatch: 'sw-privacy', note: 'Patient information and what stays in the room.', layer: () => privacy },
].filter(v => v.key === 'room' || v.layer());
let viewIdx = 0;

const swatchCss = s => s.pattern === 'hatch' ? `repeating-linear-gradient(45deg, ${s.swatch} 0 3px, transparent 3px 6px)`
  : s.pattern === 'dash' ? `repeating-linear-gradient(90deg, ${s.swatch} 0 5px, transparent 5px 8px)`
  : s.pattern === 'dot' ? `radial-gradient(${s.swatch} 30%, transparent 32%) 0 0/5px 5px` : s.swatch;
function showLayerInfo(key) {
  const t = LAYER_TEXT[key] || {}; const layer = VIEW_DEFS.find(v => v.key === key)?.layer?.();
  $('layer-title').textContent = t.title || key; $('layer-rule').textContent = t.rule || '';
  $('layer-caption').textContent = t.caption || '';
  const ul = $('layer-legend'); ul.textContent = '';
  (layer?.legend || []).forEach(s => {
    const li = document.createElement('li'); const sw = document.createElement('span'); sw.className = 'sw';
    sw.style.background = swatchCss(s); li.append(sw, document.createTextNode(s.label)); ul.append(li);
  });
  $('layer-info').hidden = false;
}
function setOverlay(i) {
  viewIdx = (i + VIEW_DEFS.length) % VIEW_DEFS.length;
  const key = VIEW_DEFS[viewIdx].key;
  layerState.sterile = key === 'sterile'; layerState.radiation = key === 'radiation';
  sterile?.setVisible(layerState.sterile);
  rad?.setVisible(layerState.radiation && beamOn()); $('rad-panel').hidden = !layerState.radiation;
  if (layerState.radiation) applyRad();
  equip?.setVisible(key === 'equipment'); privacy?.setVisible(key === 'privacy');
  if (key === 'room') $('layer-info').hidden = true; else showLayerInfo(key);
  renderSwitcher();
// Panels that sit above the dock follow its real height.
{ const dock = document.querySelector('.dock'); const setH = () => document.documentElement.style.setProperty('--dock-h', dock.offsetHeight + 'px');
  new ResizeObserver(setH).observe(dock); setH(); }
  updateHere();
}
function renderSwitcher() {
  const cur = VIEW_DEFS[viewIdx], nxt = VIEW_DEFS[(viewIdx + 1) % VIEW_DEFS.length];
  $('vs-sw').className = 'sw ' + cur.swatch;
  $('vs-cur').textContent = cur.name; $('vs-next').textContent = nxt.name;
  $('vs-count').textContent = `${viewIdx + 1}/${VIEW_DEFS.length}`;
  $('vs-main').setAttribute('aria-label', `View: ${cur.name}. Tap for ${nxt.name}. Swipe sideways to flip through views.`);
  const list = $('vs-list'); list.textContent = '';
  VIEW_DEFS.forEach((v, j) => {
    const b = document.createElement('button'); b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(j === viewIdx));
    const sw = document.createElement('span'); sw.className = 'sw ' + v.swatch;
    const tx = document.createElement('span'); tx.className = 'vs-item';
    const nm = document.createElement('strong'); nm.textContent = v.name;
    const nt = document.createElement('span'); nt.textContent = v.note; tx.append(nm, nt);
    b.append(sw, tx); b.onclick = () => { setOverlay(j); closeViewList(); }; list.append(b);
  });
}
function closeViewList() { $('vs-list').hidden = true; $('vs-menu').setAttribute('aria-expanded', 'false'); }
$('vs-menu').onclick = () => { const open = $('vs-list').hidden; $('vs-list').hidden = !open; $('vs-menu').setAttribute('aria-expanded', String(open)); };
// Tap: next view. Swipe sideways: flip through views live (a preview you keep by letting go).
{
  const el = $('vs-main'); let x0 = null, moved = false;
  el.addEventListener('pointerdown', e => { x0 = e.clientX; moved = false; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => {
    if (x0 === null) return; const dx = e.clientX - x0;
    if (Math.abs(dx) > 44) { setOverlay(viewIdx + (dx < 0 ? 1 : -1)); x0 = e.clientX; moved = true; }
  });
  const end = () => { x0 = null; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('click', () => { if (moved) { moved = false; return; } setOverlay(viewIdx + 1); });
  el.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { setOverlay(viewIdx + 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { setOverlay(viewIdx - 1); e.preventDefault(); }
  });
}
$('layer-close').onclick = () => { $('layer-info').hidden = true; };
renderSwitcher();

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
TOOL_IDS.filter(id => CARDS[id]).forEach(id => {
  const li = document.createElement('li'); const b = document.createElement('button'); b.textContent = CARDS[id].title;
  b.onclick = () => showCard(id); li.append(b); $('list-tools').append(li);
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

// Feedback opens a GitHub issue form with where you are filled in.
// A preview build (under /pr-preview/pr-N/) says which PR it came from.
function feedbackUrl() {
  const where = [];
  if (proc?.current) where.push(`Step ${proc.index + 1}: ${proc.current.title}`);
  where.push(`${VIEW_DEFS[viewIdx]?.name || 'Room'} view`);
  if (openCardId && !$('card').hidden) where.push(`card: ${$('card-title').textContent}`);
  const pr = location.pathname.match(/pr-preview\/pr-(\d+)/);
  const build = BUILD + (pr ? ` · preview of PR #${pr[1]}` : '');
  const q = new URLSearchParams({ template: '1-feedback.yml', where: where.join(' · '), build });
  return `https://github.com/uncomposed/sightline/issues/new?${q}`;
}
$('btn-feedback').addEventListener('click', e => { e.currentTarget.href = feedbackUrl(); });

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
  // all steps, tap to jump (same list style as the patient timeline)
  const all = $('step-all'); all.textContent = '';
  proc.states.forEach((x, j) => {
    const li = document.createElement('li'); if (j === i) li.className = 'cur';
    const b = document.createElement('button');
    const nn = document.createElement('span'); nn.className = 'n'; const ns = document.createElement('span'); ns.textContent = j + 1; nn.append(ns);
    const t = document.createElement('span'); t.textContent = x.title;
    const l = document.createElement('span');
    if (x.beam !== 'off') { l.className = 'lvl beam' + (x.beam === 'cine' ? ' cine' : ''); l.textContent = x.beam === 'cine' ? 'Cine' : 'Fluoro'; }
    b.append(nn, t, l); b.onclick = () => { proc.go(j); renderStep(); $('step-sheet').scrollTop = 0; };
    li.append(b); all.append(li);
  });
  const tc = $('step-tools'); tc.textContent = '';
  const tools = (s.devices || []).filter(d => CARDS[d]);
  $('step-tools-h').hidden = !tools.length; tc.hidden = !tools.length;
  tools.forEach(d => { const b = document.createElement('button'); b.textContent = CARDS[d].title; b.onclick = () => showCard(d); tc.append(b); });
  rad?.setVisible(layerState.radiation && beamOn());
  updateHere();
  if (openCardId && !$('card').hidden) renderNow(openCardId);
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
    $('step-jump').onclick = () => $('step-all-h').scrollIntoView({ behavior: 'smooth' });
    $('card-now-open').onclick = () => { $('card').hidden = true; viewer?.hide(); openCardId = null; $('step-sheet').hidden = false; $('step-sheet').scrollTop = 0; };
  } catch (e) { showErr('procedure: ' + e.message); }
}

setView('observer');
if (rad) applyRad();
window.__sightline = { scene, camera, room, rad, sterile, look, renderer, proc }; // for debugging
