// Look controls: drag (default), gyro (opt-in, relative), vehicle-safe (pitch from sensors, yaw from touch).
import * as THREE from 'three';

const DEG = Math.PI / 180;
const zee = new THREE.Vector3(0, 0, 1);
const qMinus90X = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));
const euler = new THREE.Euler();
const qTmp = new THREE.Quaternion();
const qYaw = new THREE.Quaternion();
const yAxis = new THREE.Vector3(0, 1, 0);

function deviceQuat(out, alpha, beta, gamma, orient) {
  euler.set(beta, alpha, -gamma, 'YXZ');
  out.setFromEuler(euler);
  out.multiply(qMinus90X);
  out.multiply(qTmp.setFromAxisAngle(zee, -orient));
  return out;
}

function screenAngle() {
  const a = (screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0;
  return (a || 0) * DEG;
}

export function createLook(camera, canvas) {
  const state = {
    mode: 'drag',            // 'drag' | 'gyro'
    vehicleSafe: false,
    locked: false,           // top view: no looking
    yaw: 0, pitch: 0,        // drag-mode angles (radians)
    vYaw: 0, vPitch: 0,      // inertia
    yawOffset: 0,            // gyro: added to device yaw
    device: null,            // {alpha,beta,gamma}
    gotEvent: false,
  };
  const devQ = new THREE.Quaternion();
  const handlers = { tap: [], doubleTap: [], vehicle: [] };
  const emit = (k, ...a) => handlers[k].forEach(f => f(...a));

  // ---------- pointer input ----------
  const pointers = new Map();
  let pinchStart = 0, fovStart = camera.fov;
  let down = null, lastTap = null, tapTimer = null, lastTouchAt = 0;

  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastTouchAt = performance.now();
    if (pointers.size === 1) {
      down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 };
      state.vYaw = state.vPitch = 0;
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinchStart = Math.hypot(a.x - b.x, a.y - b.y); fovStart = camera.fov; down = null;
    }
  });
  canvas.addEventListener('pointermove', e => {
    const p = pointers.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    lastTouchAt = performance.now();
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchStart > 0) { camera.fov = THREE.MathUtils.clamp(fovStart * pinchStart / d, 30, 85); camera.updateProjectionMatrix(); }
      return;
    }
    if (down) down.moved += Math.abs(dx) + Math.abs(dy);
    if (state.locked) return;
    const k = (camera.fov * DEG) / canvas.clientHeight; // radians per pixel, feels 1:1
    if (state.mode === 'gyro') {
      state.yawOffset += dx * k;
      if (state.vehicleSafe) state.pitch = THREE.MathUtils.clamp(state.pitch + dy * k, -1.4, 1.4);
    } else {
      state.yaw += dx * k; state.pitch = THREE.MathUtils.clamp(state.pitch + dy * k, -1.4, 1.4);
      state.vYaw = dx * k; state.vPitch = dy * k;
    }
  });
  const up = e => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchStart = 0;
    if (!down || pointers.size > 0) { down = null; return; }
    const dt = performance.now() - down.t;
    if (down.moved < 10 && dt < 350) {
      const pt = { x: e.clientX, y: e.clientY };
      if (lastTap && performance.now() - lastTap.t < 320 && Math.hypot(pt.x - lastTap.x, pt.y - lastTap.y) < 40) {
        clearTimeout(tapTimer); lastTap = null; emit('doubleTap', pt);
      } else {
        lastTap = { ...pt, t: performance.now() };
        tapTimer = setTimeout(() => { lastTap = null; emit('tap', pt); }, 260);
      }
      state.vYaw = state.vPitch = 0;
    }
    down = null;
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => {
    camera.fov = THREE.MathUtils.clamp(camera.fov + e.deltaY * 0.03, 30, 85); camera.updateProjectionMatrix(); e.preventDefault();
  }, { passive: false });

  // ---------- device orientation ----------
  function onOrient(e) {
    if (e.alpha == null && e.beta == null) return;
    state.device = { alpha: (e.alpha || 0) * DEG, beta: (e.beta || 0) * DEG, gamma: (e.gamma || 0) * DEG };
    state.gotEvent = true;
  }
  async function enableGyro() {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const r = await DeviceOrientationEvent.requestPermission();
        if (r !== 'granted') return { ok: false, reason: 'Motion permission was declined. Drag still works.' };
      }
      if (!window.isSecureContext) return { ok: false, reason: 'Motion needs an https:// link. Drag still works.' };
      window.addEventListener('deviceorientation', onOrient);
      // wait briefly for a first event so we can report devices without sensors
      const t0 = performance.now();
      while (!state.gotEvent && performance.now() - t0 < 1200) await new Promise(r => setTimeout(r, 60));
      if (!state.gotEvent) { window.removeEventListener('deviceorientation', onOrient); return { ok: false, reason: 'No motion sensor found on this device. Drag still works.' }; }
      state.mode = 'gyro';
      recenter();
      return { ok: true };
    } catch (err) {
      return { ok: false, reason: 'Motion is not available here (' + (err.message || err) + '). Drag still works.' };
    }
  }
  function disableGyro() {
    window.removeEventListener('deviceorientation', onOrient);
    // keep the current view direction when leaving gyro
    euler.setFromQuaternion(camera.quaternion, 'YXZ');
    state.yaw = euler.y; state.pitch = THREE.MathUtils.clamp(euler.x, -1.4, 1.4);
    state.mode = 'drag'; state.gotEvent = false; samples.length = 0;
  }
  function deviceYawPitch() {
    if (!state.device) return null;
    const d = state.device;
    deviceQuat(devQ, d.alpha, d.beta, d.gamma, screenAngle());
    euler.setFromQuaternion(devQ, 'YXZ');
    return { yaw: euler.y, pitch: euler.x, roll: euler.z };
  }
  function recenter() {
    // make the current device heading point where the drag view was pointing
    const yp = deviceYawPitch();
    if (yp) state.yawOffset = state.yaw - yp.yaw;
  }

  // ---------- vehicle heuristic ----------
  // A steady, slow, one-direction yaw drift with nearly constant pitch and no touch is
  // more like a vehicle turning than a person looking around. Prompt once.
  const samples = []; let warned = false, lastUnwrapped = null, unwrapped = 0;
  function trackVehicle(yp, now) {
    if (state.vehicleSafe || warned) return;
    if (lastUnwrapped !== null) {
      let d = yp.yaw - lastUnwrapped; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; unwrapped += d;
    }
    lastUnwrapped = yp.yaw;
    samples.push({ t: now, yaw: unwrapped, pitch: yp.pitch });
    while (samples.length && now - samples[0].t > 5000) samples.shift();
    if (now - lastTouchAt < 1500 || samples.length < 40 || now - samples[0].t < 4500) return;
    const net = samples.at(-1).yaw - samples[0].yaw;
    let path = 0, pm = 0; for (let i = 1; i < samples.length; i++) path += Math.abs(samples[i].yaw - samples[i - 1].yaw);
    samples.forEach(s => pm += s.pitch); pm /= samples.length;
    let pv = 0; samples.forEach(s => pv += (s.pitch - pm) ** 2); const pstd = Math.sqrt(pv / samples.length);
    const secs = (samples.at(-1).t - samples[0].t) / 1000, rate = Math.abs(net) / secs / DEG;
    if (Math.abs(net) > 20 * DEG && path < Math.abs(net) * 1.25 && rate < 30 && pstd < 4 * DEG) {
      warned = true; emit('vehicle');
    }
  }

  // ---------- per frame ----------
  function update() {
    if (state.locked) return;
    if (state.mode === 'gyro' && state.device) {
      const yp = deviceYawPitch();
      trackVehicle(yp, performance.now());
      if (state.vehicleSafe) {
        // pitch from sensors (gravity anchored), yaw from touch only
        camera.quaternion.setFromEuler(euler.set(THREE.MathUtils.clamp(yp.pitch, -1.4, 1.4), state.yaw + state.yawOffset, 0, 'YXZ'));
      } else {
        qYaw.setFromAxisAngle(yAxis, state.yawOffset);
        camera.quaternion.copy(qYaw).multiply(devQ);
      }
    } else {
      if (!pointers.size) {
        state.yaw += state.vYaw; state.pitch = THREE.MathUtils.clamp(state.pitch + state.vPitch, -1.4, 1.4);
        state.vYaw *= 0.9; state.vPitch *= 0.9;
      }
      camera.quaternion.setFromEuler(euler.set(state.pitch, state.yaw, 0, 'YXZ'));
    }
  }

  return {
    state, update, enableGyro, disableGyro, recenter,
    setVehicleSafe(v) {
      state.vehicleSafe = v;
      if (state.mode !== 'gyro') return;
      euler.setFromQuaternion(camera.quaternion, 'YXZ');
      if (v) { state.yaw = 0; state.yawOffset = euler.y; }      // keep facing the same way
      else { state.yaw = euler.y; recenter(); }
    },
    setLocked(v) { state.locked = v; },
    lookAt(target) {
      const d = new THREE.Vector3().subVectors(target, camera.position);
      state.yaw = Math.atan2(-d.x, -d.z);
      state.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
      state.vYaw = state.vPitch = 0;
      if (state.mode === 'gyro') { if (state.vehicleSafe) state.yawOffset = state.yaw, state.yaw = 0; else recenter(); }
    },
    on(k, f) { handlers[k].push(f); },
  };
}
