const $ = (id) => document.getElementById(id);
const mqDark = matchMedia('(prefers-color-scheme:dark)'),
  calm = matchMedia('(prefers-reduced-motion:reduce)');

// ── Отрисовка: шаблон со вставками {{...}}, sc-if и sc-for ──
const HOLE = /\{\{\s*([\w.$]+)\s*\}\}/;
const comp = (str) => {
  const p = str.split(new RegExp(HOLE.source, 'g'));
  return p.length === 1
    ? { lit: str }
    : p.length === 3 && !p[0] && !p[2]
      ? { path: p[1].split('.') }
      : { parts: p.map((x, i) => (i % 2 ? x.split('.') : x)) };
};
const look = (path, sc) => {
  let o;
  for (let i = sc.length - 1; i >= 0; i--)
    if (path[0] in sc[i]) {
      o = sc[i][path[0]];
      break;
    }
  for (let k = 1; k < path.length && o != null; k++) o = o[path[k]];
  return o;
};
const val = (x, sc) =>
  'lit' in x ? x.lit : x.path ? look(x.path, sc) : x.parts.map((p, i) => (i % 2 ? (look(p, sc) ?? '') : p)).join('');
let nid = 0;
const parse = (n) => {
  if (n.nodeType === 3) return /^\s*$/.test(n.data) && n.data.includes('\n') ? null : { id: ++nid, text: comp(n.data) };
  if (n.nodeType !== 1) return null;
  const tag = n.localName,
    a = {};
  for (const x of n.attributes) a[x.name] = comp(x.value);
  return {
    id: ++nid,
    tag,
    ns: n.namespaceURI,
    a,
    raw: a['data-raw'],
    kids: [...n.childNodes].map(parse).filter(Boolean),
  };
};
const flat = (kids, sc, key, out) => {
  for (const n of kids) {
    if (n.tag === 'sc-if') {
      if (val(n.a.value, sc)) flat(n.kids, sc, key, out);
    } else if (n.tag === 'sc-for')
      (val(n.a.list, sc) || []).forEach((x, i) => flat(n.kids, [...sc, { [n.a.as.lit]: x }], key + '.' + i, out));
    else out.push({ n, sc, key: n.id + key });
  }
  return out;
};
const PROPS = new Set(['value', 'checked', 'disabled', 'inert']);
const patch = (el, kids, sc) => {
  let cur = el.firstChild;
  for (const v of flat(kids, sc, '', [])) {
    let d = cur;
    while (d && d._k !== v.key) d = d.nextSibling;
    if (d) {
      while (cur !== d) {
        const x = cur.nextSibling;
        cur.remove();
        cur = x;
      }
      cur = d.nextSibling;
    } else {
      d = v.n.text ? document.createTextNode('') : document.createElementNS(v.n.ns, v.n.tag);
      d._k = v.key;
      el.insertBefore(d, cur);
    }
    if (v.n.text) {
      const s = String(val(v.n.text, v.sc) ?? '');
      if (d.data !== s) d.data = s;
      continue;
    }
    if (!v.n.raw) patch(d, v.n.kids, v.sc);
    const h = (d._h ||= {}),
      old = (d._a ||= {});
    for (const k in v.n.a) {
      const x = val(v.n.a[k], v.sc);
      if (k.startsWith('on')) {
        const ev = k === 'onchange' && d.type !== 'checkbox' ? 'input' : k.slice(2);
        if (!(ev in h)) d.addEventListener(ev, (e) => h[ev](e));
        h[ev] = x;
      } else if (PROPS.has(k)) {
        if (d[k] !== x) d[k] = x;
      } else if (old[k] !== x) {
        old[k] = x;
        if (x == null || (x === false && !k.startsWith('aria-'))) d.removeAttribute(k);
        else d.setAttribute(k, x);
      }
    }
  }
  while (cur) {
    const x = cur.nextSibling;
    cur.remove();
    cur = x;
  }
};
