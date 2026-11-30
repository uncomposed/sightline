// Procedure states: frozen scenes with short transitions between them.
// A state is plain data (see femoral.js). This module turns it into what the room shows.
import * as THREE from 'three';

const ease = t => t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;

function makeLabel(text) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const font = '600 44px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 48, h = 76;
  c.width = w; c.height = h;
  ctx.font = font;
  ctx.fillStyle = 'rgba(20,20,20,0.85)'; ctx.strokeStyle = '#CC79A7'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.roundRect(3, 3, w - 6, h - 6, 16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(text, 24, h / 2 + 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true }));
  const H = 0.16; s.scale.set(H * w / h, H, 1); s.renderOrder = 12;
  return s;
}

export function createProcedure({ room, sterile, procedure, scene, onApplied }) {
  const st = room.stage;
  const states = procedure.states;
  const home = Object.fromEntries(room.people.map(p => [p.id, p.position.clone()]));
  const cur = { lao: 0, cran: 0, park: 0 };
  const tweens = [];
  let index = -1;
  let label = null;

  const show = (o, v) => { if (o) o.visible = v; };

  function applyPatient(mode) {
    const p = st.patient; const present = mode !== 'none';
    [p.body, p.head, p.hair].forEach(o => show(o, present));
    p.body.material = mode === 'draped' ? p.drapeMat : p.gownMat;
    [p.sheet, p.hangR, p.hangL, p.window].forEach(o => show(o, mode === 'draped'));
    [p.prepR, p.prepL].forEach(o => show(o, mode === 'prepped'));
  }
  function applyBackTable(mode) {
    const b = st.backTable; const draped = mode === 'draped';
    b.top.material = draped ? b.drapeMat : b.bareMat;
    b.hangs.forEach(o => show(o, draped));
    b.laidOut.forEach(o => show(o, draped));
  }
  // Figures use userData.shown (main.js also hides the figure you stand inside).
  function applyStaff(staff, animate) {
    for (const id of ['operator', 'scrub']) {
      const f = st.figures[id]; if (!f) continue;
      const want = staff?.[id] === 'gowned';
      const was = f.userData.present !== false;
      f.userData.present = want;
      if (want && !was) {
        f.userData.shown = true;
        if (animate) { f.position.copy(st.doorway); walk(f, home[id]); } else f.position.copy(home[id]);
      } else if (!want && was) {
        if (animate) walk(f, st.doorway, () => { if (!f.userData.present) f.userData.shown = false; });
        else f.userData.shown = false;
      } else if (want) {
        f.position.copy(home[id]); f.userData.shown = true;
      } else f.userData.shown = false;
    }
  }
  function walk(obj, to, done) {
    const from = obj.position.clone();
    tweens.push({ t: 0, dur: 1.4, step: k => obj.position.lerpVectors(from, to, k), done });
  }
  function applyCArm(c, animate) {
    const to = c?.park ? { lao: 0, cran: 0, park: 1 } : { lao: c?.lao ?? 0, cran: c?.cran ?? 0, park: 0 };
    const from = { ...cur };
    const set = k => {
      cur.lao = from.lao + (to.lao - from.lao) * k; cur.cran = from.cran + (to.cran - from.cran) * k;
      cur.park = from.park + (to.park - from.park) * k;
      room.cArm.setAngles(cur.lao, cur.cran); room.cArm.setPark?.(cur.park);
    };
    if (animate) tweens.push({ t: 0, dur: 1.2, step: set, done: () => onApplied?.(states[index], { ...to }) });
    else { set(1); onApplied?.(states[index], { ...to }); }
  }
  function applyDevices(list) {
    const on = new Set(list || []);
    for (const [id, g] of Object.entries(st.devices)) g.visible = on.has(id);
  }
  function applySterile(s) {
    const people = new Set(['operator', 'scrub'].filter(id => s.staff?.[id] === 'gowned'));
    sterile?.setParts?.({ table: s.patient === 'draped', back: s.backTable === 'draped', people });
  }
  function applyLabel(s) {
    if (label) { scene.remove(label); label.material.map.dispose(); label.material.dispose(); label = null; }
    const at = st.anchors[s.focus];
    if (!at || !s.focusLabel) return;
    label = makeLabel(s.focusLabel); label.position.copy(at); scene.add(label);
  }

  function go(i, animate = true) {
    i = THREE.MathUtils.clamp(i, 0, states.length - 1);
    if (i === index) return states[index];
    tweens.length = 0; // finish nothing half-way: snap any running tween's target next
    index = i;
    const s = states[i];
    applyPatient(s.patient); applyBackTable(s.backTable); applyStaff(s.staff, animate);
    applyDevices(s.devices); applySterile(s); applyLabel(s); applyCArm(s.cArm, animate);
    return s;
  }

  function update(dt) {
    for (let k = tweens.length - 1; k >= 0; k--) {
      const tw = tweens[k];
      tw.t = Math.min(tw.dur, tw.t + dt);
      tw.step(ease(tw.t / tw.dur));
      if (tw.t >= tw.dur) { tweens.splice(k, 1); tw.done?.(); }
    }
  }

  return {
    states, go, update,
    next: () => go(index + 1), prev: () => go(index - 1),
    get index() { return index; }, get current() { return states[index]; },
    get busy() { return tweens.length > 0; },
  };
}
