const STORAGE_KEY = 'kale_savasi_cfg_v8';

export const PALETTE_SWATCHES = [
  { name: 'Kirmizi', hex: '#dc2626' },
  { name: 'Mavi', hex: '#2563eb' },
  { name: 'Yesil', hex: '#16a34a' },
  { name: 'Sari', hex: '#eab308' },
  { name: 'Mor', hex: '#9333ea' },
  { name: 'Turuncu', hex: '#ea580c' },
  { name: 'Camgoz', hex: '#0d9488' },
  { name: 'Pembe', hex: '#db2777' },
  { name: 'Beyaz', hex: '#e5e7eb' },
  { name: 'Gri', hex: '#64748b' }
];

export const GAME_CONFIG = {
  castleMaxHp: 1000000,
  maxSoldiers: 10000,
  likesPerSoldier: 100,
  castleDistance: 86,
  maxMultiplier: 10,
  multiplierDurationMs: 30000,
  maxQueue: 5000,
  actionIntervalMs: 65,
  crateLuck: 'normal',
  weather: 'day',
  autoCamera: true,
  screenShake: true,
  slowMoFinish: true,
  showLeaderboard: true,
  colorGrading: {
    preset: 'cinematic',
    exposure: 1.08,
    contrast: 1.08,
    saturation: 1.12,
    warmth: 0.04
  },
  shadowQuality: 'high',
  displacementScale: 2.6,
  blenderAssets: {
    soldierUrl: './assets/soldier.glb',
    castleGreenUrl: './assets/castle_green.glb',
    castleRedUrl: './assets/castle_red.glb',
    golemUrl: './assets/golem.glb'
  },
  teams: {
    green: { name: '', color: '#16a34a', capeDataUrl: null },
    red: { name: '', color: '#dc2626', capeDataUrl: null }
  },
  specialGifts: {
    cannon: { giftName: 'Cannon', damage: 22000 },
    arrows: { giftName: 'Arrows', kills: 25 },
    cavalry: { giftName: 'Cavalry', count: 6, soldierValue: 5 },
    golem: { giftName: 'Golem', hp: 3500, damage: 1800 }
  },
  giftMappings: {
    Rose: { giftId: null, giftName: 'Rose', team: 'green', count: 15, action: 'spawn_green' },
    GG: { giftId: null, giftName: 'GG', team: 'red', count: 15, action: 'spawn_red' }
  },
  requireTeamForGifts: true,
  likeRewardSoldiers: 15,
  followRewardSoldiers: 25,
  roundJoinSoldiers: 5,
  requireTeamForFollow: true,
  crateGiftNames: ['Perfume'],
  liveBridgeUrl: 'ws://localhost:8081',
  liveUsername: '',
  lockedInLive: false
};

export function loadSavedConfig() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Number.isFinite(parsed.castleMaxHp)) GAME_CONFIG.castleMaxHp = Math.max(1000, parsed.castleMaxHp);
    if (Number.isFinite(parsed.maxSoldiers)) GAME_CONFIG.maxSoldiers = Math.max(0, parsed.maxSoldiers);
    if (Number.isFinite(parsed.likesPerSoldier)) GAME_CONFIG.likesPerSoldier = Math.max(1, parsed.likesPerSoldier);
    if (parsed.crateLuck) GAME_CONFIG.crateLuck = parsed.crateLuck;
    if (parsed.weather) GAME_CONFIG.weather = parsed.weather;
    if (typeof parsed.autoCamera === 'boolean') GAME_CONFIG.autoCamera = parsed.autoCamera;
    if (typeof parsed.screenShake === 'boolean') GAME_CONFIG.screenShake = parsed.screenShake;
    if (typeof parsed.slowMoFinish === 'boolean') GAME_CONFIG.slowMoFinish = parsed.slowMoFinish;
    if (typeof parsed.showLeaderboard === 'boolean') GAME_CONFIG.showLeaderboard = parsed.showLeaderboard;
    if (parsed.colorGrading) GAME_CONFIG.colorGrading = { ...GAME_CONFIG.colorGrading, ...parsed.colorGrading };
    if (parsed.shadowQuality) GAME_CONFIG.shadowQuality = parsed.shadowQuality;
    if (Number.isFinite(parsed.displacementScale)) GAME_CONFIG.displacementScale = Math.max(0, Math.min(8, parsed.displacementScale));
    if (parsed.blenderAssets) GAME_CONFIG.blenderAssets = { ...GAME_CONFIG.blenderAssets, ...parsed.blenderAssets };
    if (parsed.teams?.green) GAME_CONFIG.teams.green = { ...GAME_CONFIG.teams.green, ...parsed.teams.green };
    if (parsed.teams?.red) GAME_CONFIG.teams.red = { ...GAME_CONFIG.teams.red, ...parsed.teams.red };
    if (parsed.specialGifts) {
      GAME_CONFIG.specialGifts = {
        cannon: { ...GAME_CONFIG.specialGifts.cannon, ...parsed.specialGifts.cannon },
        arrows: { ...GAME_CONFIG.specialGifts.arrows, ...parsed.specialGifts.arrows },
        cavalry: { ...GAME_CONFIG.specialGifts.cavalry, ...parsed.specialGifts.cavalry },
        golem: { ...GAME_CONFIG.specialGifts.golem, ...parsed.specialGifts.golem }
      };
    }
    if (parsed.giftMappings && typeof parsed.giftMappings === 'object') GAME_CONFIG.giftMappings = parsed.giftMappings;
    if (typeof parsed.liveBridgeUrl === 'string') GAME_CONFIG.liveBridgeUrl = parsed.liveBridgeUrl;
    if (typeof parsed.liveUsername === 'string') GAME_CONFIG.liveUsername = parsed.liveUsername;
    if (typeof parsed.requireTeamForGifts === 'boolean') GAME_CONFIG.requireTeamForGifts = parsed.requireTeamForGifts;
    if (Array.isArray(parsed.crateGiftNames)) {
      const cleaned = parsed.crateGiftNames.slice(0, 30);
      const isLegacy = cleaned.length === 3 && ['rose','lion','tiktok'].every((x) => cleaned.map((s) => String(s).toLowerCase()).includes(x));
      GAME_CONFIG.crateGiftNames = isLegacy ? ['Perfume'] : cleaned;
    }
    if (Number.isFinite(parsed.likeRewardSoldiers)) GAME_CONFIG.likeRewardSoldiers = Math.max(1, Math.min(500, Number(parsed.likeRewardSoldiers)));
    if (Number.isFinite(parsed.followRewardSoldiers)) GAME_CONFIG.followRewardSoldiers = Math.max(1, Math.min(500, Number(parsed.followRewardSoldiers)));
    if (Number.isFinite(parsed.roundJoinSoldiers)) GAME_CONFIG.roundJoinSoldiers = Math.max(1, Math.min(500, Number(parsed.roundJoinSoldiers)));
    if (typeof parsed.requireTeamForFollow === 'boolean') GAME_CONFIG.requireTeamForFollow = parsed.requireTeamForFollow;
  } catch (_) {}
}

export function saveConfig() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      castleMaxHp: GAME_CONFIG.castleMaxHp,
      maxSoldiers: GAME_CONFIG.maxSoldiers,
      likesPerSoldier: GAME_CONFIG.likesPerSoldier,
      crateLuck: GAME_CONFIG.crateLuck,
      weather: GAME_CONFIG.weather,
      autoCamera: GAME_CONFIG.autoCamera,
      screenShake: GAME_CONFIG.screenShake,
      slowMoFinish: GAME_CONFIG.slowMoFinish,
      showLeaderboard: GAME_CONFIG.showLeaderboard,
      colorGrading: GAME_CONFIG.colorGrading,
      shadowQuality: GAME_CONFIG.shadowQuality,
      displacementScale: GAME_CONFIG.displacementScale,
      blenderAssets: GAME_CONFIG.blenderAssets,
      teams: GAME_CONFIG.teams,
      specialGifts: GAME_CONFIG.specialGifts,
      giftMappings: GAME_CONFIG.giftMappings,
      liveBridgeUrl: GAME_CONFIG.liveBridgeUrl,
      liveUsername: GAME_CONFIG.liveUsername,
      requireTeamForGifts: GAME_CONFIG.requireTeamForGifts,
      likeRewardSoldiers: GAME_CONFIG.likeRewardSoldiers,
      followRewardSoldiers: GAME_CONFIG.followRewardSoldiers,
      roundJoinSoldiers: GAME_CONFIG.roundJoinSoldiers,
      requireTeamForFollow: GAME_CONFIG.requireTeamForFollow,
      crateGiftNames: GAME_CONFIG.crateGiftNames
    }));
  } catch (_) {}
}
