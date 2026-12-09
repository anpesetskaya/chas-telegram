// ── Копилка: заработанные монеты ложатся в кучу, капли поднимают воду. Дождь идёт только на заставке ──
const jarEl = $('jar'),
  cv = jarEl.querySelector('canvas'),
  g = cv.getContext('2d');
const { Engine, Bodies, Body, Composite, Sleeping, Events } = Matter;
const KIND = [
    { v: 1e6, r: 28, a: '#FFFFFF', b: '#FFC629', e: '#B67900', ink: '#0F2F8F' },
    { v: 1e5, r: 25, a: '#FF9F1C', b: '#FFD08A', e: '#A85B00', ink: '#3D2000' },
    { v: 1e4, r: 22, a: '#FFC629', b: '#F4F7FF', e: '#8A99C4', ink: '#4A3000' },
    { v: 1000, r: 19.5, a: '#3F78FF', b: '#FFC629', e: '#B67900', ink: '#FFFFFF' },
    { v: 100, r: 17, a: '#FFB90F', b: '#FFDB70', e: '#B67900', ink: '#4A3000' },
    { v: 10, r: 14.5, a: '#FFDC6B', b: '#FFF0B8', e: '#C08A12', ink: '#5C4300' },
  ],
  LOW = KIND.length - 1;
const THICK = 0.42,
  TILT = 0.24,
  DT = 1 / 120; // толщина монеты и наклон взгляда сверху
const eng = Engine.create({ enableSleeping: true, positionIterations: 8, velocityIterations: 6 }),
  world = eng.world;
eng.gravity.y = 1.6;
let scene = 'coins',
  walls = [],
  shown = null,
  held = null,
  move = null,
  quietAt = 0,
  W = 0,
  H = 0,
  dpr = 1,
  S = 1,
  coins = [],
  gone = [],
  queue = [],
  raf = 0,
  last = 0,
  acc = 0,
  still = 0,
  live = false,
  nextAt = 0,
  loud = 0;
let storm = false, // дождь на заставке
  middle = false, // монетка растёт в центре, иначе просто падает сверху
  head = 0,
  fill = 0,
  rain = [],
  haze = [],
  hazeOf = '',
  drops = [],
  bits = [],
  wave = [],
  waveV = [],
  level = 0,
  levelTo = 0,
  part = 0,
  clock = 0;
const wet = () => scene === 'water',
  solid = () => !wet();
const face = (k, r, c) => {
  c.beginPath();
  c.arc(0, 0, r, 0, 7);
  c.fillStyle = k.e;
  c.fill();
  c.beginPath();
  c.arc(0, 0, r * 0.95, 0, 7);
  c.fillStyle = k.b;
  c.fill();
  c.beginPath();
  c.arc(0, 0, r * 0.8, 0, 7);
  c.fillStyle = k.a;
  c.fill();
  c.lineWidth = Math.max(1, r * 0.05);
  c.strokeStyle = k.e;
  c.stroke();
  c.lineCap = c.lineJoin = 'round';
  c.lineWidth = r * 0.15;
  for (const [d, col] of [
    [r * 0.045, k.b],
    [0, k.ink],
  ]) {
    c.strokeStyle = col;
    c.beginPath();
    c.moveTo(0, -r * 0.46 + d);
    c.lineTo(0, r * 0.06 + d);
    c.lineTo(r * 0.32, r * 0.26 + d);
    c.stroke();
  }
};
// Монета с ребром: ry — насколько лицо раскрыто к зрителю
const disc = (k, r, ry, t) => {
  const up = Math.sqrt(Math.max(0, 1 - (ry / r) ** 2)),
    h = (t * up) / 2;
  g.beginPath();
  g.moveTo(-r, -h);
  g.lineTo(-r, h);
  g.ellipse(0, h, r, ry, 0, Math.PI, 0, true);
  g.lineTo(r, -h);
  g.ellipse(0, -h, r, ry, 0, 0, Math.PI, true);
  g.closePath();
  g.fillStyle = k.e;
  g.fill();
  if (h > 2) {
    g.strokeStyle = k.b;
    g.globalAlpha *= 0.55;
    g.lineWidth = Math.max(1, r * 0.045);
    g.beginPath();
    for (let i = 1; i < 12; i++) {
      const a = (Math.PI * i) / 12,
        x = Math.cos(a) * r,
        y = Math.sin(a) * ry;
      g.moveTo(x, y - h * 0.55);
      g.lineTo(x, y + h * 0.75);
    }
    g.stroke();
    g.globalAlpha /= 0.55;
  }
  g.save();
  g.translate(0, -h);
  g.scale(1, Math.max(0.02, ry / r));
  face(k, r, g);
  g.restore();
};
const pile = (q) => {
  let n = Math.round(q / 10);
  const out = [];
  for (let i = LOW; i >= 0; i--) {
    if (!i || n < 20) {
      out[i] = Math.min(n, 30);
      n = 0;
    } else {
      const keep = 10 + (n % 10);
      out[i] = keep;
      n = (n - keep) / 10;
    }
  }
  return out;
};
// Куча и вода занимают не больше нижней половины, чтобы не закрывать цифры
const bigR = () => Math.max(20, Math.min(64, Math.min(W, H) * 0.115)),
  moldY = () => Math.min(H * 0.62, Math.max(H * 0.46, head + bigR() * 1.15 + 6)),
  room = () => Math.max(50, H - moldY() - bigR() * 1.25);
const scale = () => {
  const base = Math.max(1.2, Math.min(2.6, (W / 390) * 1.7)),
    area = pile(shown || 0).reduce((a, n, i) => a + n * 2 * KIND[i].r ** 2 * THICK, 0);
  return area ? Math.min(base, Math.sqrt((W * room() * 0.5) / area)) : base;
};
const wakeAll = () => {
  for (const c of coins) Sleeping.set(c.b, false);
};
const fit = (z) => {
  const k = z / S;
  if (Math.abs(k - 1) < 0.03) return;
  S = z;
  for (const c of coins) {
    Body.scale(c.b, k, k);
    c.r *= k;
    c.t *= k;
  }
  wakeAll();
};
const size = () => {
  const w = cv.clientWidth,
    h = cv.clientHeight;
  if (!w || !h) return;
  const d = Math.min(2, devicePixelRatio || 1);
  if (w === W && h === H && d === dpr) return;
  const w0 = W,
    h0 = H;
  W = w;
  H = h;
  dpr = d;
  cv.width = W * dpr;
  cv.height = H * dpr;
  Composite.remove(world, walls);
  const o = { isStatic: true, friction: 0.6 };
  walls = [
    Bodies.rectangle(W / 2, H - 7 + 100, W + 800, 200, o),
    Bodies.rectangle(-100, H / 2 - 2000, 200, H + 5000, o),
    Bodies.rectangle(W + 100, H / 2 - 2000, 200, H + 5000, o),
  ];
  Composite.add(world, walls);
  if (w0) for (const c of coins) Body.setPosition(c.b, { x: (c.b.position.x / w0) * W, y: H - (h0 - c.b.position.y) });
  fit(scale());
  const n = Math.ceil(W / 5) + 2;
  wave = Array(n).fill(0);
  waveV = Array(n).fill(0);
  flood();
  if (!w0 || calm.matches) level = levelTo;
  wakeUp();
};
// Уровень воды: полный рабочий день по вашей ставке почти наполняет копилку
const flood = () => {
  const part1 = 1 - Math.exp(-1.5 * part);
  levelTo = !wet() ? 0 : 16 + room() * 0.92 * part1;
};
const spawn = (k, one) => {
  const r = KIND[k].r * S,
    t = r * THICK,
    q = calm.matches,
    b = Bodies.rectangle(
      one && !q ? W / 2 : r + Math.random() * (W - 2 * r),
      q ? H * 0.5 - coins.length * t * 1.5 : one ? moldY() : -r - Math.random() * 40,
      2 * r,
      t,
      {
        chamfer: { radius: t * 0.3 },
        friction: 0.22,
        frictionStatic: 0.4,
        frictionAir: 0.006,
        restitution: 0.22,
        density: 0.002,
        sleepThreshold: 50,
        angle: q ? 0 : (Math.random() - 0.5) * 1.2,
      },
    );
  Body.setVelocity(b, { x: q ? 0 : (Math.random() - 0.5) * 2, y: q ? 0 : one ? -1.5 : 5 });
  Body.setAngularVelocity(b, q ? 0 : (Math.random() - 0.5) * 0.12);
  const c = {
    k,
    r,
    t,
    b,
    age: 0,
    hit: false,
    z0: one && !q ? bigR() / r : 1,
    phi: Math.PI / 2,
    spin: (Math.random() < 0.5 ? -1 : 1) * (7 + Math.random() * 5),
    flat: q ? 1 : 0,
  };
  b.coin = c;
  coins.push(c);
  Composite.add(world, b);
};
const drip = (one) =>
  drops.push(
    one
      ? { x: W / 2, y: moldY(), vy: 0, r: bigR() * 0.72 }
      : { x: 20 + Math.random() * (W - 40), y: -30, vy: 120, r: 13 + Math.random() * 5 },
  );
// где кончаются цифры: монетка растёт под ними
const under = () => {
  const own = jarEl.closest('.stage');
  head = own
    ? Math.max(0, ...[...own.children].filter((e) => !e.matches('.sky,.swap')).map((e) => e.offsetTop + e.offsetHeight))
    : 0;
};
// нужно ли рисовать без остановки: дождь, растущая монетка или живая вода
const lively = () => storm || (live && (middle || wet()));
const setBank = (kop, frac, on, mode, norm, tone, home, mid, intro) => {
  if (KIND[3].a !== tone) {
    KIND[3].a = tone;
    if (W) wakeUp();
  }
  if (hazeOf !== home) {
    hazeOf = home;
    haze = [0.42, 0.28, 0.12].map((m) => blend(m));
  }
  if (on && !live && W) wakeUp();
  fill = frac;
  middle = mid;
  if (storm && !intro) rain = []; // знакомство закончилось: дождь не должен доигрывать на секундомере
  storm = intro;
  live = on;
  part = kop / Math.max(100, norm * 100);
  if (mode !== scene) {
    scene = mode;
    shown = null;
    drops = [];
    rain = [];
    bits = [];
    queue = [];
    wakeAll();
    if (W) {
      fit(scale());
      wakeUp();
    }
  }
  const q = Math.floor(kop / 10) * 10;
  if (W) flood();
  if (q !== shown) {
    const more = q > (shown ?? 0),
      one = shown !== null && q - shown === 10;
    shown = q;
    if (W) fit(scale());
    (solid() ? pile(q) : KIND.map(() => 0)).forEach((want, i) => {
      const have = coins.filter((c) => c.k === i),
        wait = queue.filter((x) => x.k === i).length;
      let d = want - have.length - wait;
      while (d < 0) {
        const j = queue.findIndex((x) => x.k === i);
        if (j >= 0) queue.splice(j, 1);
        else {
          const c = have.pop();
          coins.splice(coins.indexOf(c), 1);
          Composite.remove(world, c.b);
          if (held === c) held = null;
          gone.push({ k: c.k, r: c.r, t: c.t, x: c.b.position.x, y: c.b.position.y, a: c.b.angle, o: 1 });
          wakeAll();
        }
        d++;
      }
      while (d-- > 0) queue.push({ k: i, one: middle && one && i === LOW });
    });
    if (scene === 'water' && more && !calm.matches)
      for (let i = one ? 1 : 14; i > 0; i--) queue.push({ drop: true, one: middle && one });
    wakeUp();
  } else if (!raf && W) lively() && !calm.matches ? wakeUp() : draw();
};
const wakeUp = () => {
  still = 0;
  quietAt = performance.now() + 7000;
  if (!raf && W && !document.hidden) {
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
};
// Поверхность воды: цепочка пружин
const top = (x) => {
  const i = Math.max(0, Math.min(wave.length - 2, x / 5)),
    n = i | 0,
    f = i - n;
  return H - level - (wave[n] * (1 - f) + wave[n + 1] * f);
};
const hitWater = (x, p, w = 14) => {
  const m = x / 5,
    s = Math.max(1.5, w / 5);
  for (let i = Math.max(0, Math.floor(m - s * 2)); i < Math.min(wave.length, m + s * 2); i++)
    waveV[i] -= p * Math.exp(-(((i - m) / s) ** 2));
};
const splash = (x, p, w) => {
  hitWater(x, p, w);
  const y = top(x);
  for (let i = Math.min(12, (3 + p / 45) | 0); i > 0; i--)
    bits.push({
      x: x + (Math.random() - 0.5) * w,
      y,
      vx: (Math.random() - 0.5) * p * 1.1,
      vy: -p * (0.5 + Math.random() * 0.7),
      r: 1.5 + Math.random() * 3,
    });
};
const flow = (dt) => {
  clock += dt;
  level += (levelTo - level) * Math.min(1, dt * 1.6);
  for (let i = 0; i < wave.length; i++) {
    const l = wave[i - 1] ?? wave[i],
      r = wave[i + 1] ?? wave[i];
    waveV[i] += ((l + r - 2 * wave[i]) * 900 - wave[i] * 14) * dt;
    waveV[i] *= 1 - 1.5 * dt;
  }
  let e = Math.abs(levelTo - level) > 0.4 ? 1 : 0;
  for (let i = 0; i < wave.length; i++) {
    wave[i] = Math.max(-Math.min(34, level * 0.55), Math.min(34, wave[i] + waveV[i] * dt));
    if (Math.abs(waveV[i]) > 2.5) e = 1;
  }
  for (const d of drops) {
    d.vy += 1300 * dt;
    d.y += d.vy * dt;
    if (d.y + d.r * 0.4 > top(d.x)) {
      splash(d.x, Math.min(260, 70 + d.r * 5), d.r * 1.6);
      d.end = true;
      plop(Math.min(1, d.r / 30));
      host.coin();
    }
  }
  drops = drops.filter((d) => !d.end);
  for (const b of bits) {
    b.vy += 1100 * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.vy > 0 && b.y > top(b.x)) b.end = true;
  }
  bits = bits.filter((b) => !b.end && b.y < H + 20).slice(-160);
  return e || drops.length || bits.length;
};
// Дождь на заднем плане: приглушён к цвету фона, ближние монеты крупнее и быстрее
const mix = (a, b, m) =>
  '#' +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - m) + parseInt(b.slice(i, i + 2), 16) * m)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const blend = (m) => {
  const k = KIND[4];
  return {
    a: mix(k.a, hazeOf, m),
    b: mix(k.b, hazeOf, m),
    e: mix(k.e, hazeOf, m),
    ink: mix(k.ink, hazeOf, m),
    water: mix('#8FD6FF', hazeOf, m),
  };
};
const fresh = (d, y) => {
  d.z = (Math.random() * 3) | 0;
  d.r = [8, 11, 15][d.z] * Math.min(1.5, Math.max(1, W / 390)) * (wet() ? 0.42 : 1);
  d.x = Math.random() * W;
  d.y = y;
  d.vy = [190, 270, 370][d.z] * (0.85 + Math.random() * 0.3) * (wet() ? 1.5 : 1);
  d.phi = Math.random() * 6;
  d.spin = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 5);
  d.a = (Math.random() - 0.5) * 1.4;
  d.w = (Math.random() - 0.5) * 1.6;
  return d;
};
const shower = (dt) => {
  const want = storm ? Math.max(12, Math.min(46, Math.round((W * H) / 8500))) : 0;
  while (rain.length < want) rain.push(fresh({}, -30 - Math.random() * H));
  for (const d of rain) {
    d.y += d.vy * dt;
    d.phi += d.spin * dt;
    d.a += d.w * dt;
    const end = wet() ? top(d.x) : H + d.r * 2;
    if (d.y > end) {
      if (wet()) hitWater(d.x, 16 + d.r * 3, 8);
      if (storm) fresh(d, -30 - Math.random() * 140);
      else d.end = true;
    }
  }
  rain = rain.filter((d) => !d.end);
};
const step = (dt) => {
  if (held) {
    const p = held.b.position,
      v = (a) => Math.max(-28, Math.min(28, a * 0.32));
    Sleeping.set(held.b, false);
    Body.setVelocity(held.b, { x: v(move.x - p.x), y: v(move.y - p.y) });
    Body.setAngularVelocity(held.b, held.b.angularVelocity * 0.9);
  }
  for (const c of coins) {
    const b = c.b,
      v = b.velocity;
    c.age += dt;
    if (b.isSleeping) {
      c.flat = 1;
      continue;
    }
    if (c.hit) c.flat = Math.min(1, c.flat + dt * 3.2);
    c.phi += c.spin * dt * (1 - c.flat);
    const cap = 22;
    if (b.speed > cap && c !== held) Body.setVelocity(b, { x: (v.x * cap) / b.speed, y: (v.y * cap) / b.speed });
    // после касания монету клонит лечь плашмя
    if (c.hit && c !== held) {
      const a = Math.sin(2 * b.angle),
        edge = Math.abs(Math.sin(b.angle)) > 0.8;
      Body.setAngularVelocity(b, b.angularVelocity * 0.985 - (edge ? (a >= 0 ? 1 : -1) * 0.009 : a * 0.0075));
    }
  }
  Engine.update(eng, dt * 1000);
  for (const x of gone) x.o -= dt * 4;
  gone = gone.filter((x) => x.o > 0);
  for (const c of coins)
    if (c.b.position.y > H + 60 || c.b.position.x < -60 || c.b.position.x > W + 60) {
      Body.setPosition(c.b, { x: W / 2, y: -20 });
      Body.setVelocity(c.b, { x: 0, y: 0 });
    }
};
Events.on(eng, 'collisionStart', (ev) => {
  for (const p of ev.pairs) {
    const a = p.bodyA,
      b = p.bodyB,
      v = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y) * 60;
    for (const c of [a.coin, b.coin])
      if (c) {
        if (v > 200 && !c.hit) {
          clink(c.k, Math.min(1, v / 900));
          host.coin();
        }
        c.hit = true;
      }
  }
});
const tear = (x, y, r, st = 1, flat = '') => {
  // капля с бликом
  g.beginPath();
  g.moveTo(x, y - r * 1.75 * st);
  g.bezierCurveTo(x + r * 0.25, y - r * 1.05, x + r, y - r * 0.55, x + r, y + r * 0.1);
  g.arc(x, y + r * 0.1, r, 0, Math.PI);
  g.bezierCurveTo(x - r, y - r * 0.55, x - r * 0.25, y - r * 1.05, x, y - r * 1.75 * st);
  g.closePath();
  g.fillStyle = flat || '#6CC8FF';
  g.fill();
  if (flat) return;
  g.save();
  g.clip();
  g.fillStyle = '#B9E7FF';
  g.beginPath();
  g.ellipse(x - r * 0.36, y + r * 0.02, r * 0.2, r * 0.42, 0.35, 0, 7);
  g.fill();
  g.fillStyle = '#2E9BEA';
  g.beginPath();
  g.ellipse(x + r * 0.5, y + r * 0.72, r * 0.95, r * 0.42, -0.6, 0, 7);
  g.fill();
  g.restore();
};
const sea = (dy, col, amp) => {
  g.beginPath();
  g.moveTo(-5, H + 5);
  for (let i = 0; i < wave.length; i++) {
    const x = i * 5;
    g.lineTo(x, H - level - wave[i] + dy + (calm.matches ? 0 : Math.sin(x / 46 + clock * 1.3 + dy) * amp));
  }
  g.lineTo(W + 10, H + 5);
  g.closePath();
  g.fillStyle = col;
  g.fill();
};
const draw = () => {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  const amp = level > 8 ? 2.2 : 0.6;
  for (const d of rain) {
    const k = haze[d.z];
    if (wet()) {
      tear(d.x, d.y, d.r, 1.25, k.water);
      continue;
    }
    g.save();
    g.translate(d.x, d.y);
    g.rotate(d.a);
    disc(k, d.r, d.r * Math.max(0.1, Math.abs(Math.sin(d.phi))), d.r * THICK);
    g.restore();
  }
  if (wet()) {
    sea(-5, '#57B8FA', amp);
    sea(0, '#2C86E6', amp);
  }
  // Следующая монетка набирает свои 10 копеек в середине: растёт, крутится и падает
  if (middle && (live || fill > 0.02)) {
    const r = bigR() * (0.4 + 0.6 * Math.sqrt(fill)),
      turn = live && !calm.matches ? Math.abs(Math.cos(performance.now() / 620)) : 1;
    g.save();
    g.translate(W / 2, moldY());
    g.globalAlpha = live ? 1 : 0.6;
    if (wet()) tear(0, 0, r * 0.72);
    else {
      const k = KIND[LOW],
        ry = Math.max(0.04, turn) * r,
        h = (r * 0.26 * Math.sqrt(1 - turn * turn)) / 2;
      g.rotate(Math.PI / 2);
      g.beginPath();
      g.moveTo(-r, -h);
      g.lineTo(-r, h);
      g.ellipse(0, h, r, ry, 0, Math.PI, 0, true);
      g.lineTo(r, -h);
      g.ellipse(0, -h, r, ry, 0, 0, Math.PI, true);
      g.closePath();
      g.fillStyle = k.e;
      g.fill();
      g.translate(0, -h);
      g.scale(1, ry / r);
      g.rotate(-Math.PI / 2);
      face(k, r, g);
    }
    g.restore();
  }
  for (const c of gone) {
    g.save();
    g.globalAlpha = c.o;
    g.translate(c.x, c.y);
    g.rotate(c.a);
    g.scale(c.o, c.o);
    disc(KIND[c.k], c.r, c.r * TILT, c.t);
    g.restore();
  }
  for (const c of [...coins].sort((a, b) => b.b.position.y - a.b.position.y)) {
    const p = c.b.position,
      open = Math.max(0.1, Math.abs(Math.sin(c.phi))),
      ry = c.r * (open * (1 - c.flat) + TILT * c.flat);
    g.save();
    g.translate(p.x, p.y);
    g.rotate(c.b.angle + (Math.cos(c.b.angle) < 0 ? Math.PI : 0));
    const z = c.z0 + (1 - c.z0) * Math.min(1, c.age / 0.4);
    g.scale(z, z);
    disc(KIND[c.k], c.r, ry, c.t);
    g.restore();
  }
  if (wet()) {
    for (const d of drops) tear(d.x, d.y, d.r, 1 + Math.min(0.5, Math.max(0, d.vy) / 1800));
    for (const b of bits) {
      g.beginPath();
      g.arc(b.x, b.y, b.r, 0, 7);
      g.fillStyle = '#8FD6FF';
      g.fill();
    }
    g.beginPath();
    for (let i = 0; i < wave.length; i++) {
      const x = i * 5;
      g.lineTo(x, H - level - wave[i] + (calm.matches ? 0 : Math.sin(x / 46 + clock * 1.3) * amp));
    }
    g.strokeStyle = '#9ADBFF';
    g.lineWidth = 2.5;
    g.stroke();
  }
};
const frame = (t) => {
  raf = 0;
  if (!cv.isConnected || !cv.clientWidth) return;
  if (calm.matches && !held) {
    while (queue.length) spawn(queue.shift().k);
    level = levelTo;
    rain = [];
    for (let i = 0; i < 360; i++) step(DT);
    bits = [];
    draw();
    return;
  }
  if (queue.length && t >= nextAt) {
    const q = queue.shift();
    q.drop ? drip(q.one) : spawn(q.k, q.one);
    nextAt = t + 60;
  }
  const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
  acc = Math.min(0.05, acc + dt);
  last = t;
  let busy = 0;
  const moving = held || coins.some((c) => !c.b.isSleeping) || gone.length;
  shower(dt);
  while (acc >= DT) {
    if (moving) step(DT);
    if (wet()) busy = flow(DT);
    acc -= DT;
  }
  draw();
  const fly = coins.some((c) => !c.b.isSleeping);
  if (held || queue.length || drops.length) quietAt = t + 7000;
  still = (!fly && !busy && !gone.length && !queue.length && !held) || t > quietAt ? still + 1 : 0;
  if (still < 30 || lively() || rain.length) raf = requestAnimationFrame(frame);
  else for (const c of coins) Sleeping.set(c.b, true);
};
// Монетку можно взять и бросить, кучу тряхнуть, по воде провести пальцем
const at = (ev) => {
  const b = cv.getBoundingClientRect();
  return { x: ev.clientX - b.left, y: ev.clientY - b.top };
};
let stir = null;
cv.addEventListener('pointerdown', (ev) => {
  const p = at(ev);
  let best = 1e9;
  held = null;
  move = p;
  for (const c of coins) {
    const d = Math.hypot(c.b.position.x - p.x, (c.b.position.y - p.y) * 1.4);
    if (d < Math.max(c.r, 24) && d < best) {
      best = d;
      held = c;
    }
  }
  try {
    cv.setPointerCapture(ev.pointerId);
  } catch {}
  wakeAll();
  if (held) {
    held.hit = false;
    cv.style.cursor = 'grabbing';
  } else if (wet() && p.y > top(p.x) - 30) {
    stir = p;
    splash(p.x, 150, 22);
    plop(0.6);
    host.hit('light');
  } else
    for (const c of coins) {
      const f = Math.max(0, 1 - Math.abs(c.b.position.x - p.x) / (W * 0.5));
      Body.setVelocity(c.b, { x: c.b.velocity.x + (Math.random() - 0.5) * 5, y: -(6 + Math.random() * 7) * f });
      Body.setAngularVelocity(c.b, (Math.random() - 0.5) * 0.3);
      c.hit = false;
    }
  wakeUp();
});
cv.addEventListener('pointermove', (ev) => {
  const p = at(ev);
  if (held) {
    const r = held.r;
    move = { x: Math.max(r, Math.min(W - r, p.x)), y: Math.max(r, Math.min(H - r * 0.5, p.y)) };
    wakeUp();
  } else if (stir) {
    const d = Math.hypot(p.x - stir.x, p.y - stir.y);
    if (d > 5) {
      hitWater(p.x, Math.min(120, d * 7), 16);
      if (d > 16) splash(p.x, Math.min(140, d * 5), 14);
      stir = p;
      wakeUp();
    }
  }
});
for (const n of ['pointerup', 'pointercancel'])
  cv.addEventListener(n, () => {
    stir = null;
    if (held) {
      held.hit = false;
      held = null;
      cv.style.cursor = '';
      wakeUp();
    }
  });
let ac = null;
const audio = () => {
  if (!app.state.sound || navigator.userActivation?.hasBeenActive === false) return null;
  ac ||= new (window.AudioContext || window.webkitAudioContext)();
  if (ac.state === 'suspended') ac.resume();
  const t = ac.currentTime;
  if (t - loud < 0.03) return null;
  loud = t;
  return t;
};
const clink = (k, v = 0.6) => {
  try {
    const t = audio();
    if (t === null) return;
    for (const [m, vol] of [
      [1, 0.05],
      [2.76, 0.025],
      [5.4, 0.012],
    ]) {
      const o = ac.createOscillator(),
        q = ac.createGain();
      o.frequency.value = [900, 1150, 1500, 1850, 2300, 2900][k] * m * (1 + (Math.random() - 0.5) * 0.04);
      q.gain.setValueAtTime(vol * v, t);
      q.gain.exponentialRampToValueAtTime(0.0001, t + 0.28 / Math.sqrt(m));
      o.connect(q).connect(ac.destination);
      o.start(t);
      o.stop(t + 0.3);
    }
  } catch {}
};
const plop = (v = 0.6) => {
  try {
    const t = audio();
    if (t === null) return;
    const o = ac.createOscillator(),
      q = ac.createGain(),
      f = 380 + Math.random() * 160;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 2.6, t + 0.09);
    q.gain.setValueAtTime(0.0001, t);
    q.gain.exponentialRampToValueAtTime(0.09 * v, t + 0.012);
    q.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(q).connect(ac.destination);
    o.start(t);
    o.stop(t + 0.18);
  } catch {}
};
