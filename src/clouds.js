import * as THREE from 'three';

function createCloudTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  const puffs = [
    [70, 74, 42], [108, 56, 52], [150, 62, 46], [186, 76, 36], [128, 82, 48]
  ];
  for (const [x, y, r] of puffs) {
    const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.92)');
    g.addColorStop(0.65, 'rgba(242,246,250,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createVolumetricClouds(scene) {
  const tex = createCloudTexture();
  const clouds = [];

  for (let i = 0; i < 28; i += 1) {
    const cluster = new THREE.Group();
    const cx = (Math.random() - 0.5) * 620;
    const cy = 62 + Math.random() * 44;
    const cz = (Math.random() - 0.5) * 460;
    cluster.position.set(cx, cy, cz);

    const layers = 4;
    for (let l = 0; l < layers; l += 1) {
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0.34 - l * 0.05,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(46 + l * 10, 22 + l * 4), mat);
      plane.position.set((l - 1.5) * 6, l * 2.2, (Math.random() - 0.5) * 8);
      plane.rotation.x = -0.35;
      cluster.add(plane);
    }
    scene.add(cluster);
    clouds.push({ cluster, speed: 1.8 + Math.random() * 2.2 });
  }

  return {
    update(dt, tintHex = 0xffffff) {
      for (const c of clouds) {
        c.cluster.position.x += c.speed * dt;
        if (c.cluster.position.x > 340) c.cluster.position.x = -340;
        for (const m of c.cluster.children) {
          m.material.color.setHex(tintHex);
        }
      }
    }
  };
}
