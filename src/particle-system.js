import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene, maxParticles = 900) {
    this.scene = scene;
    this.maxParticles = maxParticles;
    this.positions = new Float32Array(maxParticles * 3);
    this.colors = new Float32Array(maxParticles * 3);
    this.velocities = new Float32Array(maxParticles * 3);
    this.life = new Float32Array(maxParticles);
    this.maxLife = new Float32Array(maxParticles);
    this.cursor = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 1.55,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.NormalBlending
    });

    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }

  emit(origin, {
    count = 12,
    colorHex = 0xf59e0b,
    speed = 10,
    upBias = 6,
    life = 0.9,
    spread = 1.2
  } = {}) {
    const col = new THREE.Color(colorHex);
    for (let k = 0; k < count; k += 1) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.maxParticles;

      this.positions[i * 3] = origin.x + (Math.random() - 0.5) * spread;
      this.positions[i * 3 + 1] = origin.y + (Math.random() - 0.5) * spread * 0.6;
      this.positions[i * 3 + 2] = origin.z + (Math.random() - 0.5) * spread;

      this.velocities[i * 3] = (Math.random() - 0.5) * speed;
      this.velocities[i * 3 + 1] = upBias + Math.random() * speed * 0.7;
      this.velocities[i * 3 + 2] = (Math.random() - 0.5) * speed;

      this.colors[i * 3] = col.r;
      this.colors[i * 3 + 1] = col.g;
      this.colors[i * 3 + 2] = col.b;

      this.life[i] = life * (0.65 + Math.random() * 0.6);
      this.maxLife[i] = this.life[i];
    }
  }

  update(dt) {
    let dirty = false;
    for (let i = 0; i < this.maxParticles; i += 1) {
      if (this.life[i] <= 0) continue;
      dirty = true;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.positions[i * 3 + 1] = -999;
        continue;
      }
      this.velocities[i * 3 + 1] -= 18.5 * dt;
      this.positions[i * 3] += this.velocities[i * 3] * dt;
      this.positions[i * 3 + 1] = Math.max(0.15, this.positions[i * 3 + 1] + this.velocities[i * 3 + 1] * dt);
      this.positions[i * 3 + 2] += this.velocities[i * 3 + 2] * dt;
    }
    if (dirty) {
      this.points.geometry.attributes.position.needsUpdate = true;
    }
  }
}
