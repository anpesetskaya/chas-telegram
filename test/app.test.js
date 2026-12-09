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
    ints: [],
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

// Сценарии через те же кнопки, что нажимает человек
const last = (a) => a.renderVals().keys;
const work = (a, tid, h, r) =>
  a.state.ints.push({ id: 'i' + Math.random(), tid, s: Date.now() - (h + 0.1) * H, e: Date.now() - 0.1 * H, r });
const edit = (a, change) => {
  const p = a.state.projects[0];
  a.put({
    screen: 'projectForm',
    stack: ['projects'],
    form: { kind: 'p', id: p.id, name: p.name, type: p.type, rate: String(p.rate), tags: '', ...change },
  });
  last(a)[0].on();
};
const finish = (a, tid) => {
  a.put({ screen: 'timer', selP: 'p', selT: tid, dlg: 'finish' });
  a.renderVals().dl.ok();
};
test('почасовой проект стал проектом за сумму: доход не удваивается', () => {
  const a = make('hour', 40, [{}]);
  work(a, 't0', 10, 40);
  edit(a, { type: 'fixed', rate: '1000' });
  finish(a, 't0');
  near(a.earn(a.state, 'p', 1e9), 1000);
});
test('сданная почасовая работа не пропадает при смене оплаты', () => {
  const a = make('hour', 40, [{ done: true, doneAt: Date.now(), paid: 0 }, {}]);
  work(a, 't0', 10, 40);
  edit(a, { type: 'fixed', rate: '1000' });
  near(a.earn(a.state, 'p', 1e9), 400);
  finish(a, 't1');
  near(a.earn(a.state, 'p', 1e9), 1000);
});
test('пересчёт записанного времени только по галочке', () => {
  const a = make('hour', 40, [{}]);
  work(a, 't0', 5, 40);
  edit(a, { rate: '60' });
  near(a.earn(a.state, 'p', 1e9), 200);
  edit(a, { rate: '80', re: true });
  near(a.earn(a.state, 'p', 1e9), 400);
});
test('сумма сданного проекта исправляется', () => {
  const a = make('fixed', 1000, [{ done: true, doneAt: Date.now(), paid: 1000 }]);
  edit(a, { rate: '1500' });
  near(a.earn(a.state, 'p', 1e9), 1500);
});
test('задача без названия получает заказчика и его оплату', () => {
  for (const [type, rate, want] of [
    ['hour', 100, 100],
    ['task', 300, 300],
  ]) {
    const a = make('hour', 40, [{ skip: true }]);
    a.state.projects[0].name = T.qP[0];
    a.state.projects.push({ id: 'b', name: 'Банк', client: 'Банк', type, rate, tags: '' });
    work(a, 't0', 1, 40);
    a.put({
      screen: 'timer',
      selP: 'p',
      selT: 't0',
      sheet: 'who',
      who: { task: 'Сайт', client: 'банк', pid: 'p', edit: 't0' },
    });
    last(a)[0].on();
    assert.equal(a.state.selP, 'b');
    finish(a, 't0');
    near(a.earn(a.state, 'b', 1e9), want);
  }
});
test('«Начать» запускает секундомер, идущая сессия видна в истории и в проверке пересечений', () => {
  const a = make('hour', 40, [{}]);
  a.put({ screen: 'timer', selP: 'p', selT: 't0', sheet: 'pickT', run: null });
  last(a)[0].on();
  a.put({ who: { ...a.state.who, task: 'Визитка' } });
  last(a)[0].on();
  assert.equal(a.state.run, 'running');
  a.put({ segS: Date.now() - 2 * H, curT: a.state.selT });
  assert.equal(a.renderVals().hist.rows.length, 1);
  const v = new Date(Date.now() - H),
    hm = (d) => d.toTimeString().slice(0, 5);
  if (v.getDate() === new Date(v - 0.5 * H).getDate()) {
    const d = `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
    a.put({ sheet: 'time', iv: { id: null, tid: a.state.selT, date: d, s: hm(new Date(v - 0.5 * H)), e: hm(v) } });
    assert.ok(a.renderVals().iv.hit);
  }
});
test('смена ставки по умолчанию не трогает проекты, удаление последнего не возвращает знакомство', () => {
  const a = make('hour', 80, [{}]);
  a.put({ seen: true, screen: 'profile' });
  a.renderVals().openRate();
  a.put({ rt: { ...a.state.rt, val: '50' } });
  last(a)[0].on();
  assert.equal(a.state.projects[0].rate, 80);
  assert.equal(a.state.def, 50);
  a.put({ projects: [], tasks: [], screen: 'timer' });
  assert.equal(a.renderVals().first, false);
});
test('время до создания задачи не попадает в сегодня, 1,000 в английском это тысяча', () => {
  const a = make('hour', 40, []);
  a.put({
    screen: 'taskForm',
    stack: ['projects'],
    form: {
      kind: 't',
      id: null,
      pid: 'p',
      name: 'Старая',
      desc: '',
      tags: '',
      rate: '',
      plan: '',
      spent: '30',
      done: false,
    },
  });
  last(a)[0].on();
  near(a.earn(a.state, 'p', 1e9), 1200);
  near(a.bank(a.state), 0);
  a.put({ lang: 'en' });
  edit(a, { rate: '1,000' });
  assert.equal(a.state.projects[0].rate, 1000);
});
