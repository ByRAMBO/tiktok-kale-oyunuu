import assert from 'node:assert/strict';
import { EventQueue, normalizeLiveEvent } from '../src/live-events.js';
const q = new EventQueue(5000);
for (let i = 0; i < 20; i += 1) assert.equal(q.enqueue({ action: 'spawn_green', index: i }), true);
q.clear();
assert.equal(q.items.length, 0);
const ev = normalizeLiveEvent({ type: 'comment', user: { id: '1', name: 'Test', avatarUrl: null }, text: '1' });
assert.equal(ev.user.name, 'Test');
console.log('QUEUE_TEST_OK');
