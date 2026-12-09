// Связывает бота с приложением. Запуск: npm run bot
import { createInterface } from 'node:readline/promises';
import { hookSecret } from './server/worker.js';
const rl = createInterface({ input: process.stdin, output: process.stdout });
const token = (process.env.BOT_TOKEN || (await rl.question('Токен от BotFather: '))).trim();
const url = (process.env.APP_URL || (await rl.question('Адрес приложения (https://…workers.dev): ')))
  .trim()
  .replace(/\/+$/, '');
rl.close();
if (!/^https:\/\//.test(url)) {
  console.error('Адрес должен начинаться с https://');
  process.exit(1);
}
const call = async (m, body = {}) => {
  const r = await (
    await fetch(`https://api.telegram.org/bot${token}/${m}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  ).json();
  if (!r.ok) {
    console.error(`${m}: ${r.description}`);
    process.exit(1);
  }
  return r.result;
};
const me = await call('getMe');
await call('setWebhook', {
  url: url + '/api/hook',
  secret_token: await hookSecret(token),
  allowed_updates: ['message'],
});
await call('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Час', web_app: { url } } });
for (const [language_code, start, short, long] of [
  [
    '',
    'Открыть копилку',
    'Секундомер фрилансера: заработок падает в копилку монетками',
    'Работаете, а монетки копятся. Секундомер, проекты, заказчики и доход в одном окне.',
  ],
  [
    'be',
    'Адкрыць скарбонку',
    'Секундамер фрылансера: заробак падае ў скарбонку манеткамі',
    'Працуеце, а манеткі капяцца. Секундамер, праекты, заказчыкі і даход у адным акне.',
  ],
  [
    'en',
    'Open the piggy bank',
    'A freelancer stopwatch that drops your earnings as coins',
    'You work, the coins pile up. Stopwatch, projects, clients and income in one window.',
  ],
]) {
  await call('setMyCommands', { commands: [{ command: 'start', description: start }], language_code });
  await call('setMyShortDescription', { short_description: short, language_code });
  await call('setMyDescription', { description: long, language_code });
}
console.log(`Готово. Откройте https://t.me/${me.username} и нажмите «Старт».`);
