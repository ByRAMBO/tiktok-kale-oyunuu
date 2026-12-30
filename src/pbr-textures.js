import * as THREE from 'three';

function makeNoiseCanvas(size, baseRgb, variation, seed = 1) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  let s = seed >>> 0;
  const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rand() - 0.5) * variation;
    img.data[i] = Math.max(0, Math.min(255, baseRgb[0] + n));
    img.data[i + 1] = Math.max(0, Math.min(255, baseRgb[1] + n));
    img.data[i + 2] = Math.max(0, Math.min(255, baseRgb[2] + n));
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function heightCanvasToNormalCanvas(heightCanvas, strength = 2.6) {
  const w = heightCanvas.width, h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const octx = out.getContext('2d');
  const dst = octx.createImageData(w, h);
  const sample = (x, y) => src[((y + h) % h * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const idx = (y * w + x) * 4;
      dst.data[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      dst.data[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      dst.data[idx + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      dst.data[idx + 3] = 255;
    }
  }
  octx.putImageData(dst, 0, 0);
  return out;
}

export function createDirtPathPBR(repeatX = 22, repeatY = 2) {
  const mapCanvas = makeNoiseCanvas(256, [146, 108, 66], 58, 101);
  const heightCanvas = makeNoiseCanvas(256, [128, 128, 128], 130, 202);
  const normalCanvas = heightCanvasToNormalCanvas(heightCanvas, 3.2);
  const roughCanvas = makeNoiseCanvas(256, [226, 226, 226], 34, 303);

  const map = new THREE.CanvasTexture(mapCanvas);
  const normalMap = new THREE.CanvasTexture(normalCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const displacementMap = new THREE.CanvasTexture(heightCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, normalMap, roughnessMap, displacementMap]) {
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeatX, repeatY);
  }
  return { map, normalMap, roughnessMap, displacementMap };
}

export function createGrassPBR(repeatX = 56, repeatY = 48) {
  const mapCanvas = makeNoiseCanvas(256, [92, 126, 62], 38, 404);
  const heightCanvas = makeNoiseCanvas(256, [128, 128, 128], 122, 505);
  const normalCanvas = heightCanvasToNormalCanvas(heightCanvas, 2.5);
  const roughCanvas = makeNoiseCanvas(256, [235, 235, 235], 24, 606);

  const map = new THREE.CanvasTexture(mapCanvas);
  const normalMap = new THREE.CanvasTexture(normalCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const displacementMap = new THREE.CanvasTexture(heightCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, normalMap, roughnessMap, displacementMap]) {
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeatX, repeatY);
  }
  return { map, normalMap, roughnessMap, displacementMap };
}

export function createStonePBR(repeatX = 3, repeatY = 3) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#a8aeb4'; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#555b61'; ctx.lineWidth = 3;
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    const offset = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = offset; x < 256; x += 64) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke(); }
  }
  const heightCanvas = makeNoiseCanvas(256, [128, 128, 128], 108, 707);
  const normalCanvas = heightCanvasToNormalCanvas(heightCanvas, 3.0);
  const roughCanvas = makeNoiseCanvas(256, [198, 198, 198], 46, 808);

  const map = new THREE.CanvasTexture(c);
  const normalMap = new THREE.CanvasTexture(normalCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const displacementMap = new THREE.CanvasTexture(heightCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, normalMap, roughnessMap, displacementMap]) {
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeatX, repeatY);
  }
  return { map, normalMap, roughnessMap, displacementMap };
}
