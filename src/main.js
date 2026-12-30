import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GAME_CONFIG, loadSavedConfig } from './game-config.js';
import { EventQueue, normalizeLiveEvent } from './live-events.js';
import { loadBlenderAsset, cloneBlenderRig } from './blender-loader.js';
import { buildSoldierVisual, createCapeTexture } from './soldier-mesh.js';
import { createCastleGroup } from './castle-mesh.js';
import { createVolumetricClouds } from './clouds.js';
import { createUiOverlay } from './ui-overlay.js';
import { createDirtPathPBR, createGrassPBR } from './pbr-textures.js';
import { createMultiplierCrate } from './multiplier-crate.js';
import { startConfetti } from './confetti.js';
import { ParticleSystem } from './particle-system.js';

loadSavedConfig();

const blenderEntries = {
  soldier: await loadBlenderAsset(GAME_CONFIG.blenderAssets.soldierUrl),
  castleGreen: await loadBlenderAsset(GAME_CONFIG.blenderAssets.castleGreenUrl),
  castleRed: await loadBlenderAsset(GAME_CONFIG.blenderAssets.castleRedUrl),
  golem: await loadBlenderAsset(GAME_CONFIG.blenderAssets.golemUrl)
};

const queue = new EventQueue(Math.max(100000, GAME_CONFIG.maxQueue || 100000));
const userTeams = new Map();
const likeBuckets = new Map();
const userSoldierCounts = { green: new Map(), red: new Map() };
const roundHistory = [];
const roundJoinedUsers = new Map(); // userId -> 'green' | 'red' (tur basina tek giris hakki)
const roundFollowedUsers = new Set(); // tur basina tek takip odulu / spam engeli (id + normalize isim + avatar)
const roundFollowCountByTeam = { green: 0, red: 0 };

function normalizeUserKey(user) {
  const rawId = String(user?.id ?? '').trim().toLowerCase();
  if (rawId && rawId !== '0' && rawId !== 'anon') return `id:${rawId}`;
  const normName = normalizeFollowName(user?.name);
  if (normName) return `name:${normName}`;
  return `raw:${String(user?.name ?? 'anon').trim().toLowerCase()}`;
}

function resolveTeamForUser(user) {
  const id = user?.id;
  if (id && userTeams.has(id)) return userTeams.get(id);
  if (id && roundJoinedUsers.has(id)) return roundJoinedUsers.get(id);
  const key = normalizeUserKey(user);
  if (userTeams.has(key)) return userTeams.get(key);
  if (roundJoinedUsers.has(key)) return roundJoinedUsers.get(key);
  return null;
}

function bindTeamForUser(user, team) {
  if (!user || !team) return;
  if (user.id) {
    userTeams.set(user.id, team);
    roundJoinedUsers.set(user.id, team);
  }
  const key = normalizeUserKey(user);
  if (key) {
    userTeams.set(key, team);
    roundJoinedUsers.set(key, team);
  }
}


function normalizeFollowName(raw) {
  return String(raw ?? '')
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '')
    .toLowerCase();
}

function getFollowKeys(user) {
  const keys = [];
  const rawId = String(user?.id ?? '').trim().toLowerCase();
  if (rawId && rawId !== '0' && rawId !== 'anon') keys.push(`id:${rawId}`);
  const normName = normalizeFollowName(user?.name);
  if (normName) keys.push(`name:${normName}`);
  const rawName = String(user?.name ?? '').trim().toLowerCase();
  if (rawName) keys.push(`raw:${rawName}`);
  const avatar = String(user?.avatarUrl ?? '').trim();
  if (avatar) {
    const cleanAv = avatar.split('?')[0];
    if (cleanAv && !cleanAv.endsWith('/avatar')) keys.push(`av:${cleanAv}`);
  }
  return keys;
}

let bridgeSocket = null, bridgeConnected = false, bridgeStatusText = 'Bagli degil';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.4, 950);
const DEFAULT_CAM_POS = new THREE.Vector3(0, 58, 122);
const DEFAULT_CAM_TARGET = new THREE.Vector3(0, 5, 0);
camera.position.copy(DEFAULT_CAM_POS);
let camYaw = 0, camPitch = -0.42, camTarget = DEFAULT_CAM_TARGET.clone();
let manualOverrideUntil = 0;
let camFocusTeam = null, camFocusUntil = 0, camFocusPos = null;
let camFocusEntity = null, camFocusType = null; // 'join' | 'special'
let damagedCastleTeam = null, damagedCastleUntil = 0, lastDamagedCastleTime = { green: 0, red: 0 };

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = GAME_CONFIG.colorGrading.exposure;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const colorGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uContrast: { value: GAME_CONFIG.colorGrading.contrast },
    uSaturation: { value: GAME_CONFIG.colorGrading.saturation },
    uWarmth: { value: GAME_CONFIG.colorGrading.warmth }
  },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uWarmth;
    varying vec2 vUv;
    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, uSaturation);
      col = (col - 0.5) * uContrast + 0.5;
      col += vec3(uWarmth, uWarmth * 0.35, -uWarmth * 0.45);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const gradePass = new ShaderPass(colorGradeShader);
composer.addPass(gradePass);
composer.addPass(new OutputPass());

const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x465936, 0.95);
const sun = new THREE.DirectionalLight(0xfff0d4, 1.85);
sun.position.set(54, 78, 42);
sun.castShadow = true;
sun.shadow.camera.left = -135; sun.shadow.camera.right = 135;
sun.shadow.camera.top = 95; sun.shadow.camera.bottom = -95;
sun.shadow.camera.near = 10; sun.shadow.camera.far = 260;
sun.shadow.bias = -0.0005;
scene.add(hemiLight, sun);

function applyShadowQuality() {
  const mapSize = GAME_CONFIG.shadowQuality === 'low' ? 1024 : GAME_CONFIG.shadowQuality === 'medium' ? 2048 : 4096;
  sun.shadow.mapSize.set(mapSize, mapSize);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
}
applyShadowQuality();

function terrainHeightAt(x, z) {
  const distFromCenter = Math.max(0, Math.abs(z) - 24);
  if (distFromCenter <= 0) return Math.sin(x * 0.04) * 0.12;
  const blend = Math.min(1, distFromCenter / 18);
  return (Math.sin(x * 0.022) * 3.8 + Math.cos(z * 0.028) * 3.4 + distFromCenter * 0.14) * blend;
}

const grassPbr = createGrassPBR(56, 48);
const groundGeo = new THREE.PlaneGeometry(860, 720, 140, 110);
groundGeo.rotateX(-Math.PI / 2);
const gPos = groundGeo.attributes.position;
for (let i = 0; i < gPos.count; i += 1) gPos.setY(i, terrainHeightAt(gPos.getX(i), gPos.getZ(i)));
groundGeo.computeVertexNormals();
const groundMat = new THREE.MeshStandardMaterial({
  map: grassPbr.map, normalMap: grassPbr.normalMap, normalScale: new THREE.Vector2(0.95, 0.95),
  roughnessMap: grassPbr.roughnessMap, displacementMap: grassPbr.displacementMap,
  displacementScale: GAME_CONFIG.displacementScale, roughness: 0.92, metalness: 0.02
});
const groundMesh = new THREE.Mesh(groundGeo, groundMat);
groundMesh.receiveShadow = true;
scene.add(groundMesh);

const dirtPbr = createDirtPathPBR(22, 2);
const pathLen = GAME_CONFIG.castleDistance * 2 - 12;
const pathWidth = 18;
const pathGeo = new THREE.PlaneGeometry(pathLen, pathWidth, 96, 12);
pathGeo.rotateX(-Math.PI / 2);
const pPos = pathGeo.attributes.position;
for (let i = 0; i < pPos.count; i += 1) {
  const x = pPos.getX(i), z = pPos.getZ(i);
  const edgeT = Math.abs(z) / (pathWidth / 2);
  pPos.setY(i, terrainHeightAt(x, z) + 0.12 - (edgeT > 0.75 ? ((edgeT - 0.75) / 0.25) * 0.28 : 0));
}
pathGeo.computeVertexNormals();
const pathMat = new THREE.MeshStandardMaterial({
  color: 0xc89d6c,
  map: dirtPbr.map, normalMap: dirtPbr.normalMap, normalScale: new THREE.Vector2(1.45, 1.45),
  roughnessMap: dirtPbr.roughnessMap, displacementMap: dirtPbr.displacementMap,
  displacementScale: GAME_CONFIG.displacementScale * 0.35, roughness: 0.96, metalness: 0.01
});
const pathMesh = new THREE.Mesh(pathGeo, pathMat);
pathMesh.receiveShadow = true;
scene.add(pathMesh);

const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.4, 0.58, 3.2, 6), new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.9 }), 240);
const cone1Inst = new THREE.InstancedMesh(new THREE.ConeGeometry(2.8, 7.2, 7), new THREE.MeshStandardMaterial({ color: 0x2c5228, roughness: 0.85 }), 240);
const cone2Inst = new THREE.InstancedMesh(new THREE.ConeGeometry(2.8, 7.2, 7), new THREE.MeshStandardMaterial({ color: 0x2c5228, roughness: 0.85 }), 240);
const rockInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.8, 0), new THREE.MeshStandardMaterial({ color: 0x7c8288, roughness: 0.92, metalness: 0.08 }), 55);
trunkInst.castShadow = true; cone1Inst.castShadow = true; cone2Inst.castShadow = true; rockInst.castShadow = true; rockInst.receiveShadow = true;
const dummy = new THREE.Object3D();

for (let i = 0; i < 240; i += 1) {
  const tx = (Math.random() - 0.5) * 680;
  const tz = (Math.random() > 0.5 ? 1 : -1) * (46 + Math.random() * 235);
  const baseY = terrainHeightAt(tx, tz);
  const sc = 0.85 + Math.random() * 0.85;
  dummy.position.set(tx, baseY + 1.6 * sc, tz); dummy.rotation.set(0, Math.random() * Math.PI * 2, 0); dummy.scale.setScalar(sc); dummy.updateMatrix(); trunkInst.setMatrixAt(i, dummy.matrix);
  dummy.position.set(tx, baseY + 5.4 * sc, tz); dummy.updateMatrix(); cone1Inst.setMatrixAt(i, dummy.matrix);
  dummy.position.set(tx, baseY + 8.4 * sc, tz); dummy.scale.setScalar(sc * 0.76); dummy.updateMatrix(); cone2Inst.setMatrixAt(i, dummy.matrix);
}
for (let i = 0; i < 55; i += 1) {
  const rx = (Math.random() - 0.5) * 520;
  const rz = (Math.random() > 0.5 ? 1 : -1) * (44 + Math.random() * 130);
  const baseY = terrainHeightAt(rx, rz);
  dummy.position.set(rx, baseY + 0.6, rz); dummy.rotation.set(Math.random() * 0.6, Math.random() * Math.PI * 2, Math.random() * 0.6); dummy.scale.set(1.2 + Math.random() * 1.4, 0.6 + Math.random() * 0.6, 1 + Math.random() * 1.2); dummy.updateMatrix(); rockInst.setMatrixAt(i, dummy.matrix);
}
scene.add(trunkInst, cone1Inst, cone2Inst, rockInst);

const clouds = createVolumetricClouds(scene);
const particles = new ParticleSystem(scene, 900);

const greenCastle = createCastleGroup('green', Number(GAME_CONFIG.teams.green.color.replace('#', '0x')), blenderEntries.castleGreen, 0.45);
greenCastle.group.position.set(-GAME_CONFIG.castleDistance, 0, 0);
scene.add(greenCastle.group);

const redCastle = createCastleGroup('red', Number(GAME_CONFIG.teams.red.color.replace('#', '0x')), blenderEntries.castleRed, 0.45);
redCastle.group.position.set(GAME_CONFIG.castleDistance, 0, 0);
scene.add(redCastle.group);

function buildSegments(containerId) {
  const host = document.getElementById(containerId);
  host.innerHTML = '';
  const fills = [];
  for (let i = 0; i < 10; i += 1) {
    const cell = document.createElement('div'); cell.className = 'seg-cell';
    const fill = document.createElement('div'); fill.className = 'seg-fill';
    cell.appendChild(fill); host.appendChild(cell); fills.push(fill);
  }
  return fills;
}
const segFillsGreen = buildSegments('seg-green');
const segFillsRed = buildSegments('seg-red');

const state = {
  round: 1, winsGreen: 0, winsRed: 0,
  hpGreen: GAME_CONFIG.castleMaxHp, hpRed: GAME_CONFIG.castleMaxHp,
  finished: false, rebuildPhase: false, rebuildProgress: 0,
  soldiers: [], cavalry: [], golems: [], cannons: [], arrowRain: [],
  lastActionMs: 0, capeCache: new Map(),
  multGreen: { value: 1, expiresAt: 0 }, multRed: { value: 1, expiresAt: 0 }
};

function getActiveMultiplier(team, now = performance.now()) {
  const m = team === 'green' ? state.multGreen : state.multRed;
  if (now < m.expiresAt) return Math.max(1, Math.min(10, Number(m.value) || 1));
  m.value = 1;
  return 1;
}

function applyColorGrading() {
  const cg = GAME_CONFIG.colorGrading;
  const presets = {
    cinematic: { contrast: 1.08, saturation: 1.12, warmth: 0.04 },
    vibrant: { contrast: 1.14, saturation: 1.32, warmth: 0.02 },
    noir: { contrast: 1.24, saturation: 0.12, warmth: -0.02 },
    warm: { contrast: 1.06, saturation: 1.16, warmth: 0.11 }
  };
  const p = presets[cg.preset] || presets.cinematic;
  renderer.toneMappingExposure = cg.exposure;
  gradePass.uniforms.uContrast.value = p.contrast;
  gradePass.uniforms.uSaturation.value = p.saturation;
  gradePass.uniforms.uWarmth.value = p.warmth;
}

function applyTeamVisuals() {
  const gCol = GAME_CONFIG.teams.green.color;
  const rCol = GAME_CONFIG.teams.red.color;
  greenCastle.roofMat.color.set(gCol);
  redCastle.roofMat.color.set(rCol);

  groundMat.displacementScale = GAME_CONFIG.displacementScale;
  pathMat.displacementScale = GAME_CONFIG.displacementScale * 0.35;
  applyShadowQuality();
  applyColorGrading();

  document.getElementById('bar-green').style.background = `linear-gradient(90deg, #111827 0%, ${gCol} 100%)`;
  document.getElementById('bar-red').style.background = `linear-gradient(270deg, #111827 0%, ${rCol} 100%)`;
  document.getElementById('crest-green').style.background = gCol;
  document.getElementById('crest-red').style.background = rCol;
  segFillsGreen.forEach((f) => { f.style.background = gCol; });
  segFillsRed.forEach((f) => { f.style.background = rCol; });

  const gName = GAME_CONFIG.teams.green.name || 'YESIL';
  const rName = GAME_CONFIG.teams.red.name || 'KIRMIZI';
  document.getElementById('name-green').textContent = gName.toUpperCase();
  document.getElementById('name-red').textContent = rName.toUpperCase();
  document.getElementById('hint-green').textContent = `yoruma 1 veya ${gName.toLowerCase()} yaz`;
  document.getElementById('hint-red').textContent = `yoruma 2 veya ${rName.toLowerCase()} yaz`;

  const wMap = {
    day: { bg: 0xa6b8bc, fog: 0.0021, sun: 1.85, cloud: 0xffffff },
    sunset: { bg: 0xd98a6c, fog: 0.0026, sun: 1.5, cloud: 0xffd1b3 },
    night: { bg: 0x1c2838, fog: 0.0025, sun: 0.58, cloud: 0x64748b },
    storm: { bg: 0x4b5563, fog: 0.0033, sun: 0.9, cloud: 0x9ca3af }
  };
  const w = wMap[GAME_CONFIG.weather] || wMap.day;
  scene.background = new THREE.Color(w.bg);
  scene.fog = new THREE.FogExp2(w.bg, w.fog);
  sun.intensity = w.sun;
  state.cloudTint = w.cloud;

  document.getElementById('top-soldiers-left').style.display = GAME_CONFIG.showLeaderboard ? 'flex' : 'none';
  document.getElementById('top-soldiers-right').style.display = GAME_CONFIG.showLeaderboard ? 'flex' : 'none';
  state.capeCache.clear();
}
applyTeamVisuals();

const crateUi = createMultiplierCrate({
  onMultiplierActivated: (team, mult, durationMs) => {
    const target = team === 'green' ? state.multGreen : state.multRed;
    target.value = mult;
    target.expiresAt = performance.now() + durationMs;
    pushFeed(team, `30sn ${mult}x CARPAN AKTIF!`);
  }
});

function triggerShake() {
  if (!GAME_CONFIG.screenShake) return;
  document.body.classList.remove('screen-shake');
  void document.body.offsetWidth;
  document.body.classList.add('screen-shake');
}

function getCapeMaterial(team, user) {
  const key = `${team}:${user?.id || user?.name || 'default'}`;
  if (state.capeCache.has(key)) return state.capeCache.get(key);
  const tCfg = GAME_CONFIG.teams[team];
  const tex = createCapeTexture(team, null, user?.name || '', tCfg.color, tCfg.capeDataUrl);
  const mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.65, metalness: 0.05 });
  state.capeCache.set(key, mat);
  if (user?.avatarUrl) {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => { mat.map = createCapeTexture(team, img, user?.name || '', tCfg.color, null); mat.needsUpdate = true; };
    img.src = user.avatarUrl;
  }
  return mat;
}

function recordUserSoldier(team, user, amount = 1) {
  const map = userSoldierCounts[team];
  const key = user?.id || user?.name || 'anon';
  const prev = map.get(key) || { name: user?.name || 'Asker', count: 0 };
  prev.name = user?.name || prev.name; prev.count += amount; map.set(key, prev);
}

function pushFeed(team, text, avatarUrl = null) {
  const el = document.createElement('div'); el.className = 'feed-item';
  if (avatarUrl) { const img = document.createElement('img'); img.className = 'feed-avatar'; img.src = avatarUrl; el.appendChild(img); }
  const span = document.createElement('span'); span.textContent = text; el.appendChild(span);
  const host = document.getElementById(team === 'green' ? 'feed-left' : 'feed-right');
  host.prepend(el);
  while (host.children.length > 4) host.removeChild(host.lastChild);
}

function spawnSoldier(team, user = { id: 'anon', name: 'Asker' }) {
  if (GAME_CONFIG.maxSoldiers > 0 && state.soldiers.length >= GAME_CONFIG.maxSoldiers) {
    const oldest = state.soldiers.shift();
    if (oldest?.group) scene.remove(oldest.group);
  }
  recordUserSoldier(team, user, 1);
  const accentHex = Number(GAME_CONFIG.teams[team].color.replace('#', '0x'));
  const rig = buildSoldierVisual(team, getCapeMaterial(team, user), accentHex, blenderEntries.soldier);
  const dir = team === 'green' ? 1 : -1;
  rig.group.position.set(-dir * (GAME_CONFIG.castleDistance - 9), 0.12, (Math.random() - 0.5) * 14);
  rig.group.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
  scene.add(rig.group);
  particles.emit(rig.group.position, { count: 8, colorHex: accentHex, speed: 6, upBias: 3, life: 0.55 });
  state.soldiers.push({ team, user, group: rig.group, mixer: rig.mixer, updateRig: rig.updateRig, hp: 100, attackCooldown: 0, phase: Math.random() * 8 });
  const spawnedObj = state.soldiers[state.soldiers.length - 1];
  if (user?.isRoundJoin) {
    camFocusTeam = team;
    camFocusType = 'join';
    camFocusEntity = spawnedObj;
    camFocusPos = rig.group.position.clone();
    camFocusUntil = performance.now() + 5000;
  } else if (performance.now() >= camFocusUntil) {
    camFocusTeam = team;
    camFocusType = 'join';
    camFocusEntity = spawnedObj;
    camFocusPos = rig.group.position.clone();
    camFocusUntil = performance.now() + 5000;
  }
}

function triggerSpecialGift(kind, team, userName = 'Yayinci') {
  const dir = team === 'green' ? 1 : -1;
  const startX = -dir * (GAME_CONFIG.castleDistance - 4);
  const targetX = dir * (GAME_CONFIG.castleDistance - 4);
  camFocusTeam = team;
  camFocusType = 'special';
  camFocusEntity = null;
  camFocusPos = new THREE.Vector3(startX, 6, 0);
  camFocusUntil = performance.now() + 5000;

  if (kind === 'cannon') {
    const cfg = GAME_CONFIG.specialGifts.cannon;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 8.5, 12), new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.85, roughness: 0.3 }));
    barrel.position.set(startX, 17, 0); barrel.rotation.z = -dir * 1.12; barrel.castShadow = true;
    scene.add(barrel);
    setTimeout(() => {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 12), new THREE.MeshBasicMaterial({ color: 0xff5500 }));
      ball.position.set(startX + dir * 4, 21, 0);
      scene.add(ball);
      particles.emit(ball.position, { count: 28, colorHex: 0xff7700, speed: 14, upBias: 8, life: 0.8 });
      state.cannons.push({ mesh: ball, barrel, team, damage: cfg.damage, progress: 0, startX: ball.position.x, targetX });
      pushFeed(team, `${userName}: ${cfg.giftName} (Dev Top!)`);
    }, 650);
  }

  if (kind === 'arrows') {
    const cfg = GAME_CONFIG.specialGifts.arrows;
    const arrows = [];
    for (let i = 0; i < 42; i += 1) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.6, 5), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
      m.position.set(dir * (10 + Math.random() * 58), 45 + Math.random() * 24, (Math.random() - 0.5) * 26);
      m.rotation.z = dir * 0.25;
      scene.add(m);
      arrows.push(m);
    }
    state.arrowRain.push({ arrows, team, kills: cfg.kills, life: 1.4 });
    camFocusPos = new THREE.Vector3(dir * 38, 6, 0);
    pushFeed(team, `${userName}: ${cfg.giftName} (Ok Yagmuru!)`);
  }

  if (kind === 'cavalry') {
    const cfg = GAME_CONFIG.specialGifts.cavalry;
    const col = Number(GAME_CONFIG.teams[team].color.replace('#', '0x'));
    for (let i = 0; i < cfg.count; i += 1) {
      const g = new THREE.Group();
      const horse = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.8, 1.2), new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 }));
      horse.position.y = 1.4; horse.castShadow = true;
      const rider = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.7, 8), new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 }));
      rider.position.y = 2.9; rider.castShadow = true;
      g.add(horse, rider);
      g.position.set(startX - dir * i * 3.5, 0.2, (Math.random() - 0.5) * 12);
      g.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      scene.add(g);
      const cavObj = { team, group: g, dir, targetX, value: cfg.soldierValue, phase: Math.random() * 6 };
      state.cavalry.push(cavObj);
      if (i === 0) camFocusEntity = cavObj;
    }
    recordUserSoldier(team, { id: userName, name: userName }, cfg.count * cfg.soldierValue);
    pushFeed(team, `${userName}: ${cfg.giftName} (${cfg.count} Atli)`);
  }

  if (kind === 'golem') {
    const cfg = GAME_CONFIG.specialGifts.golem;
    let g, mixer = null;
    if (blenderEntries.golem?.scene) {
      const rig = cloneBlenderRig(blenderEntries.golem, { scale: 2.2 });
      g = rig.root; mixer = rig.mixer;
    } else {
      g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.DodecahedronGeometry(3.6, 1), new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.95 }));
      body.position.y = 4.2; body.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.2, 2.4), new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 }));
      head.position.y = 8.4; head.castShadow = true;
      g.add(body, head);
    }

    const labelCanvas = document.createElement('canvas'); labelCanvas.width = 256; labelCanvas.height = 64;
    const lctx = labelCanvas.getContext('2d');
    lctx.fillStyle = 'rgba(0,0,0,0.65)'; lctx.fillRect(10, 8, 236, 48);
    lctx.fillStyle = '#fde047'; lctx.font = 'bold 26px sans-serif'; lctx.textAlign = 'center'; lctx.textBaseline = 'middle';
    lctx.fillText(userName.slice(0, 14), 128, 32);
    const labelTex = new THREE.CanvasTexture(labelCanvas); labelTex.colorSpace = THREE.SRGBColorSpace;
    const labelSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex, transparent: true }));
    labelSprite.scale.set(9, 2.2, 1); labelSprite.position.y = 11.4;
    g.add(labelSprite);

    g.position.set(startX, 0.2, 0);
    scene.add(g);
    const golemObj = { team, userName, group: g, mixer, dir, targetX, hp: cfg.hp, damage: cfg.damage, smokeTimer: 0 };
    state.golems.push(golemObj);
    camFocusEntity = golemObj;
    pushFeed(team, `${userName}: ${cfg.giftName} (Dev Tas Adam)`);
  }
}


function getCastleThemeColors() {
  const greenHex = (GAME_CONFIG.greenCastleColor || GAME_CONFIG.teamGreenColor || '#22c55e');
  const redHex = (GAME_CONFIG.redCastleColor || GAME_CONFIG.teamRedColor || '#ef4444');
  return { green: greenHex, red: redHex };
}

function applyVictoryTheme(winnerTeam) {
  const theme = getCastleThemeColors();
  const color = winnerTeam === 'green' ? theme.green : theme.red;
  const banner = document.getElementById('win-banner') || document.getElementById('victory-banner') || document.querySelector('.victory-banner');
  if (banner) {
    banner.style.borderColor = color;
    banner.style.boxShadow = `0 0 36px ${color}88, 0 12px 32px rgba(0,0,0,0.65)`;
    banner.style.background = `linear-gradient(135deg, rgba(12,16,24,0.92), ${color}44)`;
    const title = banner.querySelector('h1, h2, .title, .victory-title');
    if (title) {
      title.style.color = color;
      title.style.textShadow = `0 0 22px ${color}aa`;
    }
  }
  document.documentElement.style.setProperty('--victory-color', color);
  document.documentElement.style.setProperty('--green-castle-color', theme.green);
  document.documentElement.style.setProperty('--red-castle-color', theme.red);
}

function notifyCastleDamaged(team, now = performance.now()) {
  damagedCastleTeam = team;
  damagedCastleUntil = now + 2200;
  lastDamagedCastleTime[team] = now;
}

function resetRound() {
  state.soldiers.forEach((s) => scene.remove(s.group));
  state.cavalry.forEach((c) => scene.remove(c.group));
  state.golems.forEach((g) => scene.remove(g.group));
  state.cannons.forEach((c) => { scene.remove(c.mesh); scene.remove(c.barrel); });
  state.arrowRain.forEach((r) => r.arrows.forEach((a) => scene.remove(a)));
  state.soldiers = []; state.cavalry = []; state.golems = []; state.cannons = []; state.arrowRain = [];
  queue.clear();
  userSoldierCounts.green.clear(); userSoldierCounts.red.clear();
  roundJoinedUsers.clear();
  roundFollowedUsers.clear();
  roundFollowCountByTeam.green = 0;
  roundFollowCountByTeam.red = 0;
  camFocusTeam = null; camFocusUntil = 0; camFocusPos = null; camFocusEntity = null; camFocusType = null;
  damagedCastleTeam = null; damagedCastleUntil = 0; lastDamagedCastleTime = { green: 0, red: 0 };
  likeBuckets.clear();
  state.multGreen = { value: 1, expiresAt: 0 };
  state.multRed = { value: 1, expiresAt: 0 };
  crateUi.resetCrate();
  state.hpGreen = GAME_CONFIG.castleMaxHp;
  state.hpRed = GAME_CONFIG.castleMaxHp;
  state.finished = false;
  for (const castle of [greenCastle, redCastle]) {
    for (const p of castle.parts) {
      p.dropped = false;
      p.landed = false;
      p.vel.set((castle === greenCastle ? 1 : -1) * (5 + Math.random() * 8), 3 + Math.random() * 5, (Math.random() - 0.5) * 12);
      p.angVel.set((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3);
    }
  }
  state.rebuildPhase = true;
  state.rebuildProgress = 0;
  state.round += 1;
  document.getElementById('win-banner').classList.remove('open');
  document.getElementById('status-line').textContent = `Tur ${state.round} — Kaleler yeniden insa ediliyor`;
}

function routeNormalizedEvent(event) {
  const now = performance.now();
  const gName = (GAME_CONFIG.teams.green.name || '').toLowerCase();
  const rName = (GAME_CONFIG.teams.red.name || '').toLowerCase();

  if (event.type === 'comment') {
    const t = event.text.trim().toLowerCase();
    const wantsGreen = t === '1' || t === 'yesil' || t === 'yeşil' || (gName && t === gName);
    const wantsRed = t === '2' || t === 'kirmizi' || t === 'kırmızı' || (rName && t === rName);
    if (!wantsGreen && !wantsRed) return;

    const chosenTeam = wantsGreen ? 'green' : 'red';
    const existingRoundTeam = roundJoinedUsers.get(event.user.id);

    if (existingRoundTeam) {
      userTeams.set(event.user.id, existingRoundTeam);
      const label = existingRoundTeam === 'green' ? 'Yeşil' : 'Kırmızı';
      document.getElementById('status-line').textContent =
        `${event.user.name} bu tur zaten ${label} takımda girdi (1/2 spam engellendi).`;
      return;
    }

    bindTeamForUser(event.user, chosenTeam);
    const joinBase = Math.max(1, Number(GAME_CONFIG.roundJoinSoldiers) || 5);
    const joinMult = getActiveMultiplier(chosenTeam);
    const joinTotal = joinBase * joinMult;
    for (let i = 0; i < joinTotal; i += 1) {
      queue.enqueue({ action: chosenTeam === 'green' ? 'spawn_green' : 'spawn_red', user: { ...event.user, isRoundJoin: i === 0 }, fake: event.fake });
    }
    pushFeed(chosenTeam, `${event.user.name}: +${joinTotal} (tur girişi${joinMult > 1 ? ` ${joinMult}x` : ''})`, event.user.avatarUrl);
    return;
  }

  if (event.type === 'like') {
    const team = resolveTeamForUser(event.user);
    if (!team) return;
    const bucketKey = normalizeUserKey(event.user);
    const prev = likeBuckets.get(bucketKey) ?? likeBuckets.get(event.user.id) ?? 0;
    const next = prev + Math.max(1, event.count);
    const step = Math.max(1, GAME_CONFIG.likesPerSoldier || 100);
    const triggers = Math.floor(next / step);
    likeBuckets.set(bucketKey, next % step);
    if (triggers > 0) {
      const rewardPerTrigger = Math.max(1, GAME_CONFIG.likeRewardSoldiers || 15);
      const mult = getActiveMultiplier(team, now);
      const total = triggers * rewardPerTrigger * mult;
      const maxPerBurst = 250;
      const enqueueCount = Math.min(total, maxPerBurst);
      for (let i = 0; i < enqueueCount; i += 1) {
        queue.enqueue({ action: `spawn_${team}`, user: event.user, fake: event.fake });
      }
      if (!camFocusTeam || now >= camFocusUntil) {
        camFocusTeam = team;
        camFocusUntil = now + 2200;
      }
      pushFeed(team, `${event.user.name}: +${total} beğeni`, event.user.avatarUrl);
    }
    return;
  }
  if (event.type === 'follow') {
    const keysToCheck = getFollowKeys(event.user);
    const team = userTeams.get(event.user.id) || roundJoinedUsers.get(event.user.id);
    if (GAME_CONFIG.requireTeamForFollow && !team) {
      document.getElementById('status-line').textContent = `${event.user.name} takip etti ama once 1 veya 2 yazip taraf secmeli!`;
      return;
    }
    const activeTeam = team || 'green';
    const alreadyUsed = keysToCheck.some((k) => roundFollowedUsers.has(k));
    if (alreadyUsed) {
      const statusEl = document.getElementById('status-line');
      if (statusEl) {
        statusEl.textContent = `Takip spam engellendi: ${event.user.name} bu tur zaten takip hakkini kullandi.`;
      }
      pushFeed(activeTeam, `${event.user.name}: takip spam engellendi`, event.user.avatarUrl);
      return;
    }
    keysToCheck.forEach((k) => roundFollowedUsers.add(k));
    roundFollowCountByTeam[activeTeam] = (roundFollowCountByTeam[activeTeam] || 0) + 1;
    const reward = Math.max(1, GAME_CONFIG.followRewardSoldiers || 25);
    const mult = getActiveMultiplier(activeTeam, now);
    const total = reward * mult;
    for (let i = 0; i < total; i += 1) queue.enqueue({ action: `spawn_${activeTeam}`, user: event.user, fake: event.fake });
    camFocusTeam = activeTeam;
    camFocusUntil = now + 3200;
    pushFeed(activeTeam, `${event.user.name}: takip +${total}`, event.user.avatarUrl);
    return;
  }

  if (event.type === 'gift') {
    const team = userTeams.get(event.user.id);
    if (GAME_CONFIG.requireTeamForGifts && !team) {
      document.getElementById('status-line').textContent = `${event.user.name} hediye atti ama once 1 veya 2 yazip taraf secmeli!`;
      return;
    }
    const activeTeam = team || 'green';
    const gNameGift = (event.gift?.name || '').trim().toLowerCase();
    const mapping = Object.values(GAME_CONFIG.giftMappings || {}).find(
      (m) => (m?.giftName || '').trim().toLowerCase() === gNameGift
    );
    const mult = getActiveMultiplier(activeTeam, now);

    const crateNames = (GAME_CONFIG.crateGiftNames || [])
      .map((s) => String(s).trim().toLowerCase())
      .filter(Boolean);
    const isCrateGift = mapping?.action === 'crate' || crateNames.some((n) => gNameGift === n);

    if (isCrateGift) {
      crateUi.openCrate(activeTeam, GAME_CONFIG.multiplierDurationMs || 30000);
      pushFeed(activeTeam, `${event.user.name}: ${event.gift.name} -> KASA!`, event.user.avatarUrl);
      return;
    }

    const sg = GAME_CONFIG.specialGifts;
    if (gNameGift === (sg.cannon.giftName || '').trim().toLowerCase()) { triggerSpecialGift('cannon', activeTeam, event.user.name); return; }
    if (gNameGift === (sg.arrows.giftName || '').trim().toLowerCase()) { triggerSpecialGift('arrows', activeTeam, event.user.name); return; }
    if (gNameGift === (sg.cavalry.giftName || '').trim().toLowerCase()) { triggerSpecialGift('cavalry', activeTeam, event.user.name); return; }
    if (gNameGift === (sg.golem.giftName || '').trim().toLowerCase()) { triggerSpecialGift('golem', activeTeam, event.user.name); return; }

    if (mapping) {
      if (mapping.action === 'cannon' || mapping.action === 'arrows' || mapping.action === 'cavalry' || mapping.action === 'golem') {
        triggerSpecialGift(mapping.action, activeTeam, event.user.name);
        return;
      }
      const total = Math.max(1, Number(mapping.count) || 1) * Math.max(1, event.count || 1) * mult;
      for (let i = 0; i < total; i += 1) queue.enqueue({ action: `spawn_${activeTeam}`, user: event.user, fake: event.fake });
      camFocusTeam = activeTeam;
      camFocusUntil = now + 3400;
      if (!event._silentFeed) pushFeed(activeTeam, `${event.user.name}: ${event.gift.name} +${total}`, event.user.avatarUrl);
    } else {
      const total = Math.max(1, event.count || 1) * mult;
      for (let i = 0; i < total; i += 1) queue.enqueue({ action: `spawn_${activeTeam}`, user: event.user, fake: event.fake });
      pushFeed(activeTeam, `${event.user.name}: ${event.gift.name} +${total}`, event.user.avatarUrl);
    }
  }
}

export function onLiveEvent(input) {
  const event = normalizeLiveEvent(input);
  if (!event) return { ok: false };
  if (input?.forceTeam === 'green' || input?.forceTeam === 'red') {
    userTeams.set(event.user.id, input.forceTeam);
    roundJoinedUsers.set(event.user.id, input.forceTeam);
  }
  if (input?.silentFeed) {
    event._silentFeed = true;
  }
  routeNormalizedEvent(event);
  return { ok: true };
}

function toggleLiveBridge(connect) {
  if (!connect) {
    try { bridgeSocket?.send(JSON.stringify({ type: 'disconnect' })); } catch (_) {}
    bridgeSocket?.close();
    bridgeSocket = null;
    bridgeConnected = false;
    bridgeStatusText = 'Baglanti kesildi';
    return;
  }
  try {
    bridgeStatusText = 'Baglaniyor...';
    const ws = new WebSocket(GAME_CONFIG.liveBridgeUrl); bridgeSocket = ws;
    ws.onopen = () => { bridgeConnected = true; bridgeStatusText = `Bagli (${GAME_CONFIG.liveUsername || 'yayin'})`; ws.send(JSON.stringify({ type: 'subscribe', username: GAME_CONFIG.liveUsername })); };
    ws.onmessage = (m) => {
      try {
        const payload = JSON.parse(m.data);
        if (payload?.type === 'bridge_status') {
          if (payload.status === 'connected') {
            bridgeConnected = true;
            bridgeStatusText = `Bagli (@${payload.username || GAME_CONFIG.liveUsername})`;
          } else if (payload.status === 'connecting') {
            bridgeStatusText = `Baglaniliyor (@${payload.username || GAME_CONFIG.liveUsername})...`;
          } else if (payload.status === 'error') {
            bridgeConnected = false;
            bridgeStatusText = `Hata: ${payload.message || 'Baglanamadi'}`;
          } else {
            bridgeConnected = false;
            bridgeStatusText = 'Baglanti kesildi';
          }
          return;
        }
        if (payload?.type === 'reset_follow_locks') { roundFollowedUsers.clear(); return; }
        onLiveEvent({ ...payload, fake: false });
      } catch (_) {}
    };
    ws.onerror = () => { bridgeConnected = false; bridgeStatusText = 'Kopruye ulasilamadi'; };
  } catch (err) { bridgeStatusText = err.message; }
}

const ui = createUiOverlay({
  onNewRound: resetRound,
  onConfigChange: () => {
    applyTeamVisuals();
    state.hpGreen = Math.min(state.hpGreen, GAME_CONFIG.castleMaxHp);
    state.hpRed = Math.min(state.hpRed, GAME_CONFIG.castleMaxHp);
  },
  onEmitFake: onLiveEvent,
  onOpenCrate: (team) => crateUi.openCrate(team, GAME_CONFIG.multiplierDurationMs),
  onTriggerSpecial: triggerSpecialGift,
  onToggleBridge: toggleLiveBridge,
  getBridgeState: () => ({ connected: bridgeConnected, statusText: bridgeStatusText }),
  getRoundHistory: () => roundHistory
});

const keys = new Set();
let dragMode = null, lastPointer = { x: 0, y: 0 };
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyR' && !ui.isOpen()) { GAME_CONFIG.autoCamera = true; manualOverrideUntil = 0; camFocusUntil = 0; damagedCastleUntil = 0; }
  if (e.code === 'Enter' && state.finished && !ui.isOpen()) { e.preventDefault(); startNextRoundNow(); }
  if (e.code === 'Space' && !ui.isOpen()) { manualOverrideUntil = performance.now() + 2500; camTarget.copy(DEFAULT_CAM_TARGET); camYaw = 0; camPitch = -0.42; camera.position.copy(DEFAULT_CAM_POS); }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
renderer.domElement.addEventListener('pointerdown', (e) => { touchManualCameraOverride(); dragMode = e.button === 2 ? 'look' : 'pan'; lastPointer = { x: e.clientX, y: e.clientY }; manualOverrideUntil = performance.now() + 20000; });
window.addEventListener('pointerup', () => { dragMode = null; });
window.addEventListener('pointermove', (e) => {
  if (!dragMode) return;
  const dx = e.clientX - lastPointer.x, dy = e.clientY - lastPointer.y;
  lastPointer = { x: e.clientX, y: e.clientY };
  if (dragMode === 'look') { camYaw -= dx * 0.005; camPitch = Math.max(-1.25, Math.min(0.25, camPitch - dy * 0.005)); }
  else {
    const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
    const fwd = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    camTarget.addScaledVector(right, -dx * 0.22); camTarget.addScaledVector(fwd, dy * 0.22);
  }
});
renderer.domElement.addEventListener('wheel', (e) => {
  manualOverrideUntil = performance.now() + 20000;
  const dir = new THREE.Vector3().subVectors(camTarget, camera.position).normalize();
  camera.position.addScaledVector(dir, -e.deltaY * 0.07);
}, { passive: true });


function touchManualCameraOverride() {
  if (!GAME_CONFIG.autoCamera) return;
  manualOverrideUntil = performance.now() + 20000;
}

function updateCamera(dt, now) {
  const manualMove = keys.has('KeyW') || keys.has('KeyA') || keys.has('KeyS') || keys.has('KeyD') || keys.has('KeyQ') || keys.has('KeyE') || keys.has('ArrowUp') || keys.has('ArrowDown') || keys.has('ArrowLeft') || keys.has('ArrowRight');
  if (manualMove) manualOverrideUntil = now + 20000;

  if (now < manualOverrideUntil) {
    const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 110 : 48) * dt;
    const fwd = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
    if (keys.has('KeyW') || keys.has('ArrowUp')) camTarget.addScaledVector(fwd, speed);
    if (keys.has('KeyS') || keys.has('ArrowDown')) camTarget.addScaledVector(fwd, -speed);
    if (keys.has('KeyD') || keys.has('ArrowRight')) camTarget.addScaledVector(right, speed);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) camTarget.addScaledVector(right, -speed);
    if (keys.has('KeyQ')) camYaw += 1.4 * dt;
    if (keys.has('KeyE')) camYaw -= 1.4 * dt;
    const dist = Math.max(8, Math.min(340, camera.position.distanceTo(camTarget)));
    camera.position.copy(camTarget).add(new THREE.Vector3(Math.sin(camYaw) * Math.cos(camPitch) * dist, -Math.sin(camPitch) * dist, Math.cos(camYaw) * Math.cos(camPitch) * dist));
    camera.lookAt(camTarget);
    return;
  }

  if (!GAME_CONFIG.autoCamera) return;

  // 1) Oyuncu girerse veya ozel yetenek (Dev Tas Adam, Atli Birlik, Dev Top, Ok Yagmuru) atilirsa 5 saniye onu goster
  if (now < camFocusUntil && camFocusTeam) {
    const dir = camFocusTeam === 'green' ? 1 : -1;
    let targetPt = null;
    if (camFocusEntity?.group?.parent) {
      targetPt = camFocusEntity.group.position.clone();
    } else if (camFocusType === 'special' && state.cannons.length > 0) {
      targetPt = state.cannons[state.cannons.length - 1].mesh.position.clone();
    } else if (camFocusPos) {
      targetPt = camFocusPos.clone();
    } else {
      const sample = state.soldiers.find((s) => s.team === camFocusTeam);
      targetPt = sample ? sample.group.position.clone() : new THREE.Vector3(-dir * 45, 3, 0);
    }
    const isSpecial = camFocusType === 'special';
    const desiredPos = new THREE.Vector3(
      targetPt.x - dir * (isSpecial ? 22 : 16),
      isSpecial ? 16 : 11,
      targetPt.z + (isSpecial ? 28 : 20)
    );
    const desiredTarget = new THREE.Vector3(targetPt.x + dir * 6, isSpecial ? 4.5 : 3.2, targetPt.z);
    camera.position.lerp(desiredPos, Math.min(1, dt * 3.2));
    camTarget.lerp(desiredTarget, Math.min(1, dt * 3.8));
    camera.lookAt(camTarget);
    return;
  }

  // 2) Cani azalan kaleye kilitlen
  if (now < damagedCastleUntil && damagedCastleTeam) {
    const castleX = damagedCastleTeam === 'green' ? -GAME_CONFIG.castleDistance : GAME_CONFIG.castleDistance;
    const outDir = damagedCastleTeam === 'green' ? -1 : 1;
    const desiredPos = new THREE.Vector3(castleX + outDir * 30, 27, 44);
    const desiredTarget = new THREE.Vector3(castleX - outDir * 6, 9.5, 0);
    camera.position.lerp(desiredPos, Math.min(1, dt * 2.4));
    camTarget.lerp(desiredTarget, Math.min(1, dt * 2.8));
    camera.lookAt(camTarget);
    return;
  }

  // 3) Can azalmiyorsa ortayi yandan savasi izleyecek sekilde goster
  let midX = 0, midZ = 0;
  if (state.soldiers.length > 0) {
    for (const s of state.soldiers) {
      midX += s.group.position.x;
      midZ += s.group.position.z;
    }
    midX = Math.max(-28, Math.min(28, midX / state.soldiers.length));
    midZ /= state.soldiers.length;
  }
  const desiredPos = new THREE.Vector3(midX, 34, midZ + 78);
  const desiredTarget = new THREE.Vector3(midX, 4.5, midZ);
  camera.position.lerp(desiredPos, Math.min(1, dt * 1.8));
  camTarget.lerp(desiredTarget, Math.min(1, dt * 2.0));
  camera.lookAt(camTarget);
}

function updateSegmentedBar(fills, ratio, isReverse = false) {
  for (let i = 0; i < fills.length; i += 1) {
    const segIdx = isReverse ? fills.length - 1 - i : i;
    const pct = Math.max(0, Math.min(1, (ratio - segIdx / fills.length) * fills.length));
    fills[i].style.width = `${pct * 100}%`;
  }
}

function updateMultiplierBadges(now) {
  for (const [m, bId, tId, fId] of [
    [state.multGreen, 'mult-green', 'mult-green-txt', 'mult-green-fill'],
    [state.multRed, 'mult-red', 'mult-red-txt', 'mult-red-fill']
  ]) {
    const badge = document.getElementById(bId);
    if (now < m.expiresAt) {
      badge.classList.add('active');
      document.getElementById(tId).textContent = `${m.value}x`;
      document.getElementById(fId).style.width = `${Math.max(0, Math.min(100, ((m.expiresAt - now) / GAME_CONFIG.multiplierDurationMs) * 100))}%`;
    } else badge.classList.remove('active');
  }
}

function updateCastleDestructionAndRebuild(dt) {
  const stepPartPhysics = (castle, ratio, isGreen) => {
    const worldOrigin = castle.group.position;
    for (const p of castle.parts) {
      const shouldDrop = ratio <= p.dropThreshold;
      if (shouldDrop && !p.dropped) {
        p.dropped = true;
        const worldPos = p.basePos.clone().add(worldOrigin);
        particles.emit(worldPos, {
          count: p.isTower ? 22 : 10,
          colorHex: p.isTower ? 0xfacc15 : 0xd6d3d1,
          speed: p.isTower ? 13 : 8,
          upBias: p.isTower ? 7 : 4,
          life: 1.05,
          spread: p.isTower ? 4.2 : 2.1
        });
        if (p.isTower) triggerShake();
      }

      if (!p.dropped) {
        p.mesh.position.lerp(p.basePos, Math.min(1, dt * 8));
        p.mesh.rotation.x = THREE.MathUtils.lerp(p.mesh.rotation.x, p.baseRot.x, Math.min(1, dt * 8));
        p.mesh.rotation.z = THREE.MathUtils.lerp(p.mesh.rotation.z, p.baseRot.z, Math.min(1, dt * 8));
        continue;
      }

      if (!p.landed) {
        p.vel.y -= 28.5 * dt;
        p.mesh.position.x += p.vel.x * dt;
        p.mesh.position.y += p.vel.y * dt;
        p.mesh.position.z += p.vel.z * dt;
        p.mesh.rotation.x += p.angVel.x * dt;
        p.mesh.rotation.y += p.angVel.y * dt;
        p.mesh.rotation.z += p.angVel.z * dt;

        const floorY = -p.basePos.y * 0.72 + (p.isTower ? -4.5 : 0.4);
        if (p.mesh.position.y <= floorY) {
          p.mesh.position.y = floorY;
          if (Math.abs(p.vel.y) > 4.2) {
            p.vel.y = -p.vel.y * 0.28;
            p.vel.x *= 0.62;
            p.vel.z *= 0.62;
            p.angVel.multiplyScalar(0.55);
            particles.emit(
              new THREE.Vector3(worldOrigin.x + p.mesh.position.x, worldOrigin.y + floorY + 0.8, worldOrigin.z + p.mesh.position.z),
              { count: 7, colorHex: 0xa8a29e, speed: 6, upBias: 3, life: 0.75, spread: 2.2 }
            );
          } else {
            p.landed = true;
            p.vel.set(0, 0, 0);
            p.angVel.set(0, 0, 0);
          }
        }
      }
    }

    if (ratio < 0.75 && Math.random() < (1 - ratio) * 0.45) {
      particles.emit(
        new THREE.Vector3(
          worldOrigin.x + (Math.random() - 0.5) * 14,
          worldOrigin.y + 4 + Math.random() * 12,
          worldOrigin.z + (Math.random() - 0.5) * 14
        ),
        { count: 2, colorHex: isGreen ? 0x86efac : 0xfca5a5, speed: 4, upBias: 4, life: 0.9 }
      );
    }
  };

  if (state.rebuildPhase) {
    state.rebuildProgress = Math.min(1, state.rebuildProgress + dt * 0.85);
    for (const castle of [greenCastle, redCastle]) {
      for (const p of castle.parts) {
        p.dropped = false;
        p.landed = false;
        p.mesh.position.lerp(p.basePos, Math.min(1, dt * 6.2));
        p.mesh.rotation.x = THREE.MathUtils.lerp(p.mesh.rotation.x, p.baseRot.x, Math.min(1, dt * 6.2));
        p.mesh.rotation.y = THREE.MathUtils.lerp(p.mesh.rotation.y, p.baseRot.y, Math.min(1, dt * 6.2));
        p.mesh.rotation.z = THREE.MathUtils.lerp(p.mesh.rotation.z, p.baseRot.z, Math.min(1, dt * 6.2));
      }
    }
    if (state.rebuildProgress >= 1) state.rebuildPhase = false;
    return;
  }

  stepPartPhysics(greenCastle, state.hpGreen / GAME_CONFIG.castleMaxHp, true);
  stepPartPhysics(redCastle, state.hpRed / GAME_CONFIG.castleMaxHp, false);
}

let nextRoundTimer = 0;
function startNextRoundNow() {
  if (!state.finished) return;
  clearTimeout(nextRoundTimer);
  nextRoundTimer = 0;
  resetRound();
}

const winNextBtn = document.getElementById('win-next-btn');
winNextBtn?.addEventListener('click', startNextRoundNow);

function triggerWinAndNextRound(greenWon) {
  state.finished = true;
  clearTimeout(nextRoundTimer);
  const winnerTeam = greenWon ? 'green' : 'red';
  if (greenWon) state.winsGreen += 1; else state.winsRed += 1;
  const gName = (GAME_CONFIG.teams.green.name || 'YEŞİL').toUpperCase();
  const rName = (GAME_CONFIG.teams.red.name || 'KIRMIZI').toUpperCase();
  const winnerName = greenWon ? gName : rName;
  const loserCastleLabel = greenWon ? `${GAME_CONFIG.teams.red.name || 'Kırmızı'} Kule Yıkıldı!` : `${GAME_CONFIG.teams.green.name || 'Yeşil'} Kule Yıkıldı!`;
  roundHistory.unshift({ round: state.round, winner: `${winnerName} ORDU`, remainingHp: Math.round(greenWon ? state.hpGreen : state.hpRed) });

  const banner = document.getElementById('win-banner');
  if (banner) {
    banner.classList.toggle('red-win', !greenWon);
    const titleEl = document.getElementById('win-title');
    const subEl = document.getElementById('win-sub');
    if (titleEl) titleEl.textContent = `${winnerName} ORDU KAZANDI`;
    if (subEl) subEl.textContent = loserCastleLabel;
    banner.classList.add('open');
  }
  try { applyVictoryTheme(winnerTeam); } catch (_) {}
  try { pushFeed(winnerTeam, `🏆 ${loserCastleLabel} (${winnerName} Kazandı!)`); } catch (_) {}
  const statusEl = document.getElementById('status-line');
  if (statusEl) statusEl.textContent = `${loserCastleLabel} — ${winnerName} ORDU KAZANDI!`;
  triggerShake();
  startConfetti(4200);
  nextRoundTimer = setTimeout(startNextRoundNow, GAME_CONFIG.slowMoFinish ? 6800 : 5200);
}

let lastTime = performance.now(), lastLbRender = 0;
function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const dt = state.finished && GAME_CONFIG.slowMoFinish ? rawDt * 0.35 : rawDt;

  clouds.update(dt, state.cloudTint || 0xffffff);
  particles.update(dt);
  if (greenCastle.mixer) greenCastle.mixer.update(dt);
  if (redCastle.mixer) redCastle.mixer.update(dt);

  if (!ui.isOpen()) {
    updateCamera(rawDt, now);
    updateCastleDestructionAndRebuild(dt);

    if (!state.finished && !state.rebuildPhase && now - state.lastActionMs >= GAME_CONFIG.actionIntervalMs) {
      const batch = Math.min(8, Math.max(1, Math.ceil(queue.items.length / 40)));
      for (let b = 0; b < batch; b += 1) {
        const item = queue.shift();
        if (!item) break;
        state.lastActionMs = now;
        if (item.action === 'spawn_green') spawnSoldier('green', item.user);
        if (item.action === 'spawn_red') spawnSoldier('red', item.user);
      }
    }

    const greens = state.soldiers.filter((s) => s.team === 'green');
    const reds = state.soldiers.filter((s) => s.team === 'red');

    for (let i = state.soldiers.length - 1; i >= 0; i -= 1) {
      const s = state.soldiers[i];
      const enemies = s.team === 'green' ? reds : greens;
      const enemyCastleX = s.team === 'green' ? GAME_CONFIG.castleDistance : -GAME_CONFIG.castleDistance;
      const dir = s.team === 'green' ? 1 : -1;
      s.attackCooldown = Math.max(0, s.attackCooldown - dt);
      s.phase += dt;
      if (s.mixer) s.mixer.update(dt);

      const nearest = enemies[0];
      let attacking = false;
      if (nearest && Math.abs(nearest.group.position.x - s.group.position.x) < 2.6) {
        attacking = true;
        if (s.attackCooldown <= 0) {
          nearest.hp -= 40; s.attackCooldown = 0.65;
          particles.emit(nearest.group.position, { count: 4, colorHex: 0xfde047, speed: 5, upBias: 3, life: 0.35 });
        }
      } else if (Math.abs(enemyCastleX - s.group.position.x) > 9.5) {
        s.group.position.x += dir * 11.5 * dt;
      } else if (s.attackCooldown <= 0 && !state.finished) {
        attacking = true;
        s.attackCooldown = 0.75;
        if (s.team === 'green') { state.hpRed = Math.max(0, state.hpRed - 340); notifyCastleDamaged('red', now); }
        else { state.hpGreen = Math.max(0, state.hpGreen - 340); notifyCastleDamaged('green', now); }
        particles.emit(new THREE.Vector3(enemyCastleX, 4, s.group.position.z), { count: 3, colorHex: 0xd4af37, speed: 5, upBias: 3, life: 0.4 });
      }
      s.updateRig?.(s.phase, attacking);
      if (s.hp <= 0) {
        particles.emit(s.group.position, { count: 10, colorHex: 0x94a3b8, speed: 7, upBias: 4, life: 0.6 });
        scene.remove(s.group); state.soldiers.splice(i, 1);
      }
    }

    for (let i = state.cannons.length - 1; i >= 0; i -= 1) {
      const c = state.cannons[i];
      c.progress = Math.min(1, c.progress + dt * 0.9);
      c.mesh.position.x = THREE.MathUtils.lerp(c.startX, c.targetX, c.progress);
      c.mesh.position.y = 21 + Math.sin(c.progress * Math.PI) * 24 - c.progress * 10;
      particles.emit(c.mesh.position, { count: 3, colorHex: 0xff9900, speed: 2, upBias: 1, life: 0.35 });
      if (c.progress >= 1) {
        if (c.team === 'green') { state.hpRed = Math.max(0, state.hpRed - c.damage); notifyCastleDamaged('red', now); }
        else { state.hpGreen = Math.max(0, state.hpGreen - c.damage); notifyCastleDamaged('green', now); }
        particles.emit(c.mesh.position, { count: 48, colorHex: 0xff5500, speed: 20, upBias: 12, life: 1.0 });
        triggerShake();
        scene.remove(c.mesh); scene.remove(c.barrel);
        state.cannons.splice(i, 1);
      }
    }

    for (let i = state.arrowRain.length - 1; i >= 0; i -= 1) {
      const r = state.arrowRain[i];
      r.life -= dt;
      for (const a of r.arrows) a.position.y -= 55 * dt;
      if (r.life <= 0) {
        const enemies = state.soldiers.filter((s) => s.team !== r.team);
        let killed = 0;
        while (killed < r.kills && enemies.length > 0) {
          const victim = enemies.pop();
          const idx = state.soldiers.indexOf(victim);
          if (idx >= 0) {
            particles.emit(victim.group.position, { count: 8, colorHex: 0xfde047, speed: 6, upBias: 4, life: 0.45 });
            scene.remove(victim.group); state.soldiers.splice(idx, 1); killed += 1;
          }
        }
        r.arrows.forEach((a) => scene.remove(a));
        state.arrowRain.splice(i, 1);
      }
    }

    for (let i = state.cavalry.length - 1; i >= 0; i -= 1) {
      const c = state.cavalry[i];
      c.phase += dt * 14;
      c.group.position.x += c.dir * 26 * dt;
      c.group.position.y = 0.2 + Math.abs(Math.sin(c.phase)) * 0.55;
      if (Math.random() < 0.5) particles.emit(c.group.position, { count: 2, colorHex: 0xc2a382, speed: 3, upBias: 2, life: 0.45 });
      if (Math.abs(c.targetX - c.group.position.x) < 10) {
        if (c.team === 'green') { state.hpRed = Math.max(0, state.hpRed - c.value * 450); notifyCastleDamaged('red', now); }
        else { state.hpGreen = Math.max(0, state.hpGreen - c.value * 450); notifyCastleDamaged('green', now); }
        scene.remove(c.group); state.cavalry.splice(i, 1);
      }
    }

    for (let i = state.golems.length - 1; i >= 0; i -= 1) {
      const g = state.golems[i];
      if (g.mixer) g.mixer.update(dt);
      g.smokeTimer += dt;
      if (g.smokeTimer > 0.14) {
        g.smokeTimer = 0;
        particles.emit(new THREE.Vector3(g.group.position.x, 2.2, g.group.position.z), { count: 4, colorHex: 0x78716c, speed: 3.5, upBias: 3.5, life: 0.95 });
      }
      const enemies = state.soldiers.filter((s) => s.team !== g.team);
      const near = enemies[0];
      if (near && Math.abs(near.group.position.x - g.group.position.x) < 4.5) {
        g.hp -= 120 * dt;
        near.hp -= 280 * dt;
      } else if (Math.abs(g.targetX - g.group.position.x) > 10.5) {
        g.group.position.x += g.dir * 7.8 * dt;
      } else {
        if (g.team === 'green') { state.hpRed = Math.max(0, state.hpRed - g.damage * dt); notifyCastleDamaged('red', now); }
        else { state.hpGreen = Math.max(0, state.hpGreen - g.damage * dt); notifyCastleDamaged('green', now); }
      }
      if (g.hp <= 0) { scene.remove(g.group); state.golems.splice(i, 1); }
    }

    if (!state.finished && (state.hpGreen <= 0 || state.hpRed <= 0)) triggerWinAndNextRound(state.hpRed <= 0);
  }

  const gCount = state.soldiers.filter((s) => s.team === 'green').length;
  const rCount = state.soldiers.length - gCount;
  const ratioG = state.hpGreen / GAME_CONFIG.castleMaxHp;
  const ratioR = state.hpRed / GAME_CONFIG.castleMaxHp;

  document.getElementById('cnt-green').textContent = gCount.toLocaleString('tr-TR');
  document.getElementById('cnt-red').textContent = rCount.toLocaleString('tr-TR');
  document.getElementById('wins-green').textContent = String(state.winsGreen);
  document.getElementById('wins-red').textContent = String(state.winsRed);
  document.getElementById('hud-hp-green').textContent = Math.round(state.hpGreen).toLocaleString('tr-TR');
  document.getElementById('hud-hp-red').textContent = Math.round(state.hpRed).toLocaleString('tr-TR');
  updateSegmentedBar(segFillsGreen, ratioG, false);
  updateSegmentedBar(segFillsRed, ratioR, true);
  updateMultiplierBadges(now);

  if (now - lastLbRender > 220 && GAME_CONFIG.showLeaderboard) {
    lastLbRender = now;
    const renderSide = (team, id) => {
      const rows = [...userSoldierCounts[team].values()].sort((a, b) => b.count - a.count).slice(0, 3);
      document.getElementById(id).innerHTML = rows.map((r) => team === 'green' ? `<div class="lb-row">${r.name} <span class="lb-num">${r.count.toLocaleString('tr-TR')}</span></div>` : `<div class="lb-row"><span class="lb-num">${r.count.toLocaleString('tr-TR')}</span> ${r.name}</div>`).join('');
    };
    renderSide('green', 'lb-green-rows'); renderSide('red', 'lb-red-rows');
  }

  composer.render();
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

requestAnimationFrame(animate);
export { queue };
