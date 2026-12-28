/*!
 * mouse.js: 18 cursors redraw your page when a visitor opens it.
 * An animation, not AI. Your page is already finished: this hides it, draws it again, then removes itself.
 * By Steven Tawfik (steventawfik.com). MIT licence. Idea of the effect: "Swarm" by Joel Califa. Written from scratch.
 *
 * Use:      <script src="mouse.js" defer></script>     before </body>
 * Options:  data-cursors="18"  data-color="#2A44E0"  data-repeat="always" (default: once per visit)
 * APQR patch: the location.hash check was removed because the platform uses #/ routes.
 * Try it:   add ?mouse to the address to play it again, or ?mouse=full to draw the whole page with automatic scrolling.
 * A visitor can always stop it: scroll, click, tap, any key, or the skip button.
 */
(() => {
  'use strict';
  const me = document.currentScript, opt = (me && me.dataset) || {};
  const query = new URLSearchParams(location.search), forced = query.has('mouse'), FULL = query.get('mouse') === 'full';
  let seen = false; try { seen = !!sessionStorage.getItem('mouse-js'); } catch { /* private window */ }
  const able = typeof Highlight === 'function' && window.CSS && CSS.highlights && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!able || window.mouseJs || (!forced && seen && opt.repeat !== 'always')) return;
  window.mouseJs = { state: 'waiting' };

  const CURSORS = Math.min(40, Math.max(3, parseInt(opt.cursors, 10) || 18)), COLOR = opt.color || '#2A44E0';
  const STEP = 1 / 120, SIZE = 1.25, TOP = 2147483000;
  const COLORS = ['#8C9BFF', '#7BE0C3', '#FFB38A', '#FFE08A', '#F59BC1', '#9AD8FF', '#C7A6FF', '#B8F08C'];
  const MEDIA = 'img,video,canvas,iframe,input,textarea,select,picture,object,embed,audio,progress,meter';
  const ARABIC = (document.documentElement.lang || '').startsWith('ar') || document.documentElement.dir === 'rtl';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), out = (t) => 1 - (1 - t) ** 3, inOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
  const rand = (a, b) => a + Math.random() * (b - a);

  let vw, vh, dpr, maxY, mode, now = 0, builtAt = 0, endAt = 0, scroll = 0, speed = 0, light = false, pointer = null, over = false;
  let tasks = [], agents = [], fx = [], procs = [], layer, canvas, ctx, bar, style, hidden, guard;
  const saved = new Map(); // element -> its own inline values, put back at the end

  // ---------------------------------------------------------------- read the finished page
  const solid = (v) => v && v !== 'transparent' && !/rgba\([^)]*,\s*0\)$|\/\s*0\)$/.test(v);
  const paints = (s) => solid(s.backgroundColor) || s.backgroundImage !== 'none' || s.boxShadow !== 'none' || ['Top', 'Right', 'Bottom', 'Left'].some((d) => parseFloat(s[`border${d}Width`]) > 0 && s[`border${d}Style`] !== 'none' && solid(s[`border${d}Color`]));
  const words = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
  const isMedia = (el) => el.matches(MEDIA) || !!el.shadowRoot;
  const rectOf = (el, fixed) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top + (fixed ? 0 : scrollY), w: r.width, h: r.height }; };

  function letters(el, fixed) {
    const list = [], range = document.createRange();
    const walk = (node) => { for (const n of node.childNodes) {
      if (n.nodeType === 1) { const s = getComputedStyle(n); if (!isMedia(n) && n.tagName !== 'svg' && s.visibility === 'visible' && s.display !== 'none' && !(n !== el && paints(s))) walk(n); continue; }
      if (n.nodeType !== 3 || !n.data.trim()) continue;
      for (let i = 0; i < n.data.length && list.length < 1500; i++) {
        range.setStart(n, i); range.setEnd(n, i + 1); const r = range.getClientRects()[0]; if (!r || !r.height) continue;
        const last = list[list.length - 1], space = /\s/.test(n.data[i]) && last, rtl = space ? last.rtl : /[\u0590-\u08FF]/.test(n.data[i]);
        list.push({ n, i, x: rtl ? r.left : r.right, y: r.top + (fixed ? 0 : scrollY), h: r.height, rtl });
      }
    } };
    walk(el); return list;
  }

  function scan() {
    const limit = FULL ? Infinity : vh;
    const push = (t) => { t.state = 'wait'; tasks.push(t); return t; };
    const visit = (el, parent, fixed) => {
      if (tasks.length > 900 || el === layer || ['SCRIPT', 'STYLE', 'TEMPLATE', 'NOSCRIPT', 'LINK'].includes(el.tagName)) return;
      const s = getComputedStyle(el); if (s.display === 'none' || s.visibility !== 'visible' || +s.opacity === 0 || (s.display !== 'contents' && el.checkVisibility && !el.checkVisibility())) return; // hidden menus stay hidden
      fixed = fixed || s.position === 'fixed';
      const r = rectOf(el, fixed), big = r.w >= 2 && r.h >= 2;
      if (big && (r.y >= limit || r.y + r.h <= 0 || Math.min(r.x + r.w, vw) - Math.max(r.x, 0) < r.w * 0.35)) return;
      if ((s.overflow !== 'visible' || s.clip !== 'auto') && r.w * r.h < 9) return; // screen-reader text
      if (isMedia(el)) { if (big) push({ kind: 'media', el, r, parent, fixed, hides: true }); return; }
      if (el.tagName === 'svg') { if (big) push({ kind: 'pen', el, r, parent, fixed, hides: true }); return; }
      let p = parent; const backdrop = r.w > vw * 0.9 && r.h > vh * 0.85; // page wrappers stay as they are
      if (big && !backdrop && s.display !== 'contents' && paints(s)) p = push({ kind: 'box', el, r, parent, fixed, hides: true, round: parseFloat(s.borderTopLeftRadius) || 0 });
      if (words(el)) {
        const chars = letters(el, fixed);
        if (chars.length) { const xs = chars.map((c) => c.x), top = Math.min(...chars.map((c) => c.y)), x = Math.min(...xs) - 6;
          p = push({ kind: 'text', el, r: { x, y: top, w: Math.max(...xs) - x + 8, h: Math.max(...chars.map((c) => c.y + c.h)) - top }, parent: p, fixed, chars, hides: !(p && p.el === el) && !backdrop, ink: s.color }); }
        for (const c of el.children) inner(c, p, fixed);
      } else for (const c of el.children) visit(c, p, fixed);
    };
    // the letters are already covered, so only pictures and boxes are left inside a text element
    const inner = (el, parent, fixed) => { if (el.tagName === 'svg' || isMedia(el) || paints(getComputedStyle(el))) visit(el, parent, fixed); else for (const c of el.children) inner(c, parent, fixed); };
    for (const el of document.body.children) visit(el, null, false);
    // three or more equal cards next to each other: build one, copy the rest
    const groups = new Map();
    for (const t of tasks) if (t.kind === 'box' && t.r.h > 90 && t.r.w > 90 && t.r.w < vw * 0.6) { const l = groups.get(t.el.parentElement) || []; l.push(t); groups.set(t.el.parentElement, l); }
    for (const l of groups.values()) { const same = l.filter((t) => t.el.tagName === l[0].el.tagName && Math.abs(t.r.w - l[0].r.w) < 2 && Math.abs(t.r.h - l[0].r.h) < 2); if (same.length > 2) same.slice(1).forEach((t, i) => Object.assign(t, { kind: 'copy', from: same[0], turn: i })); }
    tasks.sort((a, b) => Math.round(a.r.y / 36) - Math.round(b.r.y / 36) || (ARABIC ? b.r.x + b.r.w - a.r.x - a.r.w : a.r.x - b.r.x));
  }

  // ---------------------------------------------------------------- hide and show, always reversible
  const css = (el, k, v) => { if (!saved.has(el)) saved.set(el, { style: el.getAttribute('style') }); el.style.setProperty(k, v, 'important'); };
  const cover = (t, from) => { if (t.range) hidden.delete(t.range); t.range = null; const c = t.chars[from]; if (!c) return; const last = t.chars[t.chars.length - 1], g = document.createRange(); g.setStart(c.n, c.i); g.setEnd(last.n, last.i + 1); t.range = g; hidden.add(g); };
  const reveal = (t) => { if (t.hides) css(t.el, 'visibility', 'visible'); };
  const done = (t) => { t.state = 'done'; if (t.chars) cover(t, Infinity); if (t.cut) { css(t.el, 'clip-path', t.clip); t.cut = false; } reveal(t); };
  const cut = (t, v) => { if (!t.cut) { t.clip = getComputedStyle(t.el).clipPath; t.cut = true; } css(t.el, 'clip-path', v); };

  // ---------------------------------------------------------------- one step at a time
  const X = (t) => t.r.x, Y = (t) => t.r.y - (t.fixed ? 0 : scroll);
  const run = (gen) => procs.push({ gen });
  function* wait(s) { const e = now + s; while (now < e) yield; }
  function* tween(s, fn) { const a = now; for (;;) { const t = clamp((now - a) / s, 0, 1); fn(t); if (t >= 1) return; yield; } }
  function* go(a, tx, ty, s) {
    const x0 = a.x, y0 = a.y, d = Math.hypot(tx() - x0, ty() - y0), bend = rand(-0.16, 0.16);
    yield* tween(s || clamp(0.16 + d / 2100, 0.2, 0.62), (t) => { const e = inOut(t), x = tx(), y = ty(), k = Math.sin(e * Math.PI) * bend * d, l = Math.hypot(x - x0, y - y0) || 1; a.x = x0 + (x - x0) * e - ((y - y0) / l) * k; a.y = y0 + (y - y0) * e + ((x - x0) / l) * k; });
  }
  const fade = (s, sec = 0.28) => run((function* () { const g = s.grey, a = s.a; yield* tween(sec, (k) => { s.grey = g * (1 - k); s.a = a * (1 - Math.max(0, k * 2 - 1)); }); s.dead = true; })());
  function* drag(a, t, hold, icon) {
    const right = ARABIC === Math.random() < 0.75, r = t.r, cx = () => X(t) + (right ? r.w : 0);
    yield* go(a, cx, () => Y(t)); a.icon = 'cross'; a.press = 1;
    const s = { t, w: 0, h: 0, right, a: 1, grey: 1, icon, round: Math.min(t.round || 0, r.h / 2), badge: true, handles: true }; fx.push(s);
    yield* tween(clamp(0.2 + (r.w + r.h) / 2600, 0.24, 0.72), (k) => { const e = out(k); s.w = r.w * e; s.h = r.h * out(clamp(k * 1.08, 0, 1)); a.x = cx() + (right ? -s.w : s.w); a.y = Y(t) + s.h; });
    a.press = 0; yield* wait(hold); return s;
  }
  const MOVES = {
    *box(a, t) { const s = yield* drag(a, t, 0.05); done(t); fade(s); },
    *media(a, t) {
      const big = t.r.w * t.r.h > 60000, s = yield* drag(a, t, big ? 0.35 : 0.04, big);
      if (!big) { done(t); fade(s, 0.2); return; }
      cut(t, 'inset(0 0 100% 0)'); reveal(t); fade(s, 0.6);
      run((function* () { yield* tween(0.55, (k) => cut(t, `inset(0 0 ${(1 - out(k)) * 100}% 0)`)); done(t); })());
    },
    *pen(a, t) {
      a.icon = 'pen'; const end = (k) => (ARABIC ? 1 - k : k); yield* go(a, () => X(t) + t.r.w * end(0), () => Y(t) + t.r.h * 0.6);
      cut(t, 'inset(0 0 0 100%)'); reveal(t); const s = { t, w: t.r.w, h: t.r.h, right: true, a: 0.9, grey: 0, thin: true }; fx.push(s);
      yield* tween(clamp(t.r.w / 420, 0.16, 0.5), (k) => { const p = (1 - k) * 100; cut(t, ARABIC ? `inset(-20% -5% -20% ${p}%)` : `inset(-20% ${p}% -20% -5%)`); a.x = X(t) + t.r.w * end(k); a.y = Y(t) + t.r.h * (0.6 + 0.25 * Math.sin(k * 6)); });
      done(t); fade(s, 0.15);
    },
    *text(a, t) {
      const c = t.chars, n = c.length, f = c[0], dy = () => (t.fixed ? 0 : scroll);
      yield* go(a, () => f.x + (f.rtl ? 10 : -10), () => f.y - dy() + f.h * 0.6); a.icon = 'text'; cover(t, 0); reveal(t);
      const s = { t, w: t.r.w, h: t.r.h, right: true, a: 1, grey: 0 }, caret = { caret: true, color: t.ink, x: 0, y: 0, h: 0 }; fx.push(s, caret); let shown = 0;
      yield* tween(clamp(n / 62, 0.22, 1.5), (k) => { const m = Math.min(n, Math.ceil(k * n)); if (m !== shown) cover(t, (shown = m)); const l = c[Math.max(0, m - 1)]; caret.x = l.x; caret.y = l.y - dy(); caret.h = l.h; a.x += (l.x + (l.rtl ? -12 : 12) - a.x) * 0.35; a.y += (l.y - dy() + l.h * 0.75 - a.y) * 0.35; });
      done(t); s.handles = true; s.badge = n > 12; run((function* () { yield* wait(0.16); caret.dead = true; fade(s, 0.2); })());
    },
    *copy(a, t) {
      const f = t.from; yield* wait(t.turn * 0.12); yield* go(a, () => X(f) + f.r.w / 2, () => Y(f) + f.r.h * 0.62); a.press = 1;
      const s = { copy: true, f, x: X(f), y: Y(f), a: 1 }; fx.push(s);
      yield* tween(clamp(0.35 + Math.hypot(t.r.x - f.r.x, t.r.y - f.r.y) / 1900, 0.45, 0.9), (k) => { const e = inOut(k); s.x = f.r.x + (t.r.x - f.r.x) * e; s.y = f.r.y + (t.r.y - f.r.y) * e - scroll; a.x = s.x + f.r.w / 2; a.y = s.y + f.r.h * 0.62; });
      a.press = 0; done(t); run((function* () { yield* tween(0.35, (k) => { s.a = 1 - k; s.x = X(t); s.y = Y(t); }); s.dead = true; })());
    },
  };
  const front = () => scroll + vh * 0.9;
  const ready = (t) => t.state === 'wait' && (!t.parent || t.parent.state === 'done') && !(t.kind === 'copy' && t.from.state !== 'done') && (!FULL || t.fixed || t.r.y < front() || scroll >= maxY - 1);
  function pick(a) { let best = null, cost = Infinity, rank = 0; for (const t of tasks) { if (!ready(t)) continue; const c = Math.hypot(X(t) + t.r.w * 0.8 - a.x, Y(t) - a.y) / 1000 + rank * 0.1; if (c < cost) { cost = c; best = t; } if (++rank > 14) break; } return best; }
  function* work(a) {
    yield* wait(a.i * 0.018);
    while (mode === 'build') {
      const t = pick(a); a.icon = 'arrow';
      if (t) { t.state = 'busy'; yield* MOVES[t.kind](a, t); a.icon = 'arrow'; continue; }
      const x = rand(vw * 0.08, vw * 0.92), y = rand(vh * 0.3, vh - 90); yield* go(a, () => x, () => y, rand(0.6, 1.2)); yield* wait(rand(0.05, 0.25));
    }
  }
  function orbit(a, cx, cy, radius, pull) {
    const dx = a.x - cx, dy = a.y - cy, d = Math.hypot(dx, dy) || 1, want = radius * (0.86 + 0.3 * a.wide + 0.08 * Math.sin(now * 2.1 + a.i)), far = clamp((d - want) / 160, -1, 1);
    let ux = -dy / d - (dx / d) * far * 1.6, uy = dx / d - (dy / d) * far * 1.6;
    for (const b of agents) { const ex = a.x - b.x, ey = a.y - b.y, e = Math.hypot(ex, ey); if (b !== a && e && e < 26) { ux += (ex / e) * (1 - e / 26) * 0.9; uy += (ey / e) * (1 - e / 26) * 0.9; } }
    const u = Math.hypot(ux, uy) || 1, v = (330 + 60 * Math.sin(now * 0.9 + a.i * 0.7)) * (1 + clamp((d - want) / 260, 0, 1.4)), k = clamp(STEP * pull, 0, 1);
    a.vx += ((ux / u) * v - a.vx) * k; a.vy += ((uy / u) * v - a.vy) * k; a.x += a.vx * STEP; a.y += a.vy * STEP; a.turn = Math.atan2(a.vy, a.vx);
  }
  function step() {
    now += STEP;
    if (mode === 'idle') { for (const a of agents) orbit(a, vw / 2, vh / 2, Math.min(104, vw / 4), 9); if (now > 1.1) { mode = 'build'; builtAt = now; for (const a of agents) { a.vx = a.vy = 0; run(work(a)); } } }
    if (mode === 'build') {
      const open = tasks.filter((t) => t.state !== 'done');
      if (FULL) { const top = open.filter((t) => !t.fixed && t.r.y < scroll + vh * 0.6).length, target = !speed && (now - builtAt < 2.6 || top > 2) ? 0 : top > 9 ? 30 : top > 4 ? 72 : 120; speed += (target - speed) * STEP * 1.8; if (speed < 0.5 && !target) speed = 0; scroll = Math.min(maxY, scroll + speed * STEP); }
      if (!open.length && (!FULL || scroll >= maxY - 0.5)) { mode = 'end'; endAt = now; giveBack(); bar.remove(); for (const a of agents) { a.vx = Math.cos(a.i) * 160; a.vy = Math.sin(a.i) * 160; } }
    }
    if (mode === 'end') { const c = pointer || { x: vw / 2, y: vh / 2 }; for (const a of agents) orbit(a, c.x, c.y, Math.min(92, vw / 5), 3); if (now - endAt > (FULL ? 9 : 6)) return stop(); }
    for (const p of procs) p.dead = p.gen.next().done; procs = procs.filter((p) => !p.dead); fx = fx.filter((f) => !f.dead);
    for (const a of agents) { a.trail.push(a.x, a.y); if (a.trail.length > 12) a.trail.splice(0, 2); }
  }

  // ---------------------------------------------------------------- drawing
  const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, w), Math.max(0, h), Math.max(0, Math.min(r || 0, w / 2, h / 2))); };
  function drawFx(s) {
    if (s.caret) { ctx.globalAlpha = 1; ctx.fillStyle = s.color; ctx.fillRect(s.x - 1, s.y + s.h * 0.1, 2, s.h * 0.8); return; }
    if (s.copy) { const { w, h } = s.f.r; ctx.globalAlpha = s.a * 0.35; ctx.fillStyle = light ? '#D5D8E4' : '#565967'; rr(s.x, s.y, w, h, s.f.round); ctx.fill(); ctx.globalAlpha = s.a; ctx.strokeStyle = '#FF7A59'; ctx.lineWidth = 2; ctx.stroke(); rr(X(s.f), Y(s.f), w, h, s.f.round); ctx.stroke(); return; }
    const x = X(s.t) + (s.right ? s.t.r.w - s.w : 0), y = Y(s.t);
    if (s.grey > 0) { ctx.globalAlpha = s.a * s.grey; ctx.fillStyle = light ? '#D5D8E4' : '#565967'; rr(x, y, s.w, s.h, s.round); ctx.fill();
      if (s.icon && s.w > 90 && s.h > 90) { const cx = x + s.w / 2, cy = y + s.h / 2; ctx.strokeStyle = '#8F93A6'; ctx.lineWidth = 2; rr(cx - 16, cy - 13, 32, 26, 5); ctx.stroke(); ctx.beginPath(); for (const [i, j] of [[-12, 8], [-3, -1], [3, 4], [8, 0], [12, 5]]) ctx.lineTo(cx + i, cy + j); ctx.stroke(); } }
    ctx.globalAlpha = s.a; ctx.strokeStyle = COLOR; ctx.lineWidth = s.thin ? 1 : 1.5; ctx.strokeRect(x, y, s.w, s.h);
    if (s.handles) { ctx.fillStyle = '#fff'; for (const [i, j] of [[x, y], [x + s.w, y], [x, y + s.h], [x + s.w, y + s.h]]) { ctx.fillRect(i - 3, j - 3, 6, 6); ctx.strokeRect(i - 3, j - 3, 6, 6); } }
    if (s.badge && s.w > 14) { const text = `${Math.round(s.w)} × ${Math.round(s.h)}`, m = clamp(x + s.w / 2, 46, vw - 46), b = Math.min(y + s.h + 8, vh - 24); ctx.font = '600 11px ui-monospace, Menlo, Consolas, monospace'; ctx.direction = 'ltr'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(text).width + 12; ctx.fillStyle = COLOR; rr(m - w / 2, b, w, 18, 4); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(text, m, b + 9.5); }
  }
  function icon(a, x, y, alpha) {
    ctx.save(); ctx.globalAlpha = alpha * (mode === 'end' ? clamp((FULL ? 9 : 6) - (now - endAt), 0, 1) : 1); ctx.translate(x, y); const k = SIZE * (a.press ? 0.84 : 1); ctx.scale(k, k); ctx.lineJoin = ctx.lineCap = 'round'; ctx.fillStyle = a.color; const edge = light ? '#1B1D2A' : '#fff'; ctx.strokeStyle = edge;
    const poly = (pts) => { ctx.beginPath(); for (const p of pts) ctx.lineTo(...p); ctx.closePath(); ctx.lineWidth = light ? 2.4 : 3; ctx.stroke(); ctx.fill(); }, lines = (l) => { for (const [w, c] of [[5, edge], [2.2, a.color]]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); for (const [i, j, m, n] of l) { ctx.moveTo(i, j); ctx.lineTo(m, n); } ctx.stroke(); } };
    if (a.icon === 'cross') lines([[-9, 0, 9, 0], [0, -9, 0, 9]]); else if (a.icon === 'text') lines([[-4, -9, 4, -9], [0, -9, 0, 9], [-4, 9, 4, 9]]); else if (a.icon === 'pen') poly([[0, 0], [3, -11], [9, -16], [15, -10], [10, -4]]);
    else { if (mode !== 'build') ctx.rotate(a.turn + Math.PI * 0.75); poly([[0, 0], [4.6, 16.4], [8.2, 9.4], [15.6, 6.4]]); }
    ctx.restore();
  }
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, vw, vh); for (const f of fx) drawFx(f);
    for (const a of agents) { const n = a.trail; if (mode === 'build' && n.length >= 12 && Math.hypot(a.x - n[0], a.y - n[1]) > 26) { icon(a, n[2], n[3], 0.14); icon(a, n[6], n[7], 0.28); } icon(a, a.x, a.y, 1); }
    if (mode === 'build') { bar.firstChild.textContent = ARABIC ? `${CURSORS} ماوس بيرسموا الصفحة` : `${CURSORS} cursors are drawing this page`; if (FULL) scrollTo(0, scroll); }
  }

  // ---------------------------------------------------------------- give the page back exactly as it was
  function giveBack() {
    if (hidden) hidden.clear(); CSS.highlights.delete('mouse-js');
    for (const [el, s] of saved) { if (s.style === null) { el.setAttribute('style', ''); el.removeAttribute('style'); } else el.setAttribute('style', s.style); } saved.clear();
    if (style) style.remove();
  }
  const EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  const skip = () => { if (mode !== 'end') stop(); };
  const move = (e) => { if (e.pointerType !== 'touch') pointer = { x: e.clientX, y: e.clientY }; };
  function stop() {
    if (over) return; over = true; clearTimeout(guard); giveBack(); if (layer) layer.remove();
    for (const e of EVENTS) removeEventListener(e, skip, true); removeEventListener('pointermove', move); removeEventListener('resize', stop); window.mouseJs.state = 'finished';
  }

  function begin() {
    if (!forced && scrollY > 10) return; // the visitor already started reading
    try { sessionStorage.setItem('mouse-js', '1'); } catch { /* private window */ }
    try {
      if (forced) scrollTo({ top: 0, behavior: 'instant' });
      vw = document.documentElement.clientWidth; vh = innerHeight; dpr = Math.min(2, devicePixelRatio || 1); maxY = Math.max(0, document.documentElement.scrollHeight - vh);
      style = document.createElement('style'); style.textContent = `::highlight(mouse-js){color:transparent;-webkit-text-fill-color:transparent;text-shadow:none}html{scroll-behavior:auto!important}body *{transition:none!important}`; document.head.append(style);
      layer = document.createElement('div'); layer.setAttribute('aria-hidden', 'true'); layer.style.cssText = `position:fixed;inset:0;z-index:${TOP};pointer-events:none`;
      canvas = document.createElement('canvas'); canvas.width = vw * dpr; canvas.height = vh * dpr; canvas.style.cssText = `position:absolute;left:0;top:0;width:${vw}px;height:${vh}px`; ctx = canvas.getContext('2d');
      bar = document.createElement('div'); bar.dir = ARABIC ? 'rtl' : 'ltr'; bar.style.cssText = 'position:absolute;left:50%;bottom:20px;transform:translateX(-50%);display:flex;gap:14px;align-items:center;height:44px;padding:0 16px;border-radius:14px;background:#181818;color:#fff;font:500 14px/1 system-ui,sans-serif;white-space:nowrap;pointer-events:auto'; bar.append(document.createElement('span'));
      const b = document.createElement('button'); b.type = 'button'; b.textContent = ARABIC ? 'تخطّي' : 'Skip'; b.style.cssText = `all:unset;cursor:pointer;background:${COLOR};color:#fff;border-radius:8px;padding:8px 12px`; b.onclick = stop; bar.append(b); bar.firstChild.textContent = '…';
      const bg = [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.documentElement).backgroundColor].find(solid) || 'rgb(255,255,255)'; const m = (bg.match(/[\d.]+/g) || [255, 255, 255]).map(Number); light = /^rgb/.test(bg) ? m[0] * 0.3 + m[1] * 0.59 + m[2] * 0.11 > 128 : m[0] > 0.6;
      scan(); if (tasks.length < 3) return stop();
      hidden = new Highlight(); CSS.highlights.set('mouse-js', hidden); layer.append(canvas, bar); document.body.append(layer);
      for (const t of tasks) { if (t.chars) cover(t, 0); if (t.hides) css(t.el, 'visibility', 'hidden'); }
      agents = Array.from({ length: CURSORS }, (_, i) => { const g = Math.floor(i / 5) * 1.7 + (i % 5) * 0.16; return { i, x: vw / 2 + Math.cos(g) * 90, y: vh / 2 + Math.sin(g) * 90, vx: 0, vy: 0, wide: Math.random(), color: COLORS[i % COLORS.length], icon: 'arrow', press: 0, turn: 0, trail: [] }; });
      for (const e of EVENTS) addEventListener(e, skip, { capture: true, passive: true }); addEventListener('pointermove', move, { passive: true }); addEventListener('resize', stop);
      guard = setTimeout(stop, FULL ? 180000 : 25000); // whatever happens, the page comes back
      mode = 'idle'; window.mouseJs = { state: 'playing', stop, get mode() { return mode; }, get parts() { return tasks.length; }, get left() { return tasks.filter((t) => t.state !== 'done').length; }, get took() { return (mode === 'end' ? endAt : now) - builtAt; } };
      let last = 0, owed = 0; const loop = (t) => { if (over) return; try { owed += last ? Math.min((t - last) / 1000, 0.1) : 0; last = t; while (owed >= STEP && !over) { owed -= STEP; step(); } if (!over) draw(); } catch (e) { stop(); console.warn('mouse.js stopped:', e); return; } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    } catch (e) { stop(); console.warn('mouse.js stopped:', e); }
  }
  const soon = () => Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]).then(() => requestAnimationFrame(begin));
  if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true });
})();
