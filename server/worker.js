// Бот и маленький сервер «Часа». Сами страницы Cloudflare отдаёт из папки public.
const LONG = 8 * 3600e3; // когда напоминать о забытом секундомере
const MAX_AGE = 7 * 86400; // сколько секунд верим подписи открытого окна
const enc = new TextEncoder();
const hmac = async (key, data) => {
  const k = await crypto.subtle.importKey(
    'raw',
    typeof key === 'string' ? enc.encode(key) : key,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(data)));
};
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const same = (a, b) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};

// Проверка initData: https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
export const checkInit = async (initData, token, now = Date.now()) => {
  const p = new URLSearchParams(initData),
    hash = p.get('hash') || '';
  p.delete('hash');
  const text = [...p]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join('\n');
  if (!same(hex(await hmac(await hmac('WebAppData', token), text)), hash)) return null;
  const age = now / 1000 - Number(p.get('auth_date'));
  if (!(age > -300 && age < MAX_AGE)) return null;
  try {
    const u = JSON.parse(p.get('user'));
    return Number.isSafeInteger(u.id) ? u : null;
  } catch {
    return null;
  }
};
// Секрет вебхука выводим из токена, чтобы хранить только один секрет
export const hookSecret = async (token) => hex(await hmac(token, 'chas-webhook'));

const TXT = {
  ru: {
    hi: 'Это «Час»: секундомер, который складывает заработок в копилку.\n\nНажмите кнопку, назовите свою ставку и начинайте работать.',
    open: 'Открыть',
    long: (h) =>
      `Секундомер идёт уже ${h} ч. Если забыли его остановить, откройте приложение и укажите, когда закончили.`,
  },
  be: {
    hi: 'Гэта «Час»: секундамер, які складвае заробак у скарбонку.\n\nНацісніце кнопку, назавіце сваю стаўку і пачынайце працаваць.',
    open: 'Адкрыць',
    long: (h) => `Секундамер ідзе ўжо ${h} г. Калі забылі яго спыніць, адкрыйце праграму і пазначце, калі скончылі.`,
  },
  en: {
    hi: 'This is Chas, a stopwatch that drops your earnings into a piggy bank.\n\nTap the button, set your rate and start working.',
    open: 'Open',
    long: (h) =>
      `Your timer has been running for ${h} h. If you forgot to stop it, open the app and set when you finished.`,
  },
};
const lang = (l) => ((l = (l || 'ru').slice(0, 2)), l === 'be' ? 'be' : ['ru', 'uk', 'kk'].includes(l) ? 'ru' : 'en');
const api = async (env, method, body) => {
  const r = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  return r.json();
};
const say = (env, chat, text, l, url) =>
  api(env, 'sendMessage', {
    chat_id: chat,
    text,
    reply_markup: { inline_keyboard: [[{ text: TXT[l].open, web_app: { url } }]] },
  });
const json = (x, status = 200) => Response.json(x, { status });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/bot') {
      let name = await env.TIMERS.get('bot');
      if (!name) {
        const r = await api(env, 'getMe');
        name = r.ok ? r.result.username : '';
        if (name) await env.TIMERS.put('bot', name, { expirationTtl: 86400 });
      }
      return json({ username: name });
    }
    if (url.pathname === '/api/timer' && req.method === 'POST') {
      const user = await checkInit((req.headers.get('authorization') || '').replace(/^tma /, ''), env.BOT_TOKEN);
      if (!user) return json({ ok: false }, 401);
      const b = await req.json().catch(() => null);
      if (!b) return json({ ok: false }, 400);
      const key = 't:' + user.id;
      if (b.start === null) await env.TIMERS.delete(key);
      else if (Number.isFinite(b.start) && b.start > 0 && b.start < Date.now() + 3e5) {
        const old = await env.TIMERS.getWithMetadata(key),
          m = {
            start: b.start,
            lang: lang(b.lang),
            told: old.metadata?.start === b.start && !!old.metadata.told,
            url: url.origin,
          };
        await env.TIMERS.put(key, '1', { metadata: m, expirationTtl: 3 * 86400 });
      } else return json({ ok: false }, 400);
      return json({ ok: true });
    }
    if (url.pathname === '/api/hook' && req.method === 'POST') {
      if (!same(req.headers.get('x-telegram-bot-api-secret-token') || '', await hookSecret(env.BOT_TOKEN)))
        return json({ ok: false }, 401);
      const u = await req.json().catch(() => ({})),
        m = u.message;
      if (m?.chat?.type === 'private' && m.text) {
        const l = lang(m.from?.language_code);
        await say(env, m.chat.id, TXT[l].hi, l, url.origin);
      }
      return json({ ok: true });
    }
    return new Response('Not found', { status: 404 });
  },
  // Каждые 15 минут: один раз напомнить тем, у кого секундомер идёт дольше 8 часов
  async scheduled(_, env) {
    let cursor;
    do {
      const l = await env.TIMERS.list({ prefix: 't:', cursor });
      for (const { name, metadata: m } of l.keys) {
        if (!m || m.told || Date.now() - m.start < LONG) continue;
        try {
          const r = await say(
            env,
            Number(name.slice(2)),
            TXT[m.lang].long(Math.floor((Date.now() - m.start) / 3600e3)),
            m.lang,
            m.url,
          );
          if (r.ok || r.error_code === 403 || r.error_code === 400)
            await env.TIMERS.put(name, '1', { metadata: { ...m, told: true }, expirationTtl: 3 * 86400 });
        } catch (e) {
          console.error('reminder failed', e.message);
        }
      }
      cursor = l.list_complete ? null : l.cursor;
    } while (cursor);
  },
};
