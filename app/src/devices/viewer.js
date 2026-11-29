// Small rotatable 3D close-up inside a card. One renderer, reused; renders only while shown.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function createCloseupViewer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.2); key.position.set(2, 3, 4); scene.add(key);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 0.6));
  const camera = new THREE.PerspectiveCamera(35, 2, 0.01, 50);
  camera.position.set(0, 0.4, 4.2); camera.lookAt(0, 0, 0);

  const pivot = new THREE.Group(); scene.add(pivot);
  let model = null, running = false, auto = true, yaw = 0.6, pitch = 0.25, drag = null, lastT = 0;

  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', e => { e.stopPropagation(); canvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY }; auto = false; });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return; e.stopPropagation();
    yaw += (e.clientX - drag.x) * 0.01; pitch = THREE.MathUtils.clamp(pitch + (e.clientY - drag.y) * 0.01, -1.3, 1.3);
    drag = { x: e.clientX, y: e.clientY };
  });
  const end = e => { drag = null; e.stopPropagation(); };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

  function size() {
    const w = canvas.clientWidth || 300, h = canvas.clientHeight || 200;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function frame(t) {
    if (!running) return;
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0); lastT = t;
    if (auto) yaw += dt * 0.5;
    pivot.rotation.set(pitch, yaw, 0);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  function dispose(o) {
    o.traverse(m => { m.geometry?.dispose?.(); });
  }

  return {
    show(build) {
      if (model) { pivot.remove(model); dispose(model); model = null; }
      model = build();
      // fit: centre and scale so the bounding sphere fills the view
      const box = new THREE.Box3().setFromObject(model);
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      model.position.sub(sphere.center);
      const holder = new THREE.Group(); holder.add(model);
      holder.scale.setScalar(1.25 / (sphere.radius || 1));
      model = holder; pivot.add(model);
      auto = true; yaw = 0.6; pitch = 0.25;
      size();
      if (!running) { running = true; lastT = performance.now(); requestAnimationFrame(frame); }
    },
    hide() { running = false; },
    resize: size,
  };
}
