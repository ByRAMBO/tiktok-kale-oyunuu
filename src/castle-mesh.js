import * as THREE from 'three';
import { createStonePBR } from './pbr-textures.js';
import { cloneBlenderRig } from './blender-loader.js';

export function createCastleGroup(team, accentHex = 0x15803d, blenderEntry = null, displacementScale = 0.45) {
  const isGreen = team === 'green';
  const stonePbr = createStonePBR(3, 3);
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stonePbr.map,
    normalMap: stonePbr.normalMap,
    normalScale: new THREE.Vector2(1.3, 1.3),
    roughnessMap: stonePbr.roughnessMap,
    displacementMap: stonePbr.displacementMap,
    displacementScale,
    roughness: 0.84,
    metalness: 0.12
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.52, metalness: 0.18 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.35, metalness: 0.78 });
  const gateMat = new THREE.MeshStandardMaterial({ color: 0x3b2616, roughness: 0.92, metalness: 0.05 });

  const group = new THREE.Group();
  group.name = `castle_${team}`;
  const parts = [];

  if (blenderEntry?.scene) {
    const rig = cloneBlenderRig(blenderEntry, { scale: 1 });
    group.add(rig.root);
    return { group, towers: [], parts, roofMat, stoneMat, mixer: rig.mixer };
  }

  let partSeq = 0;
  const addPart = (mesh, parent = group, opts = {}) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    const idx = partSeq++;
    const outward = isGreen ? 1 : -1;
    const dropThreshold = opts.dropThreshold ?? Math.max(0.05, Math.min(0.95, 0.92 - (idx / 24) * 0.85));
    parts.push({
      mesh,
      basePos: mesh.position.clone(),
      baseRot: mesh.rotation.clone(),
      dropThreshold,
      dropped: false,
      dropProgress: 0,
      vel: new THREE.Vector3(
        outward * (4 + Math.random() * 11),
        2.5 + Math.random() * 6.5,
        (Math.random() - 0.5) * 14
      ),
      angVel: new THREE.Vector3(
        (Math.random() - 0.5) * 4.2,
        (Math.random() - 0.5) * 2.8,
        (Math.random() - 0.5) * 4.2
      ),
      landed: false,
      scatterVel: new THREE.Vector3((Math.random() - 0.5) * 18, 8 + Math.random() * 14, (Math.random() - 0.5) * 18),
      scatterRot: new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6),
      isTower: Boolean(opts.isTower)
    });
  };

  const base = new THREE.Mesh(new THREE.BoxGeometry(16, 2.2, 17), stoneMat);
  base.position.set(0, 1.1, 0);
  addPart(base, group, { dropThreshold: 0.04 });

  const keep = new THREE.Mesh(new THREE.BoxGeometry(12.2, 13.5, 13.2), stoneMat);
  keep.position.set(0, 8.8, 0);
  addPart(keep, group, { dropThreshold: 0.22 });

  const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(9.8, 5.6, 4), roofMat);
  keepRoof.position.set(0, 18.2, 0);
  keepRoof.rotation.y = Math.PI / 4;
  addPart(keepRoof, group, { dropThreshold: 0.58 });

  const trim = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.7, 13.8), goldMat);
  trim.position.set(0, 15.2, 0);
  addPart(trim, group, { dropThreshold: 0.48 });

  const gate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.6, 4.2), gateMat);
  gate.position.set(isGreen ? 6.4 : -6.4, 4.4, 0);
  addPart(gate, group, { dropThreshold: 0.78 });

  for (let z = -6; z <= 6; z += 3) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.5, 1.7), stoneMat);
    merlon.position.set(isGreen ? 5.8 : -5.8, 16.1, z);
    addPart(merlon, group, { dropThreshold: 0.65 + Math.random() * 0.25 });
  }

  const towers = [];
  const offsets = [[-7.2, -7.4], [7.2, -7.4], [-7.2, 7.4], [7.2, 7.4], [0, 0]];
  offsets.forEach(([x, z], idx) => {
    const h = idx === 4 ? 21 : 15;
    const r = idx === 4 ? 3.8 : 2.7;
    const tg = new THREE.Group();
    tg.position.set(x, 0, z);

    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.12, h, 14), stoneMat);
    cyl.position.y = h / 2; cyl.castShadow = true; cyl.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.14, r * 1.14, 0.7, 14), goldMat);
    ring.position.y = h - 0.5;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r * 1.4, 5.2, 14), roofMat);
    cone.position.y = h + 2.6; cone.castShadow = true;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), goldMat);
    finial.position.y = h + 5.2;

    const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.8), roofMat);
    banner.position.set(isGreen ? r + 0.14 : -r - 0.14, h - 2.6, 0);
    banner.rotation.y = isGreen ? Math.PI / 2 : -Math.PI / 2;

    tg.add(cyl, ring, cone, finial, banner);
    group.add(tg);
    towers.push(tg);
    const towerThresholds = [0.86, 0.72, 0.56, 0.38, 0.14];
    const tThresh = towerThresholds[idx] ?? 0.5;
    parts.push({
      mesh: tg,
      basePos: tg.position.clone(),
      baseRot: tg.rotation.clone(),
      dropThreshold: tThresh,
      dropped: false,
      dropProgress: 0,
      vel: new THREE.Vector3(
        (isGreen ? 1 : -1) * (5 + Math.random() * 9),
        3 + Math.random() * 5,
        (Math.random() - 0.5) * 12
      ),
      angVel: new THREE.Vector3(
        (Math.random() - 0.5) * 2.4,
        (Math.random() - 0.5) * 1.4,
        (Math.random() - 0.5) * 2.4
      ),
      landed: false,
      scatterVel: new THREE.Vector3((Math.random() - 0.5) * 24, 10 + Math.random() * 14, (Math.random() - 0.5) * 24),
      scatterRot: new THREE.Vector3((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5),
      isTower: true
    });
  });

  return { group, towers, parts, roofMat, stoneMat, mixer: null };
}
