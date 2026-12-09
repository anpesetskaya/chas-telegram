// ── Запуск ──
const app = new App(),
  ast = [...$('tpl').content.childNodes].map(parse).filter(Boolean);
let demo0 = 0,
  due = false,
  wasModal = null,
  before = null;
app.changed = (keys) => {
  if (keys.some((k) => k === 'ints' || KEEP.includes(k))) {
    local();
    push();
    host.timer(app.state);
  }
  if (!due) {
    due = true;
    queueMicrotask(() => {
      due = false;
      render();
    });
  }
};
const render = () => {
  const v = app.renderVals(),
    s = app.state,
    modal = s.dlg || s.sheet || null;
  if (modal && !wasModal) before = document.activeElement;
  const bar = document.activeElement?.closest?.('[data-bar]');
  patch($('app'), ast, [v]);
  if (bar && document.activeElement === document.body) bar.querySelector('button.go')?.focus();
  const home = document.querySelector('[data-raw=jar]') || $('park');
  if (jarEl.parentNode !== home) home.append(jarEl);
  if (v.demo) demo0 ||= Date.now();
  else demo0 = 0;
  document.documentElement.lang = s.lang;
  document.title = s.run ? v.tm.clock + ' Час' : 'Час: копилка фрилансера';
  host.paint(v, s);
  const kop = (v.demo ? (Date.now() - demo0) / 120 : v.first ? 0 : Math.max(0, app.bank(s) * 100)) + 1e-6;
  try {
    under();
    size();
    setBank(
      kop,
      (kop % 10) / 10,
      v.demo || (v.flows && !v.first),
      v.first ? 'coins' : s.scene,
      s.def * 8,
      v.c.coin,
      v.c.home,
      !v.first && s.drop === 'center',
      v.demo,
    );
  } catch (err) {
    console.warn(err);
  }
  if (modal && modal !== wasModal)
    (document.querySelector('[data-focus] [data-first]') || document.querySelector('[data-focus]'))?.focus();
  else if (!modal && wasModal && before?.isConnected) before.focus();
  wasModal = modal;
};
try {
  const x = JSON.parse(localStorage.getItem(LS));
  const old = x?.v === 2 ? slim(x.state) : x?.d?.main ? unpack(x.d) : null;
  if (old) {
    if (x.v === 2) base = slim(x.base);
    app.state = { ...app.state, ...old };
    fix();
    lsLast = slim(app.state);
  }
} catch {}
if (!lsLast) base.lang = app.state.lang = host.lang();
render();
connect();
host.timer(app.state);
let dayNow = mid(Date.now());
setInterval(() => {
  const d = mid(Date.now());
  if (app.state.run === 'running' || demo0 || d !== dayNow) {
    dayNow = d;
    render();
  }
}, 200);
new ResizeObserver(() => size()).observe(cv);
mqDark.addEventListener('change', render);
host.start(render);
new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) render();
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') host.back?.();
});
document.addEventListener('focusin', (e) => {
  if (e.target.matches('input,textarea')) setTimeout(() => e.target.scrollIntoView({ block: 'nearest' }), 300);
});
document.fonts?.ready.then(() => {
  if (W) wakeUp();
});
