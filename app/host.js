// Оболочка: внутри Telegram пользуемся его кнопками, облаком и вибрацией, вне его рисуем предпросмотр.
const host = (() => {
  const tg = window.Telegram?.WebApp,
    real = !!tg?.initData,
    at = (v) => real && tg.isVersionAtLeast(v),
    el = (id) => document.getElementById(id);
  const native = at('7.10'),
    wrap = (f) => {
      try {
        return f();
      } catch (e) {
        console.warn(e);
      }
    };
  let state = null,
    keys = [],
    lastBar = '',
    lastCol = '',
    popup = null,
    coinAt = 0,
    homeOk = false,
    bot = '',
    sentT = null,
    tT = 0,
    tN = 0,
    tone = null,
    install = null,
    guard = false;

  // ── CloudStorage: значение до 4096 символов, поэтому документ режем на части.
  // Сначала пишем части новой версии, потом заголовок, потом убираем старые: обрыв не портит данные.
  const call = (m, ...a) =>
    new Promise((ok, no) => {
      const t = setTimeout(() => no(Error('timeout')), 12000);
      try {
        tg.CloudStorage[m](...a, (err, v) => {
          clearTimeout(t);
          err ? no(Error(String(err))) : ok(v);
        });
      } catch (e) {
        clearTimeout(t);
        no(e);
      }
    });
  const many = async (ks) => {
    const o = {};
    for (let i = 0; i < ks.length; i += 40) Object.assign(o, await call('getItems', ks.slice(i, i + 40)));
    return o;
  };
  const ascii = (j) => j.replace(/[\ud800-\udfff]/g, (c) => '\\u' + c.charCodeAt(0).toString(16));
  const cloud = at('6.9')
    ? {
        async load() {
          const all = await call('getKeys'),
            heads = await many(all.filter((k) => k.startsWith('h_'))),
            need = [],
            out = {};
          const H = Object.entries(heads)
            .filter(([, v]) => v)
            .map(([k, v]) => {
              const [ver, n] = v.split('.');
              const ks = Array.from({ length: +n }, (_, i) => `c_${k.slice(2)}_${ver}_${i}`);
              need.push(...ks);
              return [k.slice(2), ks];
            });
          const parts = await many(need);
          for (const [doc, ks] of H) {
            if (ks.some((k) => !parts[k])) throw Error('incomplete ' + doc);
            out[doc] = JSON.parse(ks.map((k) => parts[k]).join(''));
          }
          return out;
        },
        doc: (k) => ({
          async set(d) {
            const j = ascii(JSON.stringify(d)),
              ver = Math.random().toString(36).slice(2, 8),
              parts = j.match(/[^]{1,2000}/g),
              old = (await call('getKeys')).filter((x) => x.startsWith(`c_${k}_`));
            for (let i = 0; i < parts.length; i++) await call('setItem', `c_${k}_${ver}_${i}`, parts[i]);
            await call('setItem', 'h_' + k, ver + '.' + parts.length);
            if (old.length) call('removeItems', old).catch(() => {});
          },
        }),
      }
    : null;

  const press = (i) => {
    const b = keys[i];
    if (b && b.ok) {
      H.tick();
      b.on();
    }
  };
  const bars = (v) => {
    keys = v.keys;
    H.back = v.goBack;
    const home = v.is.timer,
      col = home
        ? [v.c.home, keys.length ? (state.sheet ? v.c.sheet : v.c.home) : v.c.hbar]
        : [v.c.bg, keys.length ? (state.sheet ? v.c.sheet : v.c.bg) : v.c.sur];
    const id = JSON.stringify([
      keys.map((k) => [k.text, k.ok]),
      !!v.goBack,
      !!(state.sheet || state.dlg),
      v.backBar,
      col,
      state.lang,
      v.c.scheme,
      state.shade,
    ]);
    if (id !== lastBar) {
      lastBar = id;
      if (real)
        wrap(() => {
          v.goBack ? tg.BackButton.show() : tg.BackButton.hide();
          if (at('6.9')) tg.setHeaderColor(col[0]);
          if (at('6.1')) tg.setBackgroundColor(col[0]);
          if (native) tg.setBottomBarColor(col[1]);
        });
      if (native)
        wrap(() => {
          const [m, x] = keys;
          tg.MainButton.setParams(
            m
              ? {
                  text: m.text,
                  is_visible: true,
                  is_active: m.ok,
                  color: m.ok ? '#FFC629' : v.c.tint,
                  text_color: m.ok ? '#0E1B3D' : v.c.mut,
                }
              : { is_visible: false },
          );
          tg.SecondaryButton.setParams(
            x
              ? {
                  text: x.text,
                  is_visible: true,
                  is_active: true,
                  color: home && !state.sheet ? v.c.hbtn : v.c.tint,
                  text_color: home && !state.sheet ? '#FFFFFF' : v.c.acc,
                  position: 'left',
                }
              : { is_visible: false },
          );
        });
      else {
        // предпросмотр и старые версии Telegram
        const bar = el('keys');
        bar.hidden = !keys.length;
        bar.style.background = col[1];
        ['kMain', 'kSec'].forEach((n, i) => {
          const b = el(n),
            k = keys[i];
          b.hidden = !k;
          if (!k) return;
          b.textContent = k.text;
          b.disabled = !k.ok;
          b.style.background = i ? (home && !state.sheet ? v.c.hbtn : v.c.tint) : k.ok ? '#FFC629' : v.c.tint;
          b.style.color = i ? (home && !state.sheet ? '#FFFFFF' : v.c.acc) : k.ok ? '#0E1B3D' : v.c.mut;
        });
      }
      if (!real) {
        const t = el('top');
        const dim = !!(state.sheet || state.dlg);
        t.hidden = !v.backBar;
        t.style.background = dim ? 'rgba(8,8,20,.6)' : '';
        t.style.color = home || dim ? '#FFFFFF' : v.c.ink;
        el('tBack').textContent = v.goBack ? v.t.backW : '';
      }
    }
    if (tone !== v.c) {
      tone = v.c;
      for (const k in tone) document.documentElement.style.setProperty('--' + k, tone[k]);
    }
    document.body.style.background = col[0];
    el('frame').style.background = col[0];
  };
  // Подтверждения показывает сам Telegram
  const ask = (v) => {
    if (!at('6.2') || !state.dlg) {
      popup = null;
      return;
    }
    if (popup === state.dlg) return;
    popup = state.dlg;
    const d = v.dl;
    wrap(() =>
      tg.showPopup(
        {
          title: d.title.slice(0, 64),
          message: (d.text || d.title).slice(0, 256),
          buttons: [
            { id: 'ok', type: d.danger ? 'destructive' : 'default', text: d.okLabel },
            { id: 'no', type: 'cancel' },
          ],
        },
        (b) => {
          popup = null;
          b === 'ok' ? d.ok() : H.back?.();
        },
      ),
    );
  };
  const post = (start) =>
    fetch('/api/timer', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'tma ' + tg.initData },
      body: JSON.stringify({ start, lang: state?.lang }),
    });

  const H = {
    real,
    cloud,
    user: real ? tg.initDataUnsafe?.user : null,
    back: null,
    onWake: null,
    get canHome() {
      return homeOk;
    },
    popups: at('6.2'),
    theme: () =>
      real
        ? tg.colorScheme
        : document.documentElement.dataset.theme ||
          (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light'),
    lang: () => {
      const l = ((real ? H.user?.language_code : navigator.language) || 'ru').slice(0, 2);
      return l === 'be' ? 'be' : ['ru', 'uk', 'kk'].includes(l) ? 'ru' : 'en';
    },
    paint(v, s) {
      state = s;
      bars(v);
      ask(v);
      // кнопка «Назад» браузера и телефона возвращает на шаг, а не закрывает приложение
      if (!real && H.back && !guard)
        wrap(() => {
          history.pushState({ chas: 1 }, '');
          guard = true;
        });
    },
    canBuzz: real || (!!navigator.vibrate && matchMedia('(pointer:coarse)').matches),
    hit(k) {
      if (!real && H.canBuzz && app.state.haptic) wrap(() => navigator.vibrate(k === 'medium' ? 18 : 8));
      if (at('6.1') && app.state.haptic) wrap(() => tg.HapticFeedback.impactOccurred(k));
    },
    good() {
      if (!real) return H.hit('medium');
      if (at('6.1') && app.state.haptic) wrap(() => tg.HapticFeedback.notificationOccurred('success'));
    },
    tick() {
      if (at('6.1') && app.state.haptic) wrap(() => tg.HapticFeedback.selectionChanged());
    },
    coin() {
      const n = Date.now();
      if (n - coinAt > 140) {
        coinAt = n;
        H.hit('soft');
      }
    },
    allow() {
      if (at('6.9')) wrap(() => tg.requestWriteAccess());
    },
    addHome() {
      if (real) return wrap(() => tg.addToHomeScreen());
      install?.prompt();
    },
    note(text) {
      const o = el('toast');
      o.textContent = text;
      o.hidden = false;
      clearTimeout(tN);
      tN = setTimeout(() => {
        o.hidden = true;
      }, 1500);
    },
    share(text, copied) {
      if (real)
        return wrap(() =>
          tg.openTelegramLink(
            'https://t.me/share/url?url=' +
              encodeURIComponent(bot ? 'https://t.me/' + bot : location.origin) +
              '&text=' +
              encodeURIComponent(text),
          ),
        );
      navigator.clipboard?.writeText(text).then(
        () => H.note(copied),
        () => {},
      );
    },
    // Серверу нужен только момент старта, чтобы бот напомнил о забытом секундомере
    timer(s) {
      if (!real) return;
      const start = s.remind && s.run === 'running' ? s.segS : null,
        id = start + s.lang;
      if (id === sentT) return;
      clearTimeout(tT);
      tT = setTimeout(
        () =>
          post(start)
            .then((r) => {
              if (r.ok) sentT = id;
            })
            .catch(() => {}),
        700,
      );
    },
    start(render) {
      if (real)
        wrap(() => {
          tg.ready();
          tg.expand();
          if (at('7.7')) tg.disableVerticalSwipes(); // иначе бросок монетки сворачивает окно
          tg.BackButton.onClick(() => H.back?.());
          tg.onEvent('themeChanged', () => {
            lastBar = '';
            render();
          });
          if (native) {
            tg.MainButton.onClick(() => press(0));
            tg.SecondaryButton.onClick(() => press(1));
          }
          if (at('8.0')) {
            tg.onEvent('activated', () => {
              render();
              H.onWake?.();
              H.timer(app.state);
            });
            const chk = () =>
              tg.checkHomeScreenStatus((x) => {
                homeOk = x === 'missed' || x === 'unknown';
                render();
              });
            chk();
            tg.onEvent('homeScreenAdded', chk);
          }
          fetch('/api/bot')
            .then((r) => r.json())
            .then((x) => {
              bot = /^\w+$/.test(x.username) ? x.username : '';
            })
            .catch(() => {});
        });
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && real && !at('8.0')) H.onWake?.();
      });
      el('kMain').onclick = () => press(0);
      el('kSec').onclick = () => press(1);
      el('tBack').onclick = () => H.back?.();
      if (!real)
        addEventListener('popstate', () => {
          if (!guard) return;
          guard = false;
          H.back ? H.back() : history.back();
        });
      if (!real) {
        // обычный сайт: предложить установку и попросить браузер не удалять данные
        addEventListener('beforeinstallprompt', (e) => {
          e.preventDefault();
          install = e;
          homeOk = true;
          render();
        });
        addEventListener('appinstalled', () => {
          homeOk = false;
          render();
        });
        navigator.storage?.persist?.().catch(() => {});
      }
    },
  };
  return H;
})();
