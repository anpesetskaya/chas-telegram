// Палитра считается из оттенка в OKLCH: светлота одинаковая, поэтому контраст сохраняется в любом цвете
const INK = '#0E1B3D';
const SHADES = {
  blue: [264, 1],
  sky: [250, 1],
  violet: [292, 1],
  pink: [352, 0.95],
  wine: [18, 0.8],
  graphite: [264, 0.14],
};
const hex = (l, c, h) => {
  const lin = (k) => {
    const a = k * Math.cos((h * Math.PI) / 180),
      b = k * Math.sin((h * Math.PI) / 180),
      L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3,
      M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3,
      S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
      4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
      -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
      -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
    ];
  };
  let v = lin(c);
  while (c > 0.001 && v.some((x) => x < -0.0005 || x > 1.0005)) {
    c -= 0.004;
    v = lin(Math.max(0, c));
  }
  return (
    '#' +
    v
      .map((x) => {
        x = Math.min(1, Math.max(0, x));
        return Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055))
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
  );
};
const TONES = {
  light: {
    bg: [0.953, 0.018],
    sheet: [0.953, 0.018],
    tint: [0.905, 0.036],
    ink: [0.24, 0.07],
    mut: [0.45, 0.055],
    line: [0.915, 0.026],
    fld: [0.6, 0.06],
    acc: [0.45, 0.2],
    home: [0.44, 0.2],
    hbtn: [0.37, 0.17],
    hbar: [0.31, 0.14],
    hmut: [0.93, 0.035],
    hdim: [0.64, 0.13],
    coin: [0.6, 0.2],
  },
  dark: {
    bg: [0.195, 0.05],
    sheet: [0.25, 0.07],
    sur: [0.285, 0.08],
    tint: [0.35, 0.09],
    ink: [0.955, 0.018],
    mut: [0.79, 0.05],
    line: [0.385, 0.09],
    fld: [0.64, 0.075],
    acc: [0.8, 0.105],
    home: [0.235, 0.085],
    hbtn: [0.35, 0.125],
    hbar: [0.18, 0.06],
    hmut: [0.88, 0.04],
    hdim: [0.5, 0.11],
    coin: [0.6, 0.2],
  },
};
const paletteCache = {};
const palette = (theme, shade) =>
  (paletteCache[theme + shade] ||= (() => {
    const [h, k] = SHADES[shade] ?? SHADES.blue,
      dark = theme === 'dark',
      c = { scheme: theme };
    for (const [n, [l, ch]] of Object.entries(TONES[theme])) c[n] = hex(l, ch * k, h);
    return {
      ...c,
      ...(dark
        ? { pick: '#FFC629', pickInk: INK, onAcc: c.bg, bad: '#FFB0A7', badBg: '#4A2336' }
        : { sur: '#FFFFFF', pick: '#FFFFFF', pickInk: c.ink, onAcc: '#FFFFFF', bad: '#B3261E', badBg: '#F9DFDC' }),
      deep: c.home,
      hot: '#FFC629',
    };
  })());
const DAY = 864e5,
  hm = (x) => {
    const [a, b] = x.split(':');
    return a * 3600 + b * 60;
  };
const mid = (ms) => new Date(ms).setHours(0, 0, 0, 0),
  ago = (ms) => Math.round((mid(Date.now()) - mid(ms)) / DAY);
const iso = (ms) => {
  const d = new Date(ms);
  return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
};
const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clk = (ms) => {
  const d = new Date(ms);
  return two(d.getHours()) + ':' + two(d.getMinutes());
};
const two = (n) => String(n).padStart(2, '0');
const toHM = (s) => two(Math.floor(s / 3600) % 24) + ':' + two(Math.floor(s / 60) % 60);
let english = false;
const num = (v) => {
  let x = String(v ?? '')
    .trim()
    .replace(/\s/g, '');
  // в английском запятая отделяет тысячи, в русском и беларуском дробь
  if (english && /^\d{1,3}(,\d{3})+(\.\d+)?$/.test(x)) x = x.replace(/,/g, '');
  x = x.replace(',', '.');
  if (x === '') return 0;
  return /^\d+(\.\d+)?$/.test(x) && Number(x) <= 1e6 ? Number(x) : NaN;
};
const len = (i) => i.dur ?? (i.e - i.s) / 1000,
  when = (i) => i.at ?? i.s;
const BASE = {
  screen: 'timer',
  stack: [],
  selP: null,
  selT: null,
  run: null,
  base: 0,
  baseM: 0,
  segS: 0,
  longOk: 0,
  pp: null,
  sheet: null,
  dlg: null,
  def: 40,
  period: 'week',
  topBy: 'time',
  cur: null,
  curT: null,
  form: null,
  iv: null,
  rt: null,
  who: null,
  ob: 0,
  tour: false,
  quick: null,
  seen: false,
  drop: 'top',
  theme: null,
  lang: 'ru',
  sound: false,
  haptic: true,
  remind: true,
  scene: 'coins',
  shade: 'blue',
  projects: [],
  tasks: [],
  ints: [],
  store: 'wait',
};
class App {
  state = { ...BASE };
  get s() {
    return this.state;
  }
  put(x) {
    this.state = { ...this.state, ...x };
    this.changed(Object.keys(x));
  }
  now() {
    return Date.now();
  }
  seg(s) {
    return s.run === 'running' ? Math.max(0, (this.now() - s.segS) / 1000) : 0;
  }
  segM(s) {
    const k = s.tasks.find((x) => x.id === s.selT);
    return k && this.proj(s, k.pid).type === 'hour' ? (this.seg(s) / 3600) * this.rateOf(s, k) : 0;
  }
  // Закрыть отрезок по старой ставке и продолжить счёт новым
  cut(s) {
    return s.run === 'running'
      ? { ints: this.flush(s), base: s.base + this.seg(s), baseM: s.baseM + this.segM(s), segS: this.now() }
      : {};
  }
  all(s) {
    const k = s.run === 'running' && s.tasks.find((x) => x.id === s.selT);
    return k
      ? [
          ...s.ints,
          { tid: k.id, s: s.segS, e: this.now(), r: this.proj(s, k.pid).type === 'hour' ? this.rateOf(s, k) : 0 },
        ]
      : s.ints;
  }
  from(days) {
    if (days > 1e6) return 0;
    const d = new Date(mid(this.now()));
    d.setDate(d.getDate() - days + 1);
    return d.getTime();
  }
  part(i, f) {
    // старое время, внесённое при создании задачи, не относится ни к какому дню
    if (i.old) return f > 0 ? 0 : i.dur;
    return i.dur != null ? (i.at >= f ? i.dur : 0) : Math.max(0, (i.e - Math.max(i.s, f)) / 1000);
  }
  jump(s, pid, tid) {
    const on = s.run === 'running';
    if (tid === s.selT) return { sheet: null, pp: null };
    return {
      sheet: null,
      pp: null,
      selP: pid,
      selT: tid,
      base: 0,
      baseM: 0,
      run: on ? 'running' : null,
      segS: on ? this.now() : 0,
    };
  }
  calm() {
    const n = Date.now();
    if (n - (this.tap || 0) < 400) return true;
    this.tap = n;
    return false;
  }
  go(screen, x) {
    const s = this.s;
    this.put({ stack: [...s.stack, s.screen], screen, ...x });
  }
  pop(x) {
    const s = this.s,
      st = s.stack.slice(),
      scr = st.pop() ?? 'projects';
    this.put({ screen: scr, stack: st, ...x });
  }
  proj(s, id) {
    return (
      s.projects.find((p) => p.id === id) ?? {
        id: 'none',
        name: this.t('loose'),
        type: 'hour',
        rate: s.def,
        tags: '',
        none: true,
      }
    );
  }
  rateOf(s, k) {
    const p = this.proj(s, k.pid);
    return p.type === 'fixed' ? 0 : (k.rate ?? p.rate);
  }
  // Привести записи задач к оплате их проекта: force ставит текущую ставку, иначе меняется только вид оплаты
  retype(s, ids, force) {
    return s.ints.map((i) => {
      if (!ids.includes(i.tid)) return i;
      const k = s.tasks.find((x) => x.id === i.tid),
        hourly = this.proj(s, k.pid).type === 'hour',
        r = !hourly ? 0 : force ? this.rateOf(s, k) : i.r || this.rateOf(s, k);
      return r === i.r ? i : { ...i, r };
    });
  }
  // Записать текущий отрезок в историю
  flush(s) {
    const n = this.seg(s);
    if (s.run !== 'running' || n < 1) return s.ints;
    const k = s.tasks.find((x) => x.id === s.selT),
      hourly = this.proj(s, k.pid).type === 'hour';
    return [{ id: uid('i'), tid: k.id, s: s.segS, e: this.now(), r: hourly ? this.rateOf(s, k) : 0 }, ...s.ints];
  }
  get lang() {
    return this.state.lang;
  }
  t(k) {
    return T[k][L[this.lang] ?? 0];
  }
  money(v) {
    const [a, b] = v.toFixed(2).split('.'),
      en = this.lang === 'en';
    return a.replace(/\B(?=(\d{3})+$)/g, en ? ',' : '\u00a0') + (en ? '.' : ',') + b + '\u00a0BYN';
  }
  rateNum(v) {
    const en = this.lang === 'en',
      [a, b] = String(v).split('.');
    return a.replace(/\B(?=(\d{3})+$)/g, en ? ',' : '\u00a0') + (b ? (en ? '.' : ',') + b : '') + '\u00a0BYN';
  }
  span(sec) {
    const u = { ru: ['ч', 'мин', 'с'], be: ['г', 'хв', 'с'], en: ['h', 'min', 's'] }[this.lang],
      h = Math.floor(sec / 3600),
      m = Math.floor(sec / 60) % 60;
    if (sec > 0 && sec < 60) return Math.floor(sec) + '\u00a0' + u[2];
    return (h ? h + '\u00a0' + u[0] : '') + (h && m ? ' ' : '') + (m || !h ? m + '\u00a0' + u[1] : '');
  }
  count(n) {
    if (this.lang === 'en') return n + (n === 1 ? ' task' : ' tasks');
    const a = n % 10,
      b = n % 100;
    return (
      n +
      ' ' +
      (a === 1 && b !== 11
        ? 'задача'
        : a > 1 && a < 5 && (b < 12 || b > 14)
          ? this.lang === 'be'
            ? 'задачы'
            : 'задачи'
          : 'задач')
    );
  }
  dayName(d) {
    if (d === 0) return this.t('today');
    if (d === 1) return this.t('yest');
    const x = new Date(mid(Date.now()) - d * DAY + DAY / 2),
      m = {
        ru: 'янв фев мар апр мая июн июл авг сен окт ноя дек',
        be: 'сту лют сак кра мая чэр ліп жні вер кас ліс сне',
        en: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec',
      }[this.lang].split(' ')[x.getMonth()];
    return x.getDate() + ' ' + m;
  }
  // Доход: за час по записям, за задачу при её завершении, за проект когда завершены все задачи
  earn(s, pid, days) {
    const f = this.from(days),
      ks = s.tasks.filter((k) => k.pid === pid),
      ids = new Set(ks.map((k) => k.id));
    return (
      this.all(s).reduce((a, i) => (ids.has(i.tid) ? a + (this.part(i, f) / 3600) * (i.r || 0) : a), 0) +
      ks.reduce((a, k) => (k.done && k.paid && k.doneAt >= f ? a + k.paid : a), 0)
    );
  }
  secs(s, pid, days) {
    const f = this.from(days),
      ids = new Set(s.tasks.filter((k) => k.pid === pid).map((k) => k.id));
    return this.all(s).reduce((a, i) => (ids.has(i.tid) ? a + this.part(i, f) : a), 0);
  }
  // Цена незавершённой задачи; за проект: доля остатка суммы по плану
  price(s, k) {
    const p = this.proj(s, k.pid);
    if (p.type === 'hour') return 0;
    if (p.type === 'task') return k.rate ?? p.rate;
    const ks = s.tasks.filter((x) => x.pid === k.pid),
      open = ks.filter((x) => !x.done || x.id === k.id),
      shut = ks.filter((x) => x.done && x.id !== k.id),
      hourly = s.ints.reduce((a, i) => (shut.some((x) => x.id === i.tid) ? a + (len(i) / 3600) * (i.r || 0) : a), 0),
      left = Math.max(0, p.rate - hourly - shut.reduce((a, x) => a + (x.paid || 0), 0)),
      sum = open.reduce((a, x) => a + (x.plan || 0), 0);
    return left * (sum ? (k.plan || 0) / sum : 1 / (open.length || 1));
  }
  // Наработано по плану, но ещё не в доходе
  wip(s, pid, f) {
    const all = this.all(s);
    let sum = 0;
    for (const k of s.tasks) {
      if (k.pid !== pid || k.done || !k.plan) continue;
      const pr = this.price(s, k);
      if (!pr) continue;
      let a = 0,
        n = 0;
      for (const i of all)
        if (i.tid === k.id) {
          const x = this.part(i, f);
          n += x;
          a += len(i) - x;
        }
      const pl = k.plan * 3600;
      sum += pr * (Math.min(1, (a + n) / pl) - Math.min(1, a / pl));
    }
    return sum;
  }
  // Копилка за сегодня: доход плюс наработанное, минус то, что упало в прошлые дни
  bank(s) {
    const f = this.from(1),
      all = this.all(s);
    let sum = 0;
    for (const id of [...s.projects.map((p) => p.id), 'none']) sum += this.earn(s, id, 1) + this.wip(s, id, f);
    for (const k of s.tasks)
      if (k.done && k.paid && k.doneAt >= f && k.plan) {
        let a = 0;
        for (const i of all) if (i.tid === k.id) a += len(i) - this.part(i, f);
        sum -= k.paid * Math.min(1, a / (k.plan * 3600));
      }
    return sum;
  }
  rateText(p) {
    return this.rateNum(p.rate) + ' ' + this.t({ hour: 'perH', task: 'perT', fixed: 'perP' }[p.type]);
  }
  renderVals() {
    english = this.lang === 'en';
    const s = this.s,
      quick = this.s.quick ?? String(this.s.def),
      theme = s.theme ?? host.theme(),
      c = palette(theme, s.shade),
      t = {};
    for (const k in T) t[k] = this.t(k);
    const INF = 1e9,
      set = (x) => () => this.put(x);
    const opt = (list, val, pick) =>
      list.map(([id, label]) => ({
        label,
        on: id === val,
        bg: id === val ? c.pick : 'transparent',
        ink: id === val ? c.pickInk : c.mut,
        pick: () => pick(id),
      }));
    const is = {};
    for (const k of ['projects', 'project', 'projectForm', 'taskForm', 'history', 'timer', 'stats', 'profile'])
      is[k] = s.screen === k;
    const taskSecs = (id) =>
      this.all(s)
        .filter((i) => i.tid === id)
        .reduce((a, i) => a + len(i), 0);
    const openP = (id) => () => this.go('project', { cur: id });
    const mkP = () => {
      this.go('projectForm', {
        tour: false,
        sheet: null,
        form: { kind: 'p', id: null, name: '', type: 'hour', rate: String(s.def), tags: '', err: false },
      });
    };
    const mkT = (pid) =>
      this.go('taskForm', {
        sheet: null,
        form: {
          kind: 't',
          id: null,
          pid,
          name: '',
          desc: '',
          tags: '',
          rate: '',
          plan: '',
          spent: '',
          done: false,
          err: false,
        },
      });
    const rowsFor = (tid) =>
      this.all(s)
        .filter((i) => i.tid === tid)
        .sort((a, b) => when(b) - when(a))
        .map((i) => ({
          id: i.id,
          day: this.dayName(ago(when(i))),
          range: i.dur != null ? t.manual : clk(i.s) + '–' + (i.id ? clk(i.e) : '…'),
          dur: this.span(len(i)),
          edit: () => {
            if (!i.id) return;
            const b = i.dur != null ? i.at - i.dur * 1000 : i.s,
              e = i.dur != null ? i.at : i.e;
            this.put({
              sheet: 'time',
              iv: { id: i.id, tid, date: iso(b), s: clk(b), e: clk(e), s0: b, e0: e, k0: iso(b) + clk(b) + clk(e) },
            });
          },
        }));

    // Проекты
    const plist = s.projects.map((p) => ({
      name: p.name,
      rateText: (p.client && p.client !== p.name ? p.client + ', ' : '') + this.rateText(p),
      count: this.count(s.tasks.filter((k) => k.pid === p.id).length),
      time: this.span(this.secs(s, p.id, INF)),
      money: this.money(this.earn(s, p.id, INF)),
      open: openP(p.id),
    }));
    const cp = this.proj(s, s.cur),
      cks = s.tasks.filter((k) => k.pid === cp.id),
      tagArr = cp.tags
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    const pr = {
      name: cp.name,
      rateText: (cp.client && cp.client !== cp.name ? cp.client + ', ' : '') + this.rateText(cp),
      time: this.span(this.secs(s, cp.id, INF)),
      money: this.money(this.earn(s, cp.id, INF)),
      hasTags: tagArr.length > 0,
      tagList: tagArr.map((n) => ({ n })),
      wip: t.wip + ' ' + this.money(this.wip(s, cp.id, 0)),
      hasWip: this.wip(s, cp.id, 0) >= 0.01,
      hasTasks: cks.length > 0,
      noTasks: !cks.length,
      real: !cp.none,
    };
    // Запуск задачи прямо из списка: счёт идёт, открываем секундомер с монетками
    const play = (k) => {
      if (this.calm()) return;
      host.hit('medium');
      const same = s.selT === k.id;
      this.put({
        ...(same ? {} : { ints: this.flush(s), base: 0, baseM: 0 }),
        selP: k.pid,
        selT: k.id,
        run: 'running',
        segS: same && s.run === 'running' ? s.segS : this.now(),
        sheet: null,
        screen: 'timer',
        stack: [],
      });
    };
    const tlist = cks
      .slice()
      .sort((a, b) => a.done - b.done)
      .map((k) => ({
        name: k.name,
        time: this.span(taskSecs(k.id)) + (k.plan ? ' / ' + this.span(k.plan * 3600) : ''),
        status: k.done ? t.done : t.active,
        done: k.done,
        live: !k.done,
        ...(() => {
          const on = s.selT === k.id && s.run === 'running',
            hold = s.selT === k.id && s.run === 'paused';
          return {
            time:
              this.span(taskSecs(k.id)) +
              (k.plan ? ' / ' + this.span(k.plan * 3600) : '') +
              (on ? ', ' + t.runNow : hold ? ', ' + t.pausedNow : ''),
            noteInk: on ? c.acc : c.mut,
            playLabel: on ? t.pauseT : t.playT,
            playBg: on ? c.acc : c.hot,
            playInk: on ? c.onAcc : INK,
            icon: on ? 'M4 2h3.5v14H4zM10.5 2H14v14h-3.5z' : 'M5 2.5v13l11-6.5z',
            play: () => (on ? pause() : play(k)),
          };
        })(),
        open: () =>
          this.go('taskForm', {
            curT: k.id,
            form: {
              kind: 't',
              id: k.id,
              pid: k.pid,
              name: k.name,
              desc: k.desc,
              tags: k.tags,
              rate: k.rate == null ? '' : String(k.rate),
              plan: k.plan ? String(k.plan) : '',
              spent: '',
              done: k.done,
              err: false,
            },
          }),
      }));

    // Формы
    const F = s.form ?? { kind: 'p', name: '', type: 'hour', rate: '', tags: '', desc: '', plan: '', spent: '' },
      fp = F.kind === 't' ? this.proj(s, F.pid) : null,
      ty = fp ? fp.type : F.type;
    const oldP = F.kind === 'p' && s.projects.find((p) => p.id === F.id),
      oldT = F.kind === 't' && s.tasks.find((k) => k.id === F.id),
      wasDone = !!oldT && oldT.done,
      has = (ids) => this.all(s).some((i) => ids.includes(i.tid)),
      pT = oldP ? s.tasks.filter((k) => k.pid === oldP.id).map((k) => k.id) : [],
      canRe =
        ty === 'hour' &&
        ((!!oldP && oldP.type === 'hour' && num(F.rate) !== oldP.rate && has(pT)) ||
          (!!oldT &&
            oldT.pid === F.pid &&
            (F.rate.trim() ? num(F.rate) : fp.rate) !== this.rateOf(s, oldT) &&
            has([oldT.id])));
    const up = (k) => (e) => this.put({ form: { ...this.s.form, [k]: e.target.value } });
    const nameBad = !F.name.trim(),
      numBad = [F.rate, F.plan, F.spent].some((v) => Number.isNaN(num(v)));
    const f = {
      title: F.kind === 't' ? (F.id ? t.editTaskT : t.newTaskT) : F.id ? t.editProjectT : t.newProjectT,
      name: F.name,
      desc: F.desc ?? '',
      tags: F.tags,
      rate: F.rate,
      plan: F.plan ?? '',
      spent: F.spent ?? '',
      client: F.client ?? '',
      onClient: up('client'),
      onName: up('name'),
      onDesc: up('desc'),
      onTags: up('tags'),
      onRate: up('rate'),
      onPlan: up('plan'),
      onSpent: up('spent'),
      nameErr: !!F.err && nameBad,
      rateErr: !!F.err && numBad,
      nameLine: F.err && nameBad ? c.bad : c.fld,
      rateLine: F.err && Number.isNaN(num(F.rate)) ? c.bad : c.fld,
      planLine: F.err && Number.isNaN(num(F.plan)) ? c.bad : c.fld,
      spentLine: F.err && Number.isNaN(num(F.spent)) ? c.bad : c.fld,
      types: opt(
        [
          ['hour', t.hour],
          ['task', t.task1],
          ['fixed', t.fixed],
        ],
        F.type,
        (v) => this.put({ form: { ...F, type: v } }),
      ),
      typeHint: { hour: t.hHour, task: t.hTask, fixed: t.hFixed }[ty],
      rateLabel: { hour: t.rHour, task: t.rTask, fixed: t.rFixed }[ty],
      // ставка изменилась, а время уже записано
      canRe,
      re: !!F.re,
      onRe: () => this.put({ form: { ...F, re: !F.re } }),
      canMove: F.kind === 't' && !F.done && !wasDone,
      project: fp ? fp.name : '',
      move: () => this.put({ sheet: 'moveP' }),
      ratePh: fp ? String(fp.rate) : '0',
      isNew: !F.id,
      isEdit: !!F.id,
      rateOnRight: !!F.id && ty !== 'fixed',
      rateBelow: !F.id && ty !== 'fixed',
      fact: F.id && F.kind === 't' ? this.span(taskSecs(F.id)) : '',
      statuses: opt(
        [
          [false, t.active],
          [true, t.done],
        ],
        !!F.done,
        (v) => this.put({ form: { ...F, done: v } }),
      ),
    };
    const saveProject = () => {
      if (nameBad || numBad) return this.put({ form: { ...F, err: true } });
      const v = { name: F.name.trim(), client: (F.client ?? '').trim(), type: F.type, rate: num(F.rate), tags: F.tags };
      if (F.id) {
        const cut = this.cut(s),
          z = { ...s, ...cut, projects: s.projects.map((p) => (p.id === F.id ? { ...p, ...v } : p)) },
          mine = z.tasks.filter((k) => k.pid === F.id),
          open = mine.filter((k) => !k.done).map((k) => k.id);
        if (oldP.type !== v.type) z.ints = this.retype(z, open, false);
        else if (canRe && F.re) z.ints = this.retype(z, pT, true);
        else if (v.type === 'fixed' && v.rate !== oldP.rate) {
          // вся работа уже сдана или новая сумма меньше полученной: пересчитать доли
          const got = mine.reduce((a, k) => a + (k.done ? k.paid || 0 : 0), 0);
          if (got && (!open.length || v.rate < got))
            z.tasks = z.tasks.map((k) =>
              k.pid === F.id && k.done ? { ...k, paid: ((k.paid || 0) * v.rate) / got } : k,
            );
        }
        return this.pop({ ...cut, ints: z.ints, tasks: z.tasks, projects: z.projects });
      }
      const id = uid('p');
      this.pop({
        projects: [...s.projects, { id, ...v }],
        ...(s.stack[s.stack.length - 1] === 'timer' ? { sheet: 'pickT', pp: id } : {}),
      });
    };
    const saveTask = (go) => {
      if (nameBad || numBad) return this.put({ form: { ...F, err: true } });
      go = go === true && !F.done;
      const id = F.id ?? uid('t'),
        old = s.tasks.find((k) => k.id === id),
        v = {
          skip: !!old?.skip && F.name.trim() === old.name,
          pid: F.pid,
          name: F.name.trim(),
          desc: F.desc,
          tags: F.tags,
          rate: F.rate.trim() === '' ? null : num(F.rate),
          plan: num(F.plan),
          done: F.done,
          doneAt: F.done ? (old?.doneAt ?? this.now()) : null,
          paid: F.done ? (old?.paid ?? null) : null,
        },
        x = F.id ? this.cut(s) : {};
      x.ints ??= s.ints;
      x.tasks = old ? s.tasks.map((k) => (k.id === id ? { ...k, ...v } : k)) : [...s.tasks, { id, ...v }];
      if (F.done && !old?.done) {
        const z = { ...s, tasks: x.tasks };
        x.tasks = x.tasks.map((k) => (k.id === id ? { ...k, paid: this.price(z, k) } : k));
      }
      if (old) {
        const z = { ...s, tasks: x.tasks, ints: x.ints };
        if (old.pid !== F.pid) {
          x.ints = this.retype(z, [id], true);
          if (s.selT === id) x.selP = F.pid;
        } else if (old.done && !F.done) x.ints = this.retype(z, [id], false);
        else if (canRe && F.re) x.ints = this.retype(z, [id], true);
        // исправили цену уже завершённой задачи
        if (old.done && F.done && ty === 'task' && v.rate !== old.rate)
          x.tasks = x.tasks.map((k) => (k.id === id ? { ...k, paid: v.rate ?? fp.rate } : k));
      }
      if (F.id && F.done && s.selT === id) Object.assign(x, { run: null, base: 0, baseM: 0, selT: null });
      if (!F.id && num(F.spent) > 0)
        x.ints = [
          {
            id: uid('i'),
            tid: id,
            at: this.now(),
            old: true,
            dur: Math.round(num(F.spent) * 3600),
            r: ty === 'hour' ? (v.rate ?? fp.rate) : 0,
          },
          ...s.ints,
        ];
      if (go) {
        const same = s.selT === id;
        if (!F.id) x.ints = [...x.ints.filter((i) => !s.ints.includes(i)), ...this.flush(s)];
        else if (!same && !x.base) x.ints = this.flush({ ...s, ints: x.ints });
        host.hit('medium');
        return this.put({
          ...x,
          ...(same ? {} : { base: 0, baseM: 0 }),
          selP: F.pid,
          selT: id,
          run: 'running',
          segS: this.now(),
          sheet: null,
          screen: 'timer',
          stack: [],
        });
      }
      if (!F.id && s.stack[s.stack.length - 1] === 'timer' && !F.done) {
        const add = x.ints.filter((i) => !s.ints.includes(i));
        Object.assign(x, this.jump(s, F.pid, id));
        x.ints = [...add, ...this.flush(s)];
      }
      this.pop(x);
    };
    const hk = s.tasks.find((k) => k.id === s.curT),
      hrows = hk ? rowsFor(hk.id) : [];
    const hist = {
      name: hk ? hk.name : '',
      total: hk ? this.span(taskSecs(hk.id)) : '',
      rows: hrows,
      has: hrows.length > 0,
      none: !hrows.length,
    };

    // Секундомер
    const sp = s.selP ? this.proj(s, s.selP) : null,
      sk = s.tasks.find((k) => k.id === s.selT) ?? null,
      seg = this.seg(s),
      sess = Math.floor(s.base + seg),
      running = s.run === 'running',
      paused = s.run === 'paused',
      busy = running || paused;
    const acts = sp ? s.tasks.filter((k) => k.pid === sp.id && !k.done) : [],
      total = sk ? taskSecs(sk.id) : 0,
      realSess = s.base + seg,
      planS = sk ? (sk.plan || 0) * 3600 : 0,
      pct = planS ? Math.round((total / planS) * 100) : 0,
      trows = sk ? rowsFor(sk.id).slice(0, 3) : [];
    const tm = {
      jobName: sk ? sk.name : t.newJob,
      jobSub: sk ? (sp && !sp.none ? sp.name : '') : t.newJobS,
      hasP: !!sp,
      pName: sp ? sp.name : t.chooseP,
      tName: sk ? sk.name : t.chooseT,
      pInk: sp ? c.ink : c.acc,
      tInk: sk ? c.ink : c.acc,
      state: running ? t.sRun : paused ? t.sPause : t.sReady,
      total: sk ? t.totalTask + ' ' + this.span(total) : '',
      digits: (two(Math.floor(sess / 3600)) + ':' + two(Math.floor(sess / 60) % 60) + ':' + two(sess % 60))
        .split('')
        .map((n) => ({ n, w: n === ':' ? 0.34 : 0.665 })),
      clock: two(Math.floor(sess / 3600)) + ':' + two(Math.floor(sess / 60) % 60) + ':' + two(sess % 60),
      hourly: !sp || sp.type === 'hour',
      byPlan: !!sp && sp.type !== 'hour',
      money: this.money(sk ? s.baseM + this.segM(s) : 0),
      planText: planS ? this.span(total) + ' / ' + this.span(planS) : t.noPlan,
      pct: planS ? pct + '%' : '',
      bar: Math.min(100, pct),
      rows: trows,
      hasHist: trows.length > 0,
      needTask: !sk,
      hint: t.hintP,
      create: false,
      idle: !busy,
      cant: false,
      startBg: c.hot,
      startInk: INK,
      running,
      paused,
      canFinish: !!sk,
    };
    const m0 = mid(this.now()),
      rel = (ms) => Math.max(0, Math.min(86400, (ms - m0) / 1000));
    const today = s.ints
      .filter((i) => i.dur == null && i.e > m0)
      .map((i) => ({ s: rel(i.s), e: rel(i.e), bg: i.tid === s.selT ? c.acc : c.fld }));
    if (running) today.push({ s: rel(s.segS), e: rel(this.now()), bg: c.hot });
    const lo = Math.min(8, ...today.map((i) => Math.floor(i.s / 3600))),
      hi = Math.max(20, ...today.map((i) => Math.ceil(i.e / 3600))),
      w = (hi - lo) * 3600;
    const tape = today.map((i) => ({ l: ((i.s - lo * 3600) / w) * 100, w: ((i.e - i.s) / w) * 100, bg: i.bg })),
      ticks = [0, 1, 2, 3, 4].map((n) => ({
        n: lo + ((hi - lo) * n) / 4 === 24 ? '24:00' : toHM((lo + ((hi - lo) * n) / 4) * 3600),
      }));
    const commit = (x) => ({ ints: this.flush(s), ...x }),
      long = running && seg > 8 * 3600 && s.longOk !== s.segS;
    const longFix = () => {
      const ints = this.flush(s),
        i = ints[0];
      this.put({
        ints,
        run: null,
        base: 0,
        baseM: 0,
        sheet: 'time',
        iv: {
          id: i.id,
          tid: i.tid,
          date: iso(i.s),
          s: clk(i.s),
          e: clk(i.e),
          s0: i.s,
          e0: i.e,
          k0: iso(i.s) + clk(i.s) + clk(i.e),
        },
      });
    };
    // Короткий вопрос о задаче и заказчике
    const whoP = (id) => {
      const p = s.projects.find((x) => x.id === id);
      return p && !T.qP.includes(p.name) ? p.client || p.name : '';
    };
    const ask = (x) =>
      this.put({
        sheet: 'who',
        who: { task: '', client: whoP(s.pp ?? s.selP), pid: s.pp ?? s.selP, go: true, edit: null, ...x },
      });
    const Q = s.who ?? { task: '', client: '' },
      low = (x) => (x || '').trim().toLowerCase(),
      wset = (k) => (e) => this.put({ who: { ...this.s.who, [k]: e.target.value } });
    const whoDone = (skip) => {
      if (skip && (Q.edit || Q.tour)) return this.put({ sheet: null, tour: false, ob: 0 });
      const name = skip ? '' : Q.task.trim(),
        cl = skip ? '' : Q.client.trim(),
        v = num(quick);
      let projects = s.projects,
        def = s.def;
      if (!s.seen && v > 0) def = v;
      const own = projects.find((x) => x.id === Q.pid);
      let p = skip
        ? own
        : cl
          ? own && low(whoP(own.id)) === low(cl)
            ? own
            : projects.find((x) => low(x.client) === low(cl) || low(x.name) === low(cl))
          : projects.find((x) => T.qP.includes(x.name));
      if (!cl && (Q.edit || Q.pid === 'none')) p = own ?? this.proj(s, 'none');
      if (!p) p = cl ? null : projects.find((x) => T.qP.includes(x.name));
      if (!p) {
        p = { id: uid('p'), name: cl || t.qP, client: cl, type: 'hour', rate: def, tags: '' };
        projects = [...projects, p];
      }
      if (Q.edit) {
        const cut = this.cut(s),
          was = s.tasks.find((k) => k.id === Q.edit),
          tasks = s.tasks.map((k) =>
            k.id === Q.edit ? { ...k, pid: p.id, name: name || k.name, skip: !name && k.skip } : k,
          ),
          z = { ...s, ...cut, projects, tasks };
        return this.put({
          ...cut,
          sheet: null,
          projects,
          tasks,
          selP: s.selT === Q.edit ? p.id : s.selP,
          ints: was.pid === p.id ? z.ints : this.retype(z, [Q.edit], true),
        });
      }
      const k = {
          id: uid('t'),
          pid: p.id,
          name: name || t.noName,
          skip: !name,
          desc: '',
          tags: '',
          plan: 0,
          done: false,
          doneAt: null,
          rate: null,
        },
        on = running || Q.go;
      this.put({
        seen: true,
        ints: this.flush(s),
        def,
        projects,
        tasks: [...s.tasks, k],
        sheet: null,
        tour: false,
        ob: 0,
        pp: null,
        selP: p.id,
        selT: k.id,
        base: 0,
        baseM: 0,
        run: on ? 'running' : null,
        segS: on ? this.now() : 0,
      });
    };
    // у заказчика может быть несколько проектов с разной оплатой
    const chips = s.projects
      .filter((p) => whoP(p.id) && !(p.id === Q.pid && low(whoP(p.id)) === low(Q.client)))
      .map((p) => {
        const n = whoP(p.id),
          many = s.projects.filter((x) => low(whoP(x.id)) === low(n)).length > 1;
        return { id: p.id, n, label: many && p.name !== n ? n + ': ' + p.name : n };
      })
      .slice(0, 4);
    const wh = {
      task: Q.task,
      client: Q.client,
      onTask: wset('task'),
      onClient: wset('client'),
      ok: () => whoDone(!Q.task.trim() && !Q.client.trim()),
      skip: () => whoDone(true),
      key: (e) => {
        if (e.key === 'Enter') whoDone(!Q.task.trim() && !Q.client.trim());
      },
      label: Q.edit ? t.save : t.whoGo,
      fresh: !Q.edit,
      edit: !!Q.edit,
      other: set({ sheet: 'pickP', pp: null }),
      hasChips: chips.length > 0,
      chips: chips.map((h) => ({
        n: h.label,
        pick: () => this.put({ who: { ...this.s.who, client: h.n, pid: h.id } }),
      })),
    };
    const start = () =>
        !sk ? ask({}) : !this.calm() && (host.hit('medium'), 1) && this.put({ run: 'running', segS: this.now() }),
      pause = () =>
        !this.calm() &&
        (host.hit('light'), 1) &&
        this.put(commit({ run: 'paused', base: realSess, baseM: s.baseM + this.segM(s) })),
      stop = () => !this.calm() && (host.good(), 1) && this.put(commit({ run: null, base: 0, baseM: 0 }));

    // Профиль
    const days = { day: 1, week: 7, month: 30, all: INF }[s.period],
      ids = [...s.projects.map((p) => p.id), 'none'];
    const per = ids.map((id) => ({
        name: this.proj(s, id).name,
        sec: this.secs(s, id, days),
        m: this.earn(s, id, days),
      })),
      kf = s.topBy === 'time' ? 'sec' : 'm';
    const top = per
      .filter((p, i) => ids[i] !== 'none' && p[kf] > 0)
      .sort((a, b) => b[kf] - a[kf])
      .slice(0, 3);
    const wipAll = ids.reduce((a, id) => a + this.wip(s, id, this.from(days)), 0);
    const st = {
      wip: t.wip + ' ' + this.money(wipAll),
      hasWip: wipAll >= 0.01,
      time: this.span(per.reduce((a, p) => a + p.sec, 0)),
      money: this.money(per.reduce((a, p) => a + p.m, 0)),
      has: top.length > 0,
      none: !top.length,
      top: top.map((p) => ({
        name: p.name,
        val: kf === 'sec' ? this.span(p.sec) : this.money(p.m),
        w: (p[kf] / top[0][kf]) * 100,
      })),
    };

    // Шторки
    const I = s.iv ?? { date: '', s: '', e: '' },
      ui = (k) => (e) => this.put({ iv: { ...this.s.iv, [k]: e.target.value } });
    let ts = NaN,
      te = NaN;
    if (I.date && I.s && I.e) {
      if (I.k0 === I.date + I.s + I.e) {
        ts = I.s0;
        te = I.e0;
      } else {
        ts = new Date(I.date + 'T' + I.s).getTime();
        te = new Date(I.date + 'T' + I.e).getTime();
        if (te < ts) {
          const d = new Date(te);
          d.setDate(d.getDate() + 1);
          te = d.getTime();
          if (te - ts > (I.id ? 24 : 12) * 36e5) te = NaN;
        }
      }
    }
    const fut = te > this.now() + 6e4,
      okT = te > ts && !fut;
    const hit = okT && this.all(s).find((i) => i.dur == null && i.id !== I.id && i.s < te - 6e4 && i.e > ts + 6e4);
    const iv = {
      hit: !!hit,
      hitText: hit
        ? t.overlap + ' ' + clk(hit.s) + '–' + clk(hit.e) + ': ' + (s.tasks.find((k) => k.id === hit.tid)?.name ?? '')
        : '',
      date: I.date,
      max: iso(this.now()),
      s: I.s,
      e: I.e,
      bad: !okT,
      good: okT,
      err: fut ? t.future : t.badTime,
      line: okT ? c.fld : c.bad,
      old: !!I.id,
      dur: okT ? this.span((te - ts) / 1000) : '',
      over: okT && iso(ts) !== iso(te),
      onS: ui('s'),
      onE: ui('e'),
      onDate: ui('date'),
    };
    const saveTime = () => {
      if (!okT) return;
      const k = s.tasks.find((x) => x.id === I.tid),
        v = { s: ts, e: te, dur: undefined, at: undefined, old: undefined };
      this.put({
        sheet: null,
        ints: I.id
          ? s.ints.map((i) => (i.id === I.id ? { ...i, ...v } : i))
          : [
              ...s.ints,
              { id: uid('i'), tid: I.tid, r: this.proj(s, k.pid).type === 'hour' ? this.rateOf(s, k) : 0, ...v },
            ],
      });
    };
    const R = s.rt ?? { val: '', mode: 'all', sel: [] },
      rBad = R.val.trim() === '' || Number.isNaN(num(R.val)),
      hp = s.projects.filter((p) => p.type === 'hour');
    const rt = {
      val: R.val,
      on: (e) => this.put({ rt: { ...this.s.rt, val: e.target.value } }),
      err: rBad,
      line: rBad ? c.bad : c.fld,
      sel: R.mode === 'sel',
      modes: [
        ['all', t.mAll],
        ['new', t.mNew],
        ['sel', t.mSel],
      ].map(([id, label]) => ({
        label,
        on: R.mode === id,
        ring: R.mode === id ? 7 : 2,
        ringInk: R.mode === id ? c.acc : c.fld,
        pick: () => this.put({ rt: { ...R, mode: id } }),
      })),
      ps: hp.map((p) => ({
        name: p.name,
        rate: this.rateNum(p.rate),
        on: R.sel.includes(p.id),
        flip: () =>
          this.put({ rt: { ...R, sel: R.sel.includes(p.id) ? R.sel.filter((x) => x !== p.id) : [...R.sel, p.id] } }),
      })),
    };
    const saveRate = () => {
      if (rBad) return;
      const v = num(R.val);
      this.put({
        ...this.cut(s),
        sheet: null,
        def: R.mode === 'sel' ? s.def : v,
        projects: s.projects.map((p) =>
          p.type === 'hour' && (R.mode === 'all' || (R.mode === 'sel' && R.sel.includes(p.id))) ? { ...p, rate: v } : p,
        ),
      });
    };
    const moving = s.sheet === 'moveP',
      listP = s.sheet === 'pickP' || moving,
      pp = s.pp ?? s.selP,
      ppT = s.tasks.filter((k) => k.pid === pp && !k.done),
      rows = listP
        ? [...s.projects, this.proj(s, 'none')].map((p) => ({
            name: p.name,
            sub: this.rateText(p),
            on: p.id === (moving ? F.pid : s.selP),
            pick: () =>
              this.put(moving ? { sheet: null, form: { ...F, pid: p.id, re: false } } : { sheet: 'pickT', pp: p.id }),
          }))
        : ppT.map((k) => ({
            name: k.name,
            sub: this.span(taskSecs(k.id)),
            on: k.id === s.selT,
            pick: () => this.put({ ...(k.id !== s.selT ? { ints: this.flush(s) } : {}), ...this.jump(s, pp, k.id) }),
          }));
    const dayI = this.all(s).filter((i) => this.part(i, m0) > 0),
      dayRows = dayI
        .map((i) => ({ i, k: s.tasks.find((k) => k.id === i.tid) }))
        .filter((x) => x.k)
        .sort((a, b) => when(b.i) - when(a.i))
        .map(({ i, k }) => ({
          name: k.name,
          range: i.dur != null ? t.manual : clk(i.s) + '–' + (i.id ? clk(i.e) : '…'),
          dur: this.span(this.part(i, m0)),
          edit: i.id
            ? () =>
                rowsFor(k.id)
                  .find((x) => x.id === i.id)
                  .edit()
            : () => {},
        }));
    const day = {
      sum: this.money(this.bank(s)),
      time: this.span(dayI.reduce((a, i) => a + this.part(i, m0), 0)),
      rows: dayRows,
      has: dayRows.length > 0,
      none: !dayRows.length,
    };
    const sh = {
      day: s.sheet === 'day',
      who: s.sheet === 'who',
      swap: running && s.sheet === 'pickT',
      title:
        {
          pickP: t.chooseP,
          moveP: t.chooseP,
          pickT: t.chooseT,
          day: t.today,
          who: t.whoT,
          time: I.id ? t.editTimeT : t.addTimeT,
          rate: t.rateT,
        }[s.sheet] ?? '',
      list: listP || s.sheet === 'pickT',
      has: rows.length > 0,
      none: !rows.length,
      rows,
      add: () => (listP ? mkP() : ask({ pid: pp, client: whoP(pp) })),
      addLabel: listP ? t.createProject : t.createTask,
      time: s.sheet === 'time',
      pickDay: true,
      rate: s.sheet === 'rate',
    };

    // Диалоги
    const dropP = () => {
      const gone = s.tasks.filter((k) => k.pid === s.cur).map((k) => k.id),
        hit = s.selP === s.cur;
      this.pop({
        dlg: null,
        projects: s.projects.filter((p) => p.id !== s.cur),
        tasks: s.tasks.filter((k) => k.pid !== s.cur),
        ints: s.ints.filter((i) => !gone.includes(i.tid)),
        ...(hit ? { selP: null, selT: null, run: null, base: 0, baseM: 0 } : {}),
      });
    };
    const dropT = () =>
      this.pop({
        dlg: null,
        tasks: s.tasks.filter((k) => k.id !== F.id),
        ints: s.ints.filter((i) => i.tid !== F.id),
        ...(s.selT === F.id ? { selT: null, run: null, base: 0, baseM: 0 } : {}),
      });
    const D = {
      delP: [t.dPT, t.dPX, t.del, dropP, 1],
      delT: [t.dTT, t.dTX, t.del, dropT, 1],
      finish: [
        t.dFT,
        [
          busy ? t.dFS + ' ' + t.dFX : '',
          sk && this.price(s, sk) ? t.dFM + ' ' + this.money(this.price(s, sk)) + '.' : '',
        ]
          .filter(Boolean)
          .join(' '),
        t.dFO,
        () =>
          (host.good(), 1) &&
          this.put({
            ...commit({ dlg: null, run: null, base: 0, baseM: 0, selT: null }),
            tasks: s.tasks.map((k) =>
              k.id === s.selT ? { ...k, done: true, doneAt: this.now(), paid: this.price(s, k) } : k,
            ),
          }),
      ],
    }[s.dlg] ?? ['', '', '', () => {}];
    const dl = {
      danger: !!D[4],
      title: D[0],
      text: D[1],
      okLabel: D[2],
      ok: D[3],
      bg: D[4] ? c.badBg : c.hot,
      ink: D[4] ? c.bad : INK,
      no: t.cancel,
    };

    const root = s.stack.length === 0,
      looseN = s.tasks.filter((k) => k.pid === 'none').length;
    const onHome = is.timer,
      nav = { bg: onHome ? c.hbar : c.sur, line: onHome ? c.hbar : c.line };
    const tabs = [
      ['projects', t.projects, 'M4 7h16M4 12h16M4 17h9'],
      ['timer', t.timer, 'M12 5a8 8 0 1 0 0 16a8 8 0 1 0 0-16M12 9v4l2.5 2M9.5 2h5'],
      ['stats', t.stats, 'M5 20v-8M12 20V4M19 20v-12'],
      [
        'profile',
        t.profile,
        'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M4.5 20.5c1-4 4-5.500 7.500-5.500s6.500 1.500 7.500 5.500',
      ],
    ].map(([id, label, d]) => ({
      label,
      d,
      pill: s.screen === id ? (onHome ? c.hbtn : c.tint) : 'transparent',
      ink: onHome ? (s.screen === id ? c.hot : c.hmut) : s.screen === id ? c.acc : c.mut,
      cur: s.screen === id ? 'page' : false,
      go: () => {
        host.tick();
        this.put({ screen: id, stack: [] });
      },
    }));
    const pays = sk && this.proj(s, sk.pid).type !== 'hour',
      tip = pays ? (!sk.plan ? t.needPlan : total >= planS ? t.planFull : '') : '',
      qBad = !(num(quick) > 0);
    const quickGo = () => {
      if (qBad) return;
      if (s.tour) this.put({ def: num(quick) });
      ask({ pid: null, client: '', tour: s.tour });
    };
    const empty = !s.projects.length && !sk && !s.seen,
      wait = empty && s.store === 'wait' && !s.tour,
      first = s.tour || (empty && !wait),
      stepN = s.sheet === 'who' ? 2 : s.ob;
    const addTime = () => {
      const tid = is.timer ? s.selT : s.curT,
        n = this.now(),
        lastE = Math.max(0, ...s.ints.filter((i) => i.dur == null).map((i) => i.e)),
        e = running ? s.segS : n,
        b = lastE >= mid(n) && lastE < e - 6e4 ? lastE : e - 36e5;
      this.put({ sheet: 'time', iv: { id: null, tid, date: iso(b), s: clk(b), e: clk(e) } });
    };
    const U = host.user,
      who = U ? [U.first_name, U.last_name].filter(Boolean).join(' ') : '';
    const share = () =>
      host.share(
        t.shareT +
          ' ' +
          this.money(this.bank(s)).replace(/\u00a0/g, ' ') +
          ' ' +
          '(' +
          day.time.replace(/\u00a0/g, ' ') +
          ')',
        t.copied,
      );
    // Кнопки под приложением: в Telegram это его собственные MainButton и SecondaryButton
    const B = (text, on, ok = true) => ({ text, on, ok }),
      no = B(t.cancel, () => this.put({ sheet: null, pp: null })),
      saveB = (on, ok) => [B(t.save, on, ok), no];
    const keys = s.dlg
      ? []
      : s.sheet
        ? sh.list
          ? moving
            ? [no]
            : [B(sh.addLabel, sh.add)]
          : sh.who
            ? [B(wh.label, wh.ok), wh.fresh ? B(t.skip, wh.skip) : B(t.other, wh.other)]
            : sh.time
              ? saveB(saveTime, okT)
              : sh.rate
                ? saveB(saveRate, !rBad)
                : sh.day
                  ? [...(sk ? [B(t.addManual, () => addTime())] : []), B(t.share, share)]
                  : []
        : is.timer && first
          ? [
              B(t.next, s.ob ? quickGo : () => this.put({ ob: 1 }), !s.ob || !qBad),
              ...(s.ob
                ? [B(t.backW, () => this.put({ ob: 0 }))]
                : s.tour
                  ? [B(t.cancel, () => this.put({ tour: false, ob: 0 }))]
                  : []),
            ]
          : is.project
            ? [B(t.addTask, () => mkT(cp.id))]
            : is.projectForm
              ? [B(t.save, saveProject), B(t.cancel, () => this.pop({}))]
              : is.taskForm
                ? !F.done && !(s.selT === F.id && running)
                  ? [B(t.saveGo, () => saveTask(true)), B(t.save, () => saveTask())]
                  : [B(t.save, () => saveTask()), B(t.cancel, () => this.pop({}))]
                : is.history
                  ? [B(t.addManual, () => addTime())]
                  : [];
    const goBack = s.dlg
      ? () => this.put({ dlg: null })
      : s.sheet
        ? () => this.put({ sheet: null, pp: null })
        : is.timer && first && s.ob
          ? () => this.put({ ob: 0 })
          : s.tour
            ? () => this.put({ tour: false, ob: 0 })
            : !root
              ? () => this.pop({})
              : null;
    return {
      c,
      t,
      is,
      keys,
      goBack,
      backBar: !root,
      day,
      nav,
      openDay: set({ sheet: 'day' }),
      job: () =>
        !sk
          ? s.tasks.some((k) => !k.done)
            ? this.put({ sheet: 'pickP', pp: null })
            : ask({})
          : sk.skip || T.qP.includes(sp?.name)
            ? ask({ edit: sk.id, task: sk.skip ? '' : sk.name, pid: sk.pid, client: whoP(sk.pid) })
            : this.put({ sheet: 'pickP', pp: null }),
      me: { on: !!who, name: who, nick: U?.username ? '@' + U.username : '', ini: [...who][0] || '' },
      switches: [
        ['sound', t.sound, '', (v) => v && clink(4)],
        ...(host.canBuzz ? [['haptic', t.haptic, '', (v) => v && host.hit('medium')]] : []),
        ...(host.real ? [['remind', t.remindS, t.remindN, (v) => v && host.allow()]] : []),
      ].map(([k, label, note, then]) => ({
        label,
        note,
        hasNote: !!note,
        on: s[k],
        bg: s[k] ? c.hot : c.fld,
        knob: s[k] ? INK : '#FFFFFF',
        x: s[k] ? 20 : 0,
        flip: () => {
          this.put({ [k]: !s[k] });
          then(!s[k]);
        },
      })),
      canHome: host.canHome,
      addHome: () => host.addHome(),
      modal: !!s.sheet || (!!s.dlg && !host.popups),
      jar: { sum: this.money(this.bank(s)), tip },
      first,
      wait,
      notFirst: !first && !wait,
      demo: is.timer && first,
      ob: {
        one: s.ob === 0,
        two: s.ob > 0,
        next: set({ ob: 1 }),
        prev: set({ ob: 0 }),
        tour: s.tour,
        end: set({ tour: false, ob: 0 }),
        step: t.stepA + ' ' + (stepN + 1) + ' ' + t.stepB + ' 3',
        dots: [0, 1, 2].map((n) => ({ w: n === stepN ? 28 : 8, bg: n <= stepN ? c.hot : c.hdim })),
      },
      openTour: () => this.put({ screen: 'timer', stack: [], tour: true, ob: 0, quick: String(s.def) }),
      long,
      longText: t.longT + ' ' + this.span(seg) + '.',
      longFix,
      longOk: () => this.put({ longOk: s.segS }),
      flows: running && (!pays || (!!sk.plan && total < planS)),
      tipOn: !!tip,
      tip,
      q: {
        val: quick,
        on: (e) => this.put({ quick: e.target.value }),
        go: quickGo,
        key: (e) => {
          if (e.key === 'Enter') quickGo();
        },
        bad: qBad,
        line: qBad ? c.bad : c.fld,
      },
      dropsFrom: opt(
        [
          ['top', t.dropTop],
          ['center', t.dropMid],
        ],
        s.drop,
        (v) => {
          host.tick();
          this.put({ drop: v });
        },
      ),
      scenes: opt(
        [
          ['coins', t.scCoins],
          ['water', t.scWater],
        ],
        s.scene,
        (v) => {
          host.tick();
          this.put({ scene: v });
        },
      ),
      sc: {
        coins: s.scene === 'coins',
        water: s.scene === 'water',
        label: t.scene + ': ' + { coins: t.scCoins, water: t.scWater }[s.scene],
        next: () => {
          const v = { coins: 'water', water: 'coins' }[s.scene];
          host.tick();
          this.put({ scene: v });
          host.note({ coins: t.scCoins, water: t.scWater }[v]);
        },
      },
      saved: { db: host.real ? t.savedTg : t.savedDb, local: t.savedLocal, none: t.savedNo, wait: '' }[s.store],
      back: () => this.pop({}),
      backLabel: t.backW,
      canBack: !root,
      hasProjects: s.projects.length > 0,
      noProjects: !s.projects.length,
      plist,
      newProject: mkP,
      openLoose: openP('none'),
      looseInfo: this.count(looseN),
      pr,
      tlist,
      editProject: () =>
        this.go('projectForm', {
          form: {
            kind: 'p',
            id: cp.id,
            name: cp.name,
            client: cp.client ?? '',
            type: cp.type,
            rate: String(cp.rate),
            tags: cp.tags,
            err: false,
          },
        }),
      askDelProject: set({ dlg: 'delP' }),
      newTask: () => mkT(is.timer ? s.selP : cp.id),
      f,
      saveProject,
      saveTask,
      openHistory: () => this.go('history', { curT: F.id }),
      askDelTask: set({ dlg: 'delT' }),
      hist,
      addTime,
      tm,
      tape,
      ticks,
      busy,
      pickP: set({ sheet: 'pickP', pp: null }),
      pickT: () =>
        sk?.skip
          ? ask({ edit: sk.id, task: sk.skip ? '' : sk.name, pid: sk.pid, client: whoP(sk.pid) })
          : this.put({ sheet: 'pickT', pp: null }),
      wh,
      start,
      pause,
      stop,
      askFinish: set({ dlg: 'finish' }),
      openRate: () => this.put({ sheet: 'rate', rt: { val: String(s.def), mode: 'new', sel: [] } }),
      defRate: this.rateNum(s.def),
      periods: opt(
        [
          ['day', t.day],
          ['week', t.week],
          ['month', t.month],
          ['all', t.all],
        ],
        s.period,
        (v) => this.put({ period: v }),
      ),
      topBy: opt(
        [
          ['time', t.byTime],
          ['money', t.income],
        ],
        s.topBy,
        (v) => this.put({ topBy: v }),
      ),
      st,
      themes: opt(
        [
          ['light', t.light],
          ['dark', t.dark],
        ],
        theme,
        (v) => this.put({ theme: v }),
      ),
      shades: Object.keys(SHADES).map((id) => ({
        label: t['sh_' + id],
        on: s.shade === id,
        bg: palette('light', id).home,
        ring: s.shade === id ? c.ink : 'transparent',
        pick: () => {
          host.tick();
          this.put({ shade: id });
        },
      })),
      langs: opt(
        [
          ['ru', 'RU'],
          ['be', 'BY'],
          ['en', 'EN'],
        ],
        this.lang,
        (v) => {
          const i = L[v],
            ren =
              (...ks) =>
              (x) => {
                const key = ks.find((q) => T[q].includes(x.name));
                return key ? { ...x, name: T[key][i] } : x;
              };
          this.put({ lang: v, projects: s.projects.map(ren('qP')), tasks: s.tasks.map(ren('qT', 'noName')) });
        },
      ),
      tabsOn: is.projects || (is.timer && !first) || is.stats || is.profile,
      tabs,
      sheetOn: !!s.sheet,
      sh,
      closeSheet: set({ sheet: null, pp: null }),
      iv,
      saveTime,
      delTime: () => this.put({ sheet: null, ints: s.ints.filter((i) => i.id !== I.id) }),
      rt,
      saveRate,
      dlgOn: !!s.dlg && !host.popups,
      dl,
      closeDlg: set({ dlg: null }),
    };
  }
}
