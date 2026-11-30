// Outline views: crisp edge lines drawn on chosen objects, plus optional name tags.
// Edges are children of each mesh, so they follow moving parts (C-arm, staff walking)
// and hide when their mesh hides. They never take taps.
import * as THREE from 'three';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

// Fat-line materials need the canvas size in pixels; keep every one in sync.
const fatMats = new Set();
function syncResolution() { for (const m of fatMats) m.resolution.set(window.innerWidth, window.innerHeight); }
window.addEventListener('resize', syncResolution);

const noRaycast = () => {};

export function tagSprite(text, border) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  const font = '600 44px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.font = font;
  const w = Math.ceil(ctx.measureText(text).width) + 48, h = 76;
  c.width = w; c.height = h;
  ctx.font = font;
  ctx.fillStyle = 'rgba(20,20,20,0.85)'; ctx.strokeStyle = border; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.roundRect(3, 3, w - 6, h - 6, 16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(text, 24, h / 2 + 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, transparent: true }));
  const H = 0.14; s.scale.set(H * w / h, H, 1); s.renderOrder = 12;
  s.raycast = noRaycast;
  return s;
}

// objects: Object3D roots to outline. Returns { setVisible(v) }.
// Lines are a few pixels wide on any screen (plain WebGL lines are stuck at 1px).
export function outlineObjects(objects, color, { threshold = 35, width = 3 } = {}) {
  const mat = new LineMaterial({ color, linewidth: width, transparent: true, opacity: 0.95 });
  fatMats.add(mat); syncResolution();
  const lines = [];
  const geoCache = new Map();
  // Collect first: fat lines are meshes too, so adding them mid-traverse would outline the outlines.
  const meshes = [];
  for (const root of objects) root.traverse(o => { if (o.isMesh && !o.userData.outlineSkip) meshes.push(o); });
  for (const o of meshes) {
    {
      let g = geoCache.get(o.geometry);
      if (!g) { g = new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(o.geometry, threshold)); geoCache.set(o.geometry, g); }
      const l = new LineSegments2(g, mat);
      l.raycast = noRaycast; l.visible = false; l.renderOrder = 3; l.userData.outlineSkip = true;
      o.add(l); lines.push(l);
    }
  }
  return { setVisible(v) { for (const l of lines) l.visible = !!v; }, count: lines.length };
}
