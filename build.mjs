// Собирает приложение из app/ и static/ в public/. Запускается сама перед «npm start» и «npm run deploy».
// node build.mjs --preview дополнительно делает dist/preview.html: один файл, который открывается без Telegram.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';

const root = new URL('.', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');
const write = (f, s) => writeFileSync(new URL(f, root), s);

// Порядок важен: файлы склеиваются в один скрипт
const PARTS = ['host', 'texts', 'logic', 'render', 'scene', 'sync', 'main'];
const js = `(() => {\n'use strict';\n${PARTS.map((p) => read(`app/${p}.js`)).join('\n')}\n})();\n`;
const body = `${read('app/body.html')}<template id="tpl">\n${read('app/template.html')}</template>`;
const RANGE = {
  cyrillic: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116',
  latin:
    'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
};
const fonts = readdirSync(new URL('static/fonts', root))
  .sort()
  .map((f) => {
    const [, sub, weight] = f.match(/golos-text-(\w+)-(\d+)/);
    return `@font-face{font-family:'Golos Text';font-weight:${weight};font-display:swap;src:url(fonts/${f}) format('woff2');unicode-range:${RANGE[sub]}}\n`;
  })
  .join('');

rmSync(new URL('public', root), { recursive: true, force: true });
cpSync(new URL('static', root), new URL('public', root), { recursive: true });
write('public/style.css', fonts + read('app/style.css'));
write('public/app.js', js);
write(
  'public/index.html',
  `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>Час</title>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<script src="https://telegram.org/js/telegram-web-app.js"></script>
<link rel="stylesheet" href="style.css">
</head>
<body>
${body}
<script src="matter.min.js"></script>
<script src="app.js"></script>
</body>
</html>
`,
);

if (process.argv.includes('--preview')) {
  mkdirSync(new URL('dist', root), { recursive: true });
  write(
    'dist/preview.html',
    `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>Час: копилка фрилансера</title>
<meta name="claude:search" content="Preview of a Telegram mini app: a time tracker for freelancers in Russian, Belarusian and English. Start the stopwatch on a task and a coin grows in the middle of the screen, then tumbles and lands flat on a pile as you earn; or choose water drops that fill the screen. Projects, clients, rates, work history, income statistics. Телеграм мини-приложение, трекер времени, секундомер, копилка с монетками. Blue with gold coins, light and dark themes, six colour shades.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Golos+Text:wght@400;600;700&display=swap">
<style>
${read('app/style.css')}${read('app/preview.css')}</style>
</head>
<body>
${body}
<script>
${read('static/matter.min.js')}
</script>
<script>
${js}</script>
</body>
</html>
`,
  );
}
