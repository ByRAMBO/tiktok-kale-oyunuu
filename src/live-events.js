export function normalizeLiveEvent(input) {
  if (!input || typeof input !== 'object') return null;
  const allowedTypes = new Set(['gift', 'like', 'comment', 'follow', 'share', 'join']);
  if (!allowedTypes.has(input.type)) return null;
  const rawName = String(input.user?.name ?? 'misafir').replace(/[\u0000-\u001F\u202A-\u202E]/g, '').slice(0, 18);
  const count = Number.isFinite(input.count) ? Math.max(1, Math.min(5000, Math.floor(input.count))) : 1;
  const avatarUrl = typeof input.user?.avatarUrl === 'string' && /^https?:\/\//i.test(input.user.avatarUrl) ? input.user.avatarUrl.slice(0, 300) : null;
  return {
    type: input.type,
    user: { id: String(input.user?.id ?? '0').slice(0, 32), name: rawName || 'misafir', avatarUrl },
    gift: input.gift ? { id: String(input.gift.id ?? ''), name: String(input.gift.name ?? '') } : null,
    count,
    text: input.type === 'comment' ? String(input.text ?? '').slice(0, 120) : '',
    fake: Boolean(input.fake)
  };
}

export class EventQueue {
  constructor(maxQueue = 100000) { this.maxQueue = maxQueue; this.items = []; this.dropped = 0; }
  enqueue(action) { if (this.items.length >= this.maxQueue) { this.dropped += 1; return false; } this.items.push(action); return true; }
  shift() { return this.items.shift() ?? null; }
  clear() { this.items = []; }
}
