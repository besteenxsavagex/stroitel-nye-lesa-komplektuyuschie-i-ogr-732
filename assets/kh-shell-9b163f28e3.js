/* Korsano shell: one header behaviour for every site. The menu is a <dialog> written into the page by core/shell.ts, so it lies in the
   top layer: no header with a blur or a transform can clip it. Here it gets its button, its colours from the page itself, a smooth way
   to every section and the marking of the section in view. Without this script the page keeps its own header untouched. */
(() => {
  const d = document, root = d.documentElement, menu = d.getElementById('kh-menu');
  if (!menu || !menu.showModal || root.classList.contains('kh')) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)'), all = (s, e = d) => [...e.querySelectorAll(s)];
  const shown = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.display !== 'none' && s.visibility !== 'hidden'; };
  const rgb = c => { const m = String(c).match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 0]; }, alpha = c => { const v = rgb(c); return v.length > 3 ? v[3] : 1; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, [r, g, b] = rgb(c); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const head = d.querySelector('.st-nav') || all('header').find(e => !e.closest('main section,article,dialog') || e.querySelector('nav')) || all('nav').find(e => !e.closest('dialog,footer,main'));
  if (!head) return;
  root.classList.add('kh'); head.classList.add('kh-head');

  // What the header is made of.
  const OLD = /burger|hamburger|(menu|nav)[-_ ]?(toggle|btn|button|icon)|hdr-toggle|toggle[-_ ]?(menu|nav)|меню/i;
  const olds = all('button,label,summary,[role=button]', head).filter(e => OLD.test([e.className, e.id, e.getAttribute('for'), e.getAttribute('aria-label')].join(' ')) && !e.closest('form'));
  const links = all('a[href]', head), isTel = a => /^tel:/i.test(a.getAttribute('href'));
  const logo = links.find(a => /logo|brand/i.test(a.className)) || links.find(a => /^(#(top|hero)?|\/|\.\/|index\.html)$/i.test(a.getAttribute('href')) || a.querySelector('svg,img')) || links[0];
  if (logo) logo.classList.add('kh-logo');
  const isCta = a => a !== logo && !isTel(a) && (/\b(btn|cta|button)|(btn|cta)\b/i.test(a.className) || alpha(getComputedStyle(a).backgroundColor) > 0.6);
  const ctas = links.filter(isCta), tels = links.filter(isTel), plain = links.filter(a => a !== logo && !isTel(a) && !isCta(a) && a.textContent.trim());
  const common = l => { if (l.length < 2) return l[0] || null; let e = l[0].parentElement; while (e && !l.every(x => e.contains(x))) e = e.parentElement; return e; };
  let box = common(plain);
  if (box && (box === head || (logo && box.contains(logo)))) box = null;
  const listed = box ? [box] : plain;

  // The button takes the place of the old one, or stands last in the header's row.
  const btn = d.createElement('button');
  btn.type = 'button'; btn.className = 'kh-b'; btn.innerHTML = '<i></i><i></i>';
  btn.setAttribute('aria-label', menu.dataset.open); btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-controls', 'kh-menu'); btn.setAttribute('aria-expanded', 'false');
  let row = logo ? logo.parentElement : head;
  while (row !== head && !/flex|grid/.test(getComputedStyle(row).display)) row = row.parentElement;
  row.append(btn);
  // The hidden tick some old menus open by goes away together with its label.
  olds.map(e => e.getAttribute('for') && d.getElementById(e.getAttribute('for'))).filter(e => e && e.type === 'checkbox').forEach(e => olds.push(e));
  // On a phone the client's catalogue button has nothing left to open: the whole catalogue is the first row of the menu.
  const group = menu.querySelector('details'), twice = group ? all('button[aria-controls],a[aria-controls]').filter(e => { const n = d.getElementById(e.getAttribute('aria-controls')); return n && n.localName === 'nav' && !head.contains(n) && !menu.contains(n); }) : [];
  const show = (e, on) => { if (!e) return; on ? e.style.removeProperty('display') : e.style.setProperty('display', 'none', 'important'); };
  const more = all('nav a', menu).filter(a => !a.closest('details')).length + (menu.querySelector('details') ? 1 : 0);

  // The menu is at hand anywhere on the page: a header that would scroll away stays at the top, when it is a plain low row over the page.
  const holder = head.parentElement;
  if (/static|relative/.test(getComputedStyle(head).position) && holder === d.body && head.offsetHeight > 0 && head.offsetHeight <= 110 && ![...holder.children].some(e => e !== head && /sticky|fixed/.test(getComputedStyle(e).position) && e.offsetWidth > innerWidth * 0.9 && e.offsetHeight > 20 && e.offsetHeight < 200 && e.getBoundingClientRect().top < 260)) head.classList.add('kh-stick');

  // The whole menu in the row when it fits, the button when it does not. Nothing in the header ever leaves the screen.
  const over = () => { const w = root.clientWidth; return all('a,button', head).some(e => shown(e) && !e.closest('dialog') && e.getBoundingClientRect().right > w - 2) || (row.scrollWidth > row.clientWidth + 2); };
  const wraps = () => { const y = plain.filter(shown).map(a => Math.round(a.getBoundingClientRect().top)); return y.length > 1 && Math.max(...y) - Math.min(...y) > 12; };
  let width = 0;
  function fit() {
    if (root.clientWidth === width) return; width = root.clientWidth;
    olds.forEach(e => show(e, false)); twice.forEach(e => show(e, width > 900)); [...listed, ...ctas, ...tels].forEach(e => show(e, true));
    root.classList.remove('kh-compact');
    // On a wide screen the button is there only when the row leaves something out.
    btn.style.setProperty('display', 'none', 'important');
    let compact = width <= 900 || over() || wraps();
    const whole = plain.filter(shown).length + ctas.length >= more;
    if (compact || !whole) btn.style.removeProperty('display');
    if (!compact && !whole && (over() || wraps())) compact = true;
    if (compact) {
      root.classList.add('kh-compact'); listed.forEach(e => show(e, false));
      if (over()) ctas.forEach(e => show(e, false));
      if (over()) tels.forEach(e => show(e, false));
    }
  }

  // Colours and letters of the site itself.
  function paint() {
    const layers = [head, ...all('*', head).slice(0, 3), d.body, root].map(e => getComputedStyle(e).backgroundColor), found = layers.find(c => alpha(c) > 0.9), bg = found ? `rgb(${rgb(found).slice(0, 3).join(', ')})` : 'rgb(255, 255, 255)'; // solid: nothing shows through the menu
    const own = getComputedStyle(logo || head).color, body = getComputedStyle(d.body).color, ink = [own, body, 'rgb(17, 17, 17)', 'rgb(255, 255, 255)'].filter(c => alpha(c) > 0.9).find(c => ratio(c, bg) >= 7) || (lum(bg) > 0.35 ? '#111' : '#fff');
    const cta = [...ctas, ...all('main a, main button, section a, section button')].find(e => alpha(getComputedStyle(e).backgroundColor) > 0.9 && ratio(getComputedStyle(e).backgroundColor, bg) > 1.6), cs = cta && getComputedStyle(cta);
    const set = (k, v) => menu.style.setProperty(k, v), h1 = d.querySelector('h1,h2');
    set('--kh-bg', bg); menu.classList.toggle('kh-night', lum(bg) <= 0.35);
    const word = logo && ([...logo.querySelectorAll('*')].find(e => !e.closest('svg,small') && e.textContent.trim()) || logo), ws = word && getComputedStyle(word);
    if (ws) { set('--kh-logo', ws.fontFamily); set('--kh-logo-weight', ws.fontWeight); set('--kh-logo-track', ws.letterSpacing); }
    set('--kh-ink', ink); set('--kh-cta', cs ? cs.backgroundColor : ink);
    set('--kh-on', cs && ratio(cs.color, cs.backgroundColor) >= 4.5 ? cs.color : lum(cs ? cs.backgroundColor : ink) > 0.18 ? '#111' : '#fff');
    set('--kh-font', getComputedStyle(plain[0] || d.body).fontFamily); if (h1) { set('--kh-display', getComputedStyle(h1).fontFamily); set('--kh-weight', String(Math.min(700, Number(getComputedStyle(h1).fontWeight) || 600))); }
    const under = (() => { for (let e = btn.parentElement; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (alpha(c) > 0.5) return c; } return null; })();
    if (head.classList.contains('kh-stick') && alpha(getComputedStyle(head).backgroundColor) < 0.9) head.style.backgroundColor = bg;
    btn.style.color = under && ratio(own, under) < 3 ? (lum(under) > 0.35 ? '#111' : '#fff') : own;
  }

  // The way to a section: it starts at once, slows down softly, follows the target if the page grows on the way, and any touch stops it.
  const lenis = () => (window.STUDIO && window.STUDIO.lenis) || null;
  const jump = y => { const l = lenis(); if (l) l.scrollTo(y, { immediate: true, force: true }); else window.scrollTo({ top: y, behavior: 'instant' }); };
  const headBottom = () => { const p = getComputedStyle(head).position, h = head.offsetHeight; if (p === 'fixed') return h; if (p === 'sticky') return h; const up = head.parentElement && /fixed|sticky/.test(getComputedStyle(head.parentElement).position); return up ? head.parentElement.offsetHeight : 0; };
  const place = el => {
    const spacer = el.parentElement && el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el, h = headBottom(), top = spacer.getBoundingClientRect().top;
    // The section stands at the top of the screen; its heading, wherever it lies, clear of the header.
    const title = el.querySelector('h1,h2,h3'), first = title && title.offsetHeight ? Math.min(top, title.getBoundingClientRect().top - h - 16) : top - h - 12;
    return Math.max(0, Math.min(root.scrollHeight - innerHeight, Math.round(scrollY + first)));
  };
  let run = 0;
  const stop = () => { run++; };
  ['wheel', 'touchstart', 'keydown'].forEach(t => addEventListener(t, stop, { passive: true }));
  function go(el, instant) {
    const id = ++run, from = scrollY, far = Math.abs(place(el) - from), time = Math.min(1300, 450 + far * 0.16), t0 = performance.now(), ease = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
    const done = () => { if (!el.hasAttribute('tabindex')) { el.setAttribute('tabindex', '-1'); el.style.outline = 'none'; } el.focus({ preventScroll: true }); mark(); };
    if (instant || reduce.matches || far < 4) { jump(place(el)); return done(); }
    const step = now => { if (id !== run) return; const k = Math.min(1, Math.max(0, now - t0) / time); jump(from + (place(el) - from) * ease(k)); if (k < 1) requestAnimationFrame(step); else done(); };
    requestAnimationFrame(step);
  }
  const target = a => { let u; try { u = new URL(a.getAttribute('href'), location.href); } catch { return null; } const same = u.origin === location.origin && u.pathname.replace(/index\.html$/, '') === location.pathname.replace(/index\.html$/, ''); if (!same || !u.hash) return null; const id = decodeURIComponent(u.hash.slice(1)); return id === 'top' && !d.getElementById('top') ? d.body : d.getElementById(id); };
  const remember = a => { try { history.pushState(null, '', new URL(a.href).hash); } catch {} };
  d.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href*="#"]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
    const el = target(a); if (!el) return;
    e.preventDefault(); remember(a); go(el);
  });
  addEventListener('load', () => { if (location.hash.length > 1) { const el = d.getElementById(decodeURIComponent(location.hash.slice(1))); if (el) setTimeout(() => go(el, true), 60); } });

  // Open and close.
  let shut = 0;
  const open = () => { if (menu.open) return; clearTimeout(shut); paint(); mark(); menu.showModal(); btn.setAttribute('aria-expanded', 'true'); root.classList.add('kh-lock'); const l = lenis(); if (l) l.stop(); menu.offsetWidth; menu.classList.add('kh-on'); };
  const close = then => {
    if (!menu.open) return; menu.classList.remove('kh-on'); btn.setAttribute('aria-expanded', 'false');
    const end = () => { menu.close(); root.classList.remove('kh-lock'); const l = lenis(); if (l) l.start(); if (then) then(); else btn.focus({ preventScroll: true }); };
    clearTimeout(shut); if (reduce.matches) end(); else shut = setTimeout(end, 260);
  };
  btn.addEventListener('click', open);
  menu.addEventListener('cancel', e => { e.preventDefault(); close(); });
  menu.addEventListener('click', e => {
    if (e.target === menu || e.target.closest('.kh-x')) return close();
    const a = e.target.closest('a[href]'); if (!a || e.metaKey || e.ctrlKey) return;
    const el = target(a); if (!el) return;
    e.preventDefault(); e.stopPropagation(); close(() => { remember(a); go(el); });
  }, true);

  // Where the visitor is now: the same mark in the header row and in the menu.
  const ways = [...plain, ...all('nav a', menu)].map(a => [a, target(a)]).filter(x => x[1] && x[1] !== d.body);
  function mark() {
    const line = innerHeight * 0.4; let now = null, best = -1e9;
    for (const [, el] of ways) { const t = el.getBoundingClientRect().top; if (t <= line && t > best) { best = t; now = el; } }
    for (const [a, el] of ways) if (el === now) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  }
  let tick = 0;
  addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(() => { tick = 0; mark(); }); }, { passive: true });

  // The next page is asked for when the finger touches its link, so the crossing between pages has nothing to wait for.
  const asked = new Set();
  const ahead = e => { const a = e.target.closest && e.target.closest('a[href]'); if (!a || !/^http/.test(location.protocol) || a.origin !== location.origin || a.pathname === location.pathname || asked.has(a.pathname)) return; asked.add(a.pathname); const l = d.createElement('link'); l.rel = 'prefetch'; l.href = a.pathname; d.head.append(l); };
  d.addEventListener('pointerover', ahead, { passive: true }); d.addEventListener('touchstart', ahead, { passive: true });

  fit(); paint(); mark(); addEventListener('resize', fit); if (d.fonts) d.fonts.ready.then(() => { width = 0; fit(); });
})();
