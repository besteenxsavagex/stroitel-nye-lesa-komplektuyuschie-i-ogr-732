(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const KEY = "sl_cart", CALC = "sl_calc";
  const fmt = n => n.toLocaleString("ru-RU").replace(/\u00a0/g, "\u202f") + "\u00a0₽";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => String(s).toLowerCase().replace(/ё/g, "е").replace(/[×x]/g, "х");

  let DATA = null;
  const data = () => DATA ? Promise.resolve(DATA) : fetch("/data.json").then(r => r.json()).then(d => {
    d.byId = Object.fromEntries(d.products.map(p => [p.id, p])); return (DATA = d);
  });

  // ---------- корзина ----------
  const getCart = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const setCart = c => { localStorage.setItem(KEY, JSON.stringify(c)); badge(); };
  const badge = () => { const n = Object.keys(getCart()).length; $$("[data-cnt]").forEach(b => b.textContent = n); };
  const addToCart = (id, q) => { const c = getCart(); c[id] = (c[id] || 0) + q; setCart(c); };
  badge();
  window.addEventListener("storage", e => e.key === KEY && badge());

  const priceText = p => p.price ? `${p.from ? "от " : ""}${fmt(p.price)} <small>/ ${esc(p.unit)}</small>` : "Цена по запросу";

  let toastT;
  const toast = msg => {
    const t = $("[data-toast]"); if (!t) return;
    $("[data-tmsg]", t).textContent = msg; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 3200);
  };

  // ---------- клики ----------
  document.addEventListener("click", e => {
    const t = e.target.closest("button,a"); if (!t) {
      closeMega(e); return;
    }
    if (t.matches("[data-dec],[data-inc]")) {
      const i = $("input", t.closest(".qty")); const v = Math.max(1, (parseInt(i.value) || 1) + (t.matches("[data-inc]") ? 1 : -1));
      i.value = v; i.dispatchEvent(new Event("change", { bubbles: true })); return;
    }
    if (t.dataset.add) {
      const box = t.closest(".buy,.box,.pcard"); const q = Math.max(1, parseInt($("[data-qty]", box)?.value) || 1);
      addToCart(t.dataset.add, q);
      const old = t.textContent; t.textContent = "Добавлено ✓"; t.classList.add("added");
      setTimeout(() => { t.textContent = old; t.classList.remove("added"); }, 1400);
      data().then(d => { const p = d.byId[t.dataset.add]; toast(`${p?.name || "Товар"} — ${q} ${p?.unit || "шт"} в корзине`); }); return;
    }
    if (t.dataset.oneclick) { openModal(t.dataset.oneclick, t); return; }
    if (t.matches("[data-close]")) { closeModal(); return; }
    if (t.matches("[data-burger]")) {
      const n = $("#nav"), o = n.classList.toggle("open"); t.setAttribute("aria-expanded", o); return;
    }
    if (t.matches("[data-mega]")) {
      const m = $("#mega"), o = m.classList.toggle("open"); t.setAttribute("aria-expanded", o); return;
    }
    if (t.matches("[data-rm]")) { const c = getCart(); delete c[t.dataset.rm]; setCart(c); renderCart(); return; }
    if (t.matches("[data-calcadd]")) { calcToCart(); return; }
    if (t.matches("[data-callback]")) {
      const f = document.querySelector('[data-form="callback"]');
      if (f) { f.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(() => f.name.focus(), 400); } else location.href = "/#contacts";
      return;
    }
    closeMega(e);
  });
  function closeMega(e) {
    const m = $("#mega"); if (m?.classList.contains("open") && !e.target.closest("#mega,[data-mega]")) {
      m.classList.remove("open"); $("[data-mega]").setAttribute("aria-expanded", "false");
    }
  }
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { closeModal(); $("#mega")?.classList.remove("open"); $("[data-suggest]")?.classList.remove("open"); }
  });

  // ---------- 1 клик ----------
  let lastFocus;
  function openModal(id, from) {
    const m = $("[data-modal]"); lastFocus = from;
    const wrap = $("[data-formwrap]", m); wrap.classList.remove("sent");
    const f = $("form", m); f.product.value = id; $("[data-err]", f).style.display = "none";
    const q = from.closest(".buy,.box")?.querySelector("[data-qty]"); f.qty.value = q ? q.value : 1;
    data().then(d => { $("[data-mprod]", m).textContent = d.byId[id]?.name || ""; });
    m.classList.add("open"); setTimeout(() => f.name.focus(), 30);
  }
  function closeModal() { const m = $("[data-modal]"); if (m?.classList.contains("open")) { m.classList.remove("open"); lastFocus?.focus(); } }
  $("[data-modal]")?.addEventListener("click", e => { if (e.target.matches("[data-modal]")) closeModal(); });

  // ---------- формы ----------
  const phoneOk = v => v.replace(/\D/g, "").length >= 10;
  document.addEventListener("submit", async e => {
    const f = e.target; if (!f.dataset.form) return;
    e.preventDefault();
    const err = $("[data-err]", f); err.style.display = "none";
    $$(".field", f).forEach(x => x.classList.remove("bad"));
    const fd = Object.fromEntries(new FormData(f).entries());
    let bad = null;
    $$("[required]", f).forEach(i => {
      const v = i.type === "checkbox" ? i.checked : i.value.trim();
      const wrong = !v || (i.type === "tel" && !phoneOk(i.value));
      if (wrong) { i.closest(".field")?.classList.add("bad"); bad = bad || i; }
    });
    if (bad) {
      err.textContent = bad.type === "checkbox" ? "Нужно согласие на обработку данных." : bad.type === "tel" ? "Проверьте номер телефона." : "Заполните обязательные поля.";
      err.style.display = "block"; bad.focus(); return;
    }
    const payload = { type: f.dataset.form, page: location.pathname, ...fd };
    delete payload.agree;
    if (f.dataset.form === "cart") {
      const d = await data(), c = getCart();
      payload.items = Object.entries(c).map(([id, q]) => ({ id, name: d.byId[id]?.name || id, qty: q, unit: d.byId[id]?.unit, price: d.byId[id]?.price || 0 }));
      if (!payload.items.length) { err.textContent = "Корзина пуста."; err.style.display = "block"; return; }
      const calc = localStorage.getItem(CALC); if (calc) payload.calc = calc;
    }
    if (f.dataset.form === "oneclick") {
      const d = await data(); payload.product_name = d.byId[fd.product]?.name;
    }
    const btn = $("button[type=submit]", f); btn.disabled = true;
    try {
      const r = await fetch("/api/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || "Ошибка сервера");
      if (f.dataset.form === "cart") {
        localStorage.removeItem(KEY); localStorage.removeItem(CALC); badge();
        const ok = $("[data-okmsg]"); if (ok && j.id) ok.textContent = `Заявка № ${j.id} отправлена. Менеджер свяжется с вами в рабочее время.`;
      }
      f.closest("[data-formwrap]").classList.add("sent"); f.reset();
    } catch (x) {
      const ph = $(".contacts .ph")?.textContent || "";
      err.textContent = `Не удалось отправить (${x.message}). Позвоните нам: ${ph}`; err.style.display = "block";
    } finally { btn.disabled = false; }
  });

  // ---------- поиск ----------
  const match = (p, q) => { const n = norm(p.name + " " + p.desc); return norm(q).split(/\s+/).filter(Boolean).every(w => n.includes(w)); };
  const q = $("[data-q]"), sg = $("[data-suggest]");
  if (q) {
    let sel = -1;
    q.addEventListener("input", async () => {
      const v = q.value.trim(); sel = -1;
      if (v.length < 2) { sg.classList.remove("open"); return; }
      const d = await data(); const r = d.products.filter(p => match(p, v));
      sg.innerHTML = r.slice(0, 7).map(p => `<a href="/product/${p.id}/"><img src="${p.img}" alt=""><span class="n">${esc(p.name)}</span><span class="p">${p.price ? (p.from ? "от " : "") + fmt(p.price) : "по запросу"}</span></a>`).join("")
        + (r.length ? `<a class="all" href="/search/?q=${encodeURIComponent(v)}">Все результаты (${r.length}) →</a>` : `<a class="all" href="/#request">Ничего не нашли — пришлите список, подберём →</a>`);
      sg.classList.add("open");
    });
    q.addEventListener("keydown", e => {
      const a = $$("a", sg); if (!sg.classList.contains("open") || !a.length) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + a.length) % a.length;
        a.forEach((x, i) => x.classList.toggle("on", i === sel));
      } else if (e.key === "Enter" && sel >= 0) { e.preventDefault(); location.href = a[sel].href; }
    });
    document.addEventListener("click", e => { if (!e.target.closest(".search")) sg.classList.remove("open"); });
  }

  const card = (p, d) => `<article class="pcard"><a class="pimg" href="/product/${p.id}/" tabindex="-1"><img src="${p.img}" alt=""></a>
<div><h3><a href="/product/${p.id}/">${esc(p.name)}</a></h3><p class="d">${esc(p.desc)}</p><div class="sp"><span>Раздел: <b>${esc(d.cats[p.cat].name)}</b></span></div></div>
<div class="buy"><div class="price${p.price ? "" : " q"}">${priceText(p)}</div><div class="act"><div class="qty"><button type="button" data-dec aria-label="Меньше">−</button><input type="number" min="1" value="1" aria-label="Количество" data-qty><button type="button" data-inc aria-label="Больше">+</button></div>
<button class="btn btn-dark btn-sm" data-add="${p.id}">В корзину</button></div><button class="link" data-oneclick="${p.id}">Купить в 1 клик</button></div></article>`;

  const res = $("[data-results]");
  if (res) {
    const v = new URLSearchParams(location.search).get("q") || ""; if (q) q.value = v;
    data().then(d => {
      const r = v.trim() ? d.products.filter(p => match(p, v)) : [];
      $("[data-stitle]").textContent = v ? `Поиск: «${v}» — ${r.length}` : "Поиск";
      res.innerHTML = r.map(p => card(p, d)).join("");
      $("[data-snone]").hidden = !!r.length || !v;
    });
  }

  // ---------- страница корзины ----------
  function renderCart() {
    const box = $("[data-cart]"); if (!box) return;
    data().then(d => {
      const c = getCart(); const ids = Object.keys(c).filter(id => d.byId[id]);
      if (ids.length !== Object.keys(c).length) { const n = {}; ids.forEach(i => n[i] = c[i]); setCart(n); }
      const sent = $("[data-formwrap]", box).classList.contains("sent");
      box.hidden = !ids.length && !sent; $("[data-empty]").hidden = !!ids.length || sent;
      let total = 0, ask = 0;
      $("[data-rows]").innerHTML = ids.map(id => {
        const p = d.byId[id], s = p.price * c[id]; total += s; if (!p.price) ask++;
        return `<div class="crow"><div class="pimg"><img src="${p.img}" alt=""></div>
<div><a href="/product/${p.id}/">${esc(p.name)}</a><div class="u">${p.price ? (p.from ? "от " : "") + fmt(p.price) + " / " + esc(p.unit) : "цена по запросу"}</div></div>
<div class="qty"><button type="button" data-dec aria-label="Меньше">−</button><input type="number" min="1" value="${c[id]}" aria-label="Количество" data-cq="${id}"><button type="button" data-inc aria-label="Больше">+</button></div>
<div class="sum">${p.price ? fmt(s) : "—"}</div><button class="rm" data-rm="${id}" aria-label="Удалить">×</button></div>`;
      }).join("");
      $("[data-totline]").innerHTML = ids.length ? `<span>Итого<small>${ask ? `+ ${ask} поз. по запросу · ` : ""}без учёта доставки</small></span><span class="num">${total ? "≈ " + fmt(total) : "по запросу"}</span>` : "";
      $("[data-totline]").hidden = !ids.length;
    });
  }
  document.addEventListener("change", e => {
    const i = e.target.closest("[data-cq]"); if (!i) return;
    const c = getCart(); c[i.dataset.cq] = Math.max(1, parseInt(i.value) || 1); setCart(c); renderCart();
  });
  renderCart();

  // ---------- калькулятор ----------
  const cf = $("[data-calc]");
  let calcRes = null;
  function calc() {
    const L = Math.max(3, +cf.L.value || 3), H = Math.max(2, +cf.H.value || 2);
    const D = Math.max(1, parseInt(cf.D.value) || 1), S = Math.max(1, parseInt(cf.S.value) || 1);
    const model = cf.m.value;
    const n = Math.ceil(L / 3), cols = n + 1, t = Math.ceil(H / 2);
    const lad = Math.min(S, n) * t, frames = cols * t;
    const rows = [
      ["Рама с лестницей", lad], ["Рама проходная", Math.max(0, frames - lad)],
      ["Связь горизонтальная 3 м", 2 * n * t], ["Связь диагональная 3 м", n * t],
      ["Ригель настила 3 м", 2 * n * Math.min(D, t)], ["Настил деревянный 1×1 м", 3 * n * Math.min(D, t)],
      ["Опора винтовая", 2 * cols], ["Кронштейн крепления к стене", Math.ceil(cols / 2) * Math.ceil(t / 2)],
    ];
    const area = Math.round(n * 3 * t * 2);
    $("[data-ctable]").innerHTML = rows.map(([k, v]) => `<tr><td>${k}</td><td class="n">${v}</td></tr>`).join("");
    $("[data-area]").textContent = `${area} м²`;
    data().then(d => {
      const p = d.byId[model]; $("[data-csum]").textContent = p?.price ? `от ${fmt(p.price * area)}` : "по запросу";
    });
    calcRes = { model, area, text: `Расчёт: ${model.replace("lrsp", "ЛРСП")}, фасад ${L}×${H} м (${n} секц. × ${t} яр.), настил ${D} яр., лестниц ${S}. ` + rows.map(([k, v]) => `${k}: ${v}`).join("; ") };
  }
  function calcToCart() {
    if (!calcRes) return;
    addToCart(calcRes.model, calcRes.area); localStorage.setItem(CALC, calcRes.text);
    data().then(d => toast(`${d.byId[calcRes.model].name} — ${calcRes.area} м² в корзине`));
  }
  if (cf) { cf.addEventListener("input", calc); cf.addEventListener("change", calc); cf.addEventListener("submit", e => e.preventDefault()); calc(); }
})();
