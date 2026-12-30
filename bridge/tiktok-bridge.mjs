import http from 'node:http';
import { createRequire } from 'node:module';
import { WebSocketServer } from 'ws';

const require = createRequire(import.meta.url);
const connectorPkg = require('tiktok-live-connector');

const ConnectorClass =
  connectorPkg.TikTokLiveConnection ||
  connectorPkg.WebcastPushConnection ||
  connectorPkg.default;

const RoomIdRouteConfig = connectorPkg.RoomIdRouteConfig;
if (RoomIdRouteConfig) {
  RoomIdRouteConfig.skipFetchRoomIdFromEulerRoute = true;
}

const PORT = Number(process.env.BRIDGE_PORT || 8081);
const DEFAULT_USER = (process.env.TIKTOK_USER || '').replace(/^@/, '').trim();
const DEFAULT_ROOM_ID = (process.env.TIKTOK_ROOM_ID || '').trim();
const SIGN_API_KEY = (process.env.SIGN_API_KEY || '').trim();
const TIKTOK_COOKIE = (process.env.TIKTOK_COOKIE || '').trim();

const ALLOWED_AVATAR_HOSTS = [
  'tiktokcdn.com',
  'tiktokcdn-us.com',
  'tiktokcdn-eu.com',
  'muscdn.com',
  'ibytedtos.com',
  'byteimg.com',
  'akamaized.net'
];

function isAllowedAvatarUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const host = u.hostname.toLowerCase();
    return ALLOWED_AVATAR_HOSTS.some((d) => host === d || host.endsWith('.' + d));
  } catch (_) {
    return false;
  }
}

const avatarCache = new Map();
const AVATAR_CACHE_TTL_MS = 1000 * 60 * 30;

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
  if (reqUrl.pathname === '/avatar') {
    const target = (reqUrl.searchParams.get('url') || '').trim();
    if (!target || !isAllowedAvatarUrl(target)) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Invalid avatar URL');
      return;
    }

    const cached = avatarCache.get(target);
    if (cached && Date.now() - cached.ts < AVATAR_CACHE_TTL_MS) {
      res.writeHead(200, {
        'Content-Type': cached.contentType,
        'Cache-Control': 'public, max-age=1800',
        'Cross-Origin-Resource-Policy': 'cross-origin'
      });
      res.end(cached.buf);
      return;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      const upstream = await fetch(target, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
          'Referer': 'https://www.tiktok.com/',
          'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8'
        }
      });
      clearTimeout(timer);

      if (!upstream.ok) {
        res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Upstream ${upstream.status}`);
        return;
      }

      const contentType = upstream.headers.get('content-type') || 'image/jpeg';
      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.length > 0 && buf.length < 3 * 1024 * 1024) {
        avatarCache.set(target, { buf, contentType, ts: Date.now() });
      }
      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=1800',
        'Cross-Origin-Resource-Policy': 'cross-origin'
      });
      res.end(buf);
    } catch (err) {
      res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(err?.message || 'Proxy error');
    }
    return;
  }

  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ ok: true, activeUser, activeRoomId, connected: Boolean(tiktokConn) }));
});

const wss = new WebSocketServer({ server });

let tiktokConn = null;
const recentFollows = new Map();
let activeUser = '';
let activeRoomId = '';
let connecting = false;
let reconnectTimer = null;
let reconnectAttempt = 0;
let manualDisconnect = false;

function broadcast(payload) {
  const msg = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      client.send(msg);
    }
  }
}

function clearReconnectTimer() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function pickUrl(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.trim();
  if (Array.isArray(val)) {
    for (const item of val) {
      const found = pickUrl(item);
      if (found) return found;
    }
    return '';
  }
  if (typeof val === 'object') {
    if (Array.isArray(val.urlList)) return pickUrl(val.urlList);
    if (Array.isArray(val.url_list)) return pickUrl(val.url_list);
    if (typeof val.url === 'string') return val.url.trim();
  }
  return '';
}

function extractAvatarUrl(d, u) {
  const candidates = [
    u?.profilePictureUrl,
    u?.avatarUrl,
    u?.profilePicture,
    u?.avatarThumb,
    u?.avatarMedium,
    u?.avatarLarge,
    u?.avatar_thumb,
    u?.avatar_medium,
    u?.avatar_large,
    d?.profilePictureUrl,
    d?.avatarUrl,
    d?.userProfilePicture
  ];
  for (const c of candidates) {
    const url = pickUrl(c);
    if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
      return url;
    }
  }
  return null;
}

function extractUser(d) {
  const u = d?.user || d?.sender || d?.common?.user || d || {};
  const id = String(u.userId || u.id || u.uniqueId || d?.userId || d?.uniqueId || 'anon');
  const name = String(u.nickname || u.uniqueId || d?.nickname || d?.uniqueId || id).trim();
  const rawAvatar = extractAvatarUrl(d, u);
  const avatarUrl = rawAvatar
    ? `http://localhost:${PORT}/avatar?url=${encodeURIComponent(rawAvatar)}`
    : null;
  return { id, name: name || 'misafir', avatarUrl, rawAvatarUrl: rawAvatar };
}

function extractGift(d) {
  const g = d?.gift || d?.extendedGiftInfo || {};
  const id = String(d?.giftId ?? g?.id ?? '');
  const name = String(d?.giftName ?? g?.name ?? d?.extendedGiftInfo?.name ?? '').trim();
  const count = Number(d?.repeatCount ?? d?.count ?? 1) || 1;
  return { id, name, count };
}

async function resolveRoomIdFromHtml(username) {
  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7',
    'Referer': 'https://www.tiktok.com/'
  };
  if (TIKTOK_COOKIE) headers['Cookie'] = TIKTOK_COOKIE;

  const urls = [
    `https://www.tiktok.com/@${encodeURIComponent(username)}/live`,
    `https://www.tiktok.com/@${encodeURIComponent(username)}`
  ];

  for (const url of urls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(url, { headers, signal: controller.signal, redirect: 'follow' });
      clearTimeout(timer);
      if (!res.ok) continue;
      const html = await res.text();
      const matchRoom =
        html.match(/"roomId":"(\d+)"/) ||
        html.match(/room_id=(\d+)/) ||
        html.match(/"liveRoomUserInfo":\{"user":\{[^}]*\},"liveRoom":\{"roomId":"(\d+)"/);
      if (matchRoom && matchRoom[1]) {
        return matchRoom[1];
      }
    } catch (_) {}
  }
  return '';
}

function scheduleReconnect(username, roomId) {
  if (manualDisconnect) return;
  clearReconnectTimer();
  reconnectAttempt += 1;
  const delayMs = Math.min(25000, 3500 * Math.pow(1.45, Math.min(reconnectAttempt, 6)));
  console.log(`[tiktok] ${Math.round(delayMs / 1000)}sn sonra tekrar denenecek...`);
  reconnectTimer = setTimeout(() => {
    connectTikTok(username, true, roomId);
  }, delayMs);
}

async function connectTikTok(username, force = false, roomIdOverride = '') {
  manualDisconnect = false;
  const clean = (username || '').replace(/^@/, '').trim();
  let roomId = String(roomIdOverride || '').trim();

  if (!clean && !roomId) return;
  if (connecting) return;

  if (!force && clean === activeUser && roomId === activeRoomId && tiktokConn) {
    return;
  }

  clearReconnectTimer();
  connecting = true;

  if (tiktokConn) {
    try { tiktokConn.disconnect(); } catch (_) {}
    tiktokConn = null;
  }

  if (!roomId && clean) {
    const scraped = await resolveRoomIdFromHtml(clean);
    if (scraped) {
      roomId = scraped;
      console.log(`[tiktok] roomId bulundu (@${clean}): ${roomId}`);
    }
  }

  console.log(`[tiktok] baglaniliyor: @${clean || 'room'}${roomId ? ` (roomId=${roomId})` : ''}`);
  broadcast({
    type: 'bridge_status',
    status: 'connecting',
    username: clean,
    roomId
  });

  const options = {
    enableExtendedGiftInfo: true,
    requestPollingIntervalMs: 1200,
    ...(SIGN_API_KEY ? { apiKey: SIGN_API_KEY } : {}),
    ...(TIKTOK_COOKIE ? { header: { Cookie: TIKTOK_COOKIE } } : {}),
    ...(roomId ? { roomId } : {})
  };

  const conn = new ConnectorClass(clean, options);

  conn.on('connected', (state) => {
    activeUser = clean;
    activeRoomId = String(state?.roomId || roomId || '');
    tiktokConn = conn;
    reconnectAttempt = 0;
    console.log(`[tiktok] baglandi: @${clean} (roomId=${activeRoomId || '?'})`);
    broadcast({
      type: 'bridge_status',
      status: 'connected',
      username: clean,
      roomId: activeRoomId
    });
  });

  conn.on('disconnected', () => {
    console.log(`[tiktok] baglanti koptu: @${clean}`);
    if (tiktokConn === conn) tiktokConn = null;
    const lastUser = activeUser || clean;
    const lastRoom = activeRoomId || roomId;
    activeUser = '';
    activeRoomId = '';
    broadcast({ type: 'bridge_status', status: 'disconnected', username: lastUser });
    if (!manualDisconnect && (lastUser || lastRoom)) {
      scheduleReconnect(lastUser, lastRoom);
    }
  });

  conn.on('streamEnd', () => {
    console.log(`[tiktok] yayin bitti: @${clean}`);
    clearReconnectTimer();
    if (tiktokConn === conn) tiktokConn = null;
    activeUser = '';
    activeRoomId = '';
    broadcast({ type: 'bridge_status', status: 'ended', username: clean });
  });

  conn.on('error', (err) => {
    const msg = err?.message || err?.info || String(err);
    console.error(`[tiktok] hata (@${clean}):`, msg);
  });

  conn.on('chat', (d) => {
    const user = extractUser(d);
    const text = String(d?.comment ?? d?.text ?? d?.message ?? d?.content ?? '').trim();
    if (!text) return;
    console.log(`[chat] ${user.name}: ${text}`);
    broadcast({ type: 'comment', user, text });
  });

  conn.on('like', (d) => {
    const user = extractUser(d);
    const count = Math.max(1, Number(d?.likeCount ?? d?.count ?? d?.totalLikeCount ?? 1) || 1);
    broadcast({ type: 'like', user, count });
  });

  conn.on('gift', (d) => {
    if (d?.giftType === 1 && !d?.repeatEnd) return;
    const user = extractUser(d);
    const gift = extractGift(d);
    if (!gift.name && !gift.id) return;
    console.log(`[gift] ${user.name}: ${gift.name} x${gift.count}`);
    broadcast({ type: 'gift', user, gift: { id: gift.id, name: gift.name }, count: gift.count });
  });

  conn.on('follow', (d) => {
    const user = extractUser(d);
    console.log(`[follow] ${user.name}`);
    broadcast({ type: 'follow', user, count: 1 });
  });

  try {
    await conn.connect();
  } catch (err) {
    const msg = err?.message || err?.info || String(err);
    activeUser = '';
    activeRoomId = '';
    tiktokConn = null;
    console.error(`[tiktok] connect basarisiz (@${clean}):`, msg);
    broadcast({
      type: 'bridge_status',
      status: 'error',
      username: clean,
      message: msg
    });
    scheduleReconnect(clean, '');
  } finally {
    connecting = false;
  }
}

wss.on('connection', (socket) => {
  socket.on('message', (raw) => {
    try {
      const msg = JSON.parse(String(raw));
      if (msg.type === 'disconnect') {
        manualDisconnect = true;
        clearReconnectTimer();
        if (tiktokConn) {
          try { tiktokConn.disconnect(); } catch (_) {}
          tiktokConn = null;
        }
        activeUser = '';
        activeRoomId = '';
        broadcast({ type: 'bridge_status', status: 'disconnected', username: '' });
        return;
      }
      if (msg.type === 'subscribe' && (msg.username || msg.roomId)) {
        const nextUser = String(msg.username || '').replace(/^@/, '').trim();
        const sameUser = nextUser && nextUser === activeUser;
        const explicitRoomId = String(msg.roomId || '').trim();
        const roomToUse = explicitRoomId || (sameUser ? activeRoomId : '');
        connectTikTok(nextUser || activeUser, true, roomToUse);
      }
    } catch (_) {}
  });
});

server.listen(PORT, () => {
  console.log(`[bridge] ws://localhost:${PORT} (avatar proxy: http://localhost:${PORT}/avatar)`);
  if (DEFAULT_USER || DEFAULT_ROOM_ID) {
    connectTikTok(DEFAULT_USER, true, DEFAULT_ROOM_ID);
  }
});
