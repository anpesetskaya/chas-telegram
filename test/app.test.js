// Расчёты и палитра приложения без браузера
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = ['texts', 'logic'].map((f) => readFileSync(new URL(`../app/${f}.js`, import.meta.url), 'utf8')).join('\n');
const host = new Proxy({ theme: () => 'light' }, { get: (o, k) => (k in o ? o[k] : k === 'user' ? null : () => {}) });
const { App, palette, SHADES, T } = new Function('host', 'clink', `${src}; return { App, palette, SHADES, T };`)(
  host,
  () => {},
);
const H = 3600e3;
const make = (type, rate, tasks) => {
  const a = new App();
  a.changed = () => {};
  const blank = { pid: 'p', plan: 0, done: false, doneAt: null, rate: null, desc: '', tags: '' };
  a.state = {
    ...a.state,
    projects: [{ id: 'p', name: 'П', type, rate, tags: '' }],
    tasks: tasks.map((t, i) => ({ id: 't' + i, name: 'З' + i, ...blank, ...t })),
  };
  return a;
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≠ ${b}`);

test('почасовая оплата, смена ставки на ходу', () => {
  const a = make('hour', 45, [{}]),
    now = Date.now();
  let t = now;
  a.now = () => t;
  Object.assign(a.state, { selP: 'p', selT: 't0', run: 'running', segS: now - H });
  near(a.earn(a.state, 'p', 1e9), 45);
  a.state = { ...a.state, ...a.cut(a.state), projects: [{ ...a.state.projects[0], rate: 90 }] };
  t = now + H;
  near(a.earn(a.state, 'p', 1e9), 135);
});
test('сумма за проект делится по плану, новая задача не отнимает заработанное', () => {
  const a = make('fixed', 1000, [{ plan: 2 }, { plan: 8 }]);
  near(a.price(a.state, a.state.tasks[0]), 200);
  Object.assign(a.state.tasks[0], { done: true, doneAt: Date.now(), paid: 200 });
  near(a.earn(a.state, 'p', 1e9), 200);
  near(a.bank(a.state), 200);
  a.state.tasks.push({ ...a.state.tasks[1], id: 'x' });
  near(a.earn(a.state, 'p', 1e9), 200);
  near(a.price(a.state, a.state.tasks[1]), 400);
});
test('экраны собираются на всех языках', () => {
  for (const lang of ['ru', 'be', 'en'])
    for (const screen of ['timer', 'projects', 'stats', 'profile']) {
      const a = make('hour', 45, [{}]);
      Object.assign(a.state, { lang, screen, selP: 'p', selT: 't0' });
      assert.ok(a.renderVals().is[screen]);
    }
  for (const [k, v] of Object.entries(T)) assert.equal(v.length, 3, k);
});
test('надписи из шаблона есть в texts.js', () => {
  const html = readFileSync(new URL('../app/template.html', import.meta.url), 'utf8');
  for (const [, k] of html.matchAll(/\{\{\s*t\.(\w+)/g)) assert.ok(T[k], k);
});
test('текст читается в каждом оттенке', () => {
  const lum = (h) => {
    const v = [1, 3, 5]
      .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  };
  const pairs =
    'ink/bg mut/bg mut/sur mut/tint acc/bg acc/tint onAcc/acc hot/home hot/hbar hot/hbtn hmut/home hmut/hbtn bad/badBg'.split(
      ' ',
    );
  for (const theme of ['light', 'dark'])
    for (const shade in SHADES)
      for (const p of pairs) {
        const c = palette(theme, shade),
          [x, y] = p
            .split('/')
            .map((n) => lum(c[n]))
            .sort((a, b) => b - a),
          r = (x + 0.05) / (y + 0.05);
        assert.ok(r >= 4.5, `${theme} ${shade}: ${p} = ${r.toFixed(2)}`);
      }
});
