// ── Сохранение: аккаунт Claude, копия в браузере. Правки с разных устройств сливаются по записям ──
const SET = ['def', 'theme', 'lang', 'sound', 'haptic', 'remind', 'scene', 'shade', 'seen', 'drop'],
  RUN = ['selP', 'selT', 'run', 'base', 'baseM', 'segS', 'longOk'],
  LISTS = ['projects', 'tasks', 'ints'],
  KEEP = [...SET, ...RUN, 'projects', 'tasks'],
  LS = 'chas-v1' + (host.real && host.user ? '-' + host.user.id : '');
const month = (i) => 'm-' + iso(when(i)).slice(0, 7),
  clean = (x) => JSON.parse(JSON.stringify(x));
const stab = (x) =>
  JSON.stringify(x, (k, v) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((n) => [n, v[n]]),
        )
      : v,
  ) ?? 'null';
const slim = (s) => clean(Object.fromEntries([...KEEP, 'ints'].map((k) => [k, s[k] ?? BASE[k]])));
const pack = (x, months) => {
  const d = { main: Object.fromEntries(KEEP.map((k) => [k, x[k]])) };
  for (const k of months) d[k] = { ints: [] };
  for (const i of x.ints) (d[month(i)] ||= { ints: [] }).ints.push(i);
  return clean(d);
};
const unpack = (d) =>
  slim({
    ...d.main,
    ints: Object.keys(d)
      .filter((k) => k.startsWith('m-'))
      .flatMap((k) => d[k].ints || []),
  });
const merge = (b, l, r) => {
  const o = {},
    same = (x, y) => stab(x) === stab(y);
  for (const k of SET) o[k] = same(l[k], b[k]) ? r[k] : l[k];
  const t = RUN.every((k) => same(l[k], b[k])) ? r : l;
  for (const k of RUN) o[k] = t[k];
  for (const k of LISTS) {
    const m = (x) => new Map(x[k].map((i) => [i.id, i])),
      B = m(b),
      A = m(l),
      R = m(r);
    o[k] = [...new Set([...R.keys(), ...A.keys()])]
      .map((id) => {
        const x = A.get(id),
          y = R.get(id),
          z = B.get(id);
        return same(x, z) ? y : same(y, z) ? x : (x ?? y);
      })
      .filter(Boolean);
  }
  return o;
};
let col = null,
  ready = false,
  base = slim(BASE),
  sent = {},
  saving = false,
  pend = null,
  tmr = 0,
  lsLast = null;
const local = () => {
  try {
    const x = slim(app.state);
    localStorage.setItem(LS, JSON.stringify({ v: 2, state: x, base }));
    lsLast = x;
    return true;
  } catch {
    return false;
  }
};
const adopt = (x) => {
  if (stab(x) === stab(slim(app.state))) return;
  app.state = { ...app.state, ...x };
  fix();
  render();
};
const push = async () => {
  if (!col || !ready || saving) return;
  const x = slim(app.state),
    d = pack(
      x,
      Object.keys(sent).filter((k) => k !== 'main'),
    ),
    todo = [...Object.keys(d).filter((k) => k !== 'main'), 'main'].filter((k) => sent[k] !== stab(d[k]));
  if (!todo.length) {
    base = x;
    local();
    return;
  }
  saving = true;
  let ok = true;
  try {
    for (const k of todo) {
      await col.doc(k).set(d[k]);
      sent[k] = stab(d[k]);
    }
    base = x;
  } catch {
    ok = false;
  }
  saving = false;
  const kept = local(),
    st = ok ? 'db' : kept ? 'local' : 'none';
  if (app.state.store !== st) app.put({ store: st });
  if (pend) {
    const p = pend;
    pend = null;
    arrive(p);
  } else if (ok) push();
  if (!ok) {
    clearTimeout(tmr);
    tmr = setTimeout(push, 10000);
  }
};
const arrive = (d) => {
  if (saving) {
    pend = d;
    return;
  }
  ready = true;
  sent = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, stab(v)]));
  const r = unpack(d),
    x = d.main ? merge(base, slim(app.state), r) : slim(app.state);
  if (d.main) base = r;
  adopt(x);
  local();
  if (app.state.store !== 'db') app.put({ store: 'db' });
  push();
};
// Починить ссылки после слияния
const fix = () => {
  const s = app.state;
  if (s.scene !== 'water') s.scene = 'coins';
  if (s.projects.length || s.tasks.length) s.seen = true;
  if (s.run === 'running' && !s.segS) s.run = null;
  s.tasks = s.tasks.filter((k) => k.pid === 'none' || s.projects.some((p) => p.id === k.pid));
  const ids = new Set(s.tasks.map((k) => k.id));
  s.ints = s.ints.filter((i) => ids.has(i.tid));
  for (const k of s.tasks) if (k.done && k.paid == null) k.paid = app.price(s, k);
  const cur = s.tasks.find((k) => k.id === s.selT);
  if (!cur || cur.done) Object.assign(s, { selT: null, run: null, base: 0, baseM: 0 });
  if (s.selP && s.selP !== 'none' && !s.projects.some((p) => p.id === s.selP)) s.selP = null;
  if (s.form?.id && ![...s.projects, ...s.tasks].some((x) => x.id === s.form.id))
    Object.assign(s, { screen: 'projects', stack: [], form: null, sheet: null, dlg: null });
};
const connect = async () => {
  const solo = () => {
    if (app.state.store !== 'db') app.put({ store: local() ? 'local' : 'none' });
  };
  if (host.real) {
    if (!host.cloud) return solo();
    const pull = () =>
      host.cloud.load().then(arrive, () => {
        if (!ready) solo();
      });
    col = host.cloud;
    host.onWake = pull;
    return pull();
  }
  if (!window.claude?.use) return solo();
  const late = setTimeout(solo, 10000);
  let db = null,
    id = null;
  try {
    db = await window.claude.use('db');
    const u = db && (await window.claude.use('user'));
    id = u && (await u.id());
  } catch {}
  if (!db || !id) {
    clearTimeout(late);
    return solo();
  }
  col = db.collection('data/users/' + id);
  col.onSnapshot((snap) => {
    if (snap.metadata?.fromCache) return;
    clearTimeout(late);
    const d = {};
    snap.docs.forEach((x) => {
      d[x.id] = clean(x.data());
    });
    arrive(d);
  }, solo);
};
addEventListener('storage', (ev) => {
  if (ev.key !== LS || !ev.newValue || !lsLast) return;
  try {
    const r = JSON.parse(ev.newValue);
    if (r.v !== 2) return;
    const x = merge(lsLast, slim(app.state), r.state);
    lsLast = r.state;
    adopt(x);
    if (!col) base = r.base;
  } catch {}
});
