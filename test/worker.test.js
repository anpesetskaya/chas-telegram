import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker, { checkInit, hookSecret } from '../server/worker.js';
const T = '1:test',
  H = 3600e3;
const sign = (o, t = T) => {
  const s = Object.entries(o)
      .map(([k, v]) => `${k}=${v}`)
      .sort()
      .join('\n'),
    key = createHmac('sha256', 'WebAppData').update(t).digest();
  return new URLSearchParams({ ...o, hash: createHmac('sha256', key).update(s).digest('hex') }).toString();
};
const good = (d = 0) =>
  sign({
    auth_date: String(Math.floor(Date.now() / 1000) - d),
    user: JSON.stringify({ id: 42, first_name: 'Алеся & Ко' }),
    signature: 'x',
  });
const kv = () => {
  const m = new Map();
  return {
    m,
    get: async (k) => m.get(k)?.v ?? null,
    getWithMetadata: async (k) => ({ value: m.get(k)?.v ?? null, metadata: m.get(k)?.o?.metadata ?? null }),
    put: async (k, v, o) => void m.set(k, { v, o }),
    delete: async (k) => void m.delete(k),
    list: async ({ prefix }) => ({
      list_complete: true,
      keys: [...m].filter(([k]) => k.startsWith(prefix)).map(([name, x]) => ({ name, metadata: x.o.metadata })),
    }),
  };
};
const post = (p, body, headers) =>
  new Request('https://a.b' + p, { method: 'POST', body: JSON.stringify(body), headers });
test('подпись', async () => {
  assert.equal((await checkInit(good(), T)).id, 42);
  assert.equal(await checkInit(good().replace('42', '43'), T), null);
  assert.equal(await checkInit(good(8 * 86400), T), null);
  assert.equal(await checkInit('', T), null);
});
test('таймер и напоминание приходят один раз', async (t) => {
  const env = { BOT_TOKEN: T, TIMERS: kv() },
    sent = [];
  t.mock.method(globalThis, 'fetch', async (u, o) => {
    sent.push([u, JSON.parse(o.body)]);
    return Response.json({ ok: true });
  });
  const set = (start, a = 'tma ' + good()) =>
    worker.fetch(post('/api/timer', { start, lang: 'be' }, { authorization: a }), env);
  assert.equal((await set(Date.now(), 'tma bad')).status, 401);
  assert.equal((await set('x')).status, 400);
  await set(Date.now() - 7 * H);
  await worker.scheduled({}, env);
  assert.equal(sent.length, 0);
  const s = Date.now() - 9 * H;
  await set(s);
  await worker.scheduled({}, env);
  await worker.scheduled({}, env);
  await set(s);
  await worker.scheduled({}, env);
  assert.equal(sent.length, 1);
  assert.equal(sent[0][1].chat_id, 42);
  assert.match(sent[0][1].text, /ўжо 9 г/);
  await set(null);
  assert.equal(env.TIMERS.m.size, 0);
});
test('вебхук отвечает только Telegram', async (t) => {
  const env = { BOT_TOKEN: T, TIMERS: kv() },
    sent = [];
  t.mock.method(globalThis, 'fetch', async (u, o) => {
    sent.push(JSON.parse(o.body));
    return Response.json({ ok: true });
  });
  const m = { message: { chat: { id: 5, type: 'private' }, from: { language_code: 'ru' }, text: '/start' } };
  assert.equal((await worker.fetch(post('/api/hook', m, {}), env)).status, 401);
  assert.equal(
    (await worker.fetch(post('/api/hook', m, { 'x-telegram-bot-api-secret-token': await hookSecret(T) }), env)).status,
    200,
  );
  assert.equal(sent[0].reply_markup.inline_keyboard[0][0].web_app.url, 'https://a.b');
});
