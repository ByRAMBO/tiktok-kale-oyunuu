import * as THREE from 'three';
import { cloneBlenderRig } from './blender-loader.js';

export function buildSoldierVisual(team, capeMat, accentHex = 0x16a34a, blenderEntry = null, unitType = 'sword') {
  if (blenderEntry?.scene) {
    const rig = cloneBlenderRig(blenderEntry, { scale: 1.48, capeMat });
    return {
      group: rig.root,
      mixer: rig.mixer,
      actions: rig.actions,
      updateRig(time, isAttacking) {
        if (rig.mixer) return;
        const t = time * (isAttacking ? 16 : 11);
        rig.root.position.y = 0.12 + Math.abs(Math.sin(t)) * 0.16;
      }
    };
  }

  const root = new THREE.Group();
  const armorMat = new THREE.MeshStandardMaterial({ color: 0xb4bec8, metalness: 0.74, roughness: 0.3 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x28303a, metalness: 0.2, roughness: 0.8 });
  const crestMat = new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.15, roughness: 0.52 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.8, roughness: 0.28 });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.9, roughness: 0.18 });

  const pelvis = new THREE.Group(); pelvis.position.y = 0.65;
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.64, 7), darkMat); legL.position.set(-0.16, -0.32, 0); legL.castShadow = true;
  const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.64, 7), darkMat); legR.position.set(0.16, -0.32, 0); legR.castShadow = true;
  pelvis.add(legL, legR);

  const spine = new THREE.Group(); spine.position.y = 0.65;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.98, 10), armorMat); torso.position.y = 0.43; torso.castShadow = true;
  const pauldronL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), goldMat); pauldronL.position.set(-0.42, 0.79, 0);
  const pauldronR = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), goldMat); pauldronR.position.set(0.42, 0.79, 0);

  const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.42, 10), armorMat); helm.position.y = 1.11; helm.castShadow = true;
  const plume = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 6), crestMat); plume.position.set(0, 1.5, -0.05); plume.rotation.x = -0.35;

  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.58), crestMat); shield.position.set(-0.44, 0.4, 0.14);
  const shieldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.82, 0.12), goldMat); shieldTrim.position.set(-0.45, 0.4, 0.14);

  const swordPivot = new THREE.Group(); swordPivot.position.set(0.44, 0.38, 0.22);
  const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.12), goldMat);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.05, 0.15), bladeMat); blade.position.set(0, 0.54, 0.08); blade.rotation.x = 0.28;
  swordPivot.add(hilt, blade);

  const capeGeo = new THREE.PlaneGeometry(0.92, 1.32, 2, 4);
  const pos = capeGeo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) pos.setZ(i, -Math.max(0, 0.66 - pos.getY(i)) * 0.25);
  capeGeo.computeVertexNormals();
  const cape = new THREE.Mesh(capeGeo, capeMat); cape.position.set(0, 0.33, -0.35); cape.rotation.x = 0.14;

  const backBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), capeMat);
  backBadge.position.set(0, 0.61, -0.42); backBadge.rotation.x = 0.08;

  spine.add(torso, pauldronL, pauldronR, helm, plume, shield, shieldTrim, swordPivot, cape, backBadge);
  root.add(pelvis, spine);
  root.scale.setScalar(1.48);

  const isArcher = unitType === 'archer';
  let bowGroup = null;
  if (isArcher) {
    shield.visible = false;
    shieldTrim.visible = false;
    swordPivot.visible = false;
    plume.visible = false;

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.72, metalness: 0.1 });
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.56, 8), crestMat);
    hood.position.set(0, 1.38, -0.02);
    hood.rotation.x = -0.14;
    spine.add(hood);

    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.78, 8), woodMat);
    quiver.position.set(0.24, 0.62, -0.34);
    quiver.rotation.x = -0.25;
    spine.add(quiver);

    bowGroup = new THREE.Group();
    bowGroup.position.set(0.36, 0.56, 0.42);
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 8, 16, Math.PI * 1.15), woodMat);
    arc.rotation.y = Math.PI / 2;
    arc.rotation.z = -Math.PI * 0.57;
    const bowString = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.88, 5), new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }));
    bowString.position.set(0, 0, -0.16);
    bowGroup.add(arc, bowString);
    spine.add(bowGroup);
  }

  return {
    group: root,
    mixer: null,
    actions: {},
    updateRig(time, isAttacking) {
      const freq = isAttacking ? 16 : 11;
      const swing = Math.sin(time * freq) * (isAttacking ? 0.22 : 0.55);
      legL.rotation.x = swing;
      legR.rotation.x = -swing;
      spine.rotation.z = Math.sin(time * freq) * 0.04;
      cape.rotation.x = 0.18 + Math.abs(Math.cos(time * freq)) * 0.28;
      if (isArcher && bowGroup) {
        if (isAttacking) {
          bowGroup.rotation.x = 0.25 + Math.sin(time * 18) * 0.18;
          bowGroup.scale.setScalar(1.06);
        } else {
          bowGroup.rotation.x = THREE.MathUtils.lerp(bowGroup.rotation.x, 0, 0.15);
          bowGroup.scale.setScalar(1);
        }
      } else if (isAttacking) {
        swordPivot.rotation.x = -0.9 + Math.sin(time * 22) * 0.95;
      } else {
        swordPivot.rotation.x = THREE.MathUtils.lerp(swordPivot.rotation.x, 0, 0.15);
      }
    }
  };
}

export function createCapeTexture(team, avatarImg = null, userName = '', accentHex = '#16a34a', customDataUrl = null) {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = accentHex; ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 12; ctx.strokeRect(14, 14, 228, 228);

  ctx.save();
  ctx.beginPath(); ctx.arc(128, 122, 76, 0, Math.PI * 2);
  ctx.fillStyle = '#111827'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#ffffff'; ctx.stroke(); ctx.clip();

  if (avatarImg) {
    ctx.drawImage(avatarImg, 52, 46, 152, 152);
  } else {
    const initial = (userName || (team === 'green' ? 'Y' : 'K')).trim().charAt(0).toUpperCase();
    ctx.fillStyle = '#fde68a'; ctx.font = 'bold 84px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(initial, 128, 124);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (customDataUrl && !avatarImg) {
    const img = new Image();
    img.onload = () => {
      ctx.save();
      ctx.beginPath(); ctx.arc(128, 122, 76, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(img, 52, 46, 152, 152);
      ctx.restore();
      tex.needsUpdate = true;
    };
    img.crossOrigin = 'anonymous';
    img.src = customDataUrl;
  }
  return tex;
}
