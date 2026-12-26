// خلفية تفاعلية خفيفة: نقاط تتحرك وتتبع المؤشر. تتوقف مع prefers-reduced-motion أو إخفاء الصفحة.
export function startBackground(canvas) {
  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  const ctx = canvas.getContext("2d");
  let w = 0, h = 0, dots = [], raf = 0, mx = -999, my = -999;
  const dark = () => document.documentElement.dataset.theme === "dark";
  function size() {
    const r = devicePixelRatio || 1;
    w = innerWidth; h = innerHeight;
    canvas.width = w * r; canvas.height = h * r; canvas.style.width = w + "px"; canvas.style.height = h + "px";
    ctx.setTransform(r, 0, 0, r, 0, 0);
    const n = Math.round(Math.min(55, Math.max(24, (w * h) / 28000)));
    dots = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * .3, vy: (Math.random() - .5) * .3 }));
  }
  function draw(move) {
    ctx.clearRect(0, 0, w, h);
    const c = dark() ? "148,163,184" : "13,59,102", t = dark() ? "45,212,191" : "13,148,136";
    for (const d of dots) {
      if (move) {
        d.x += d.vx; d.y += d.vy;
        if (d.x < 0 || d.x > w) d.vx *= -1; if (d.y < 0 || d.y > h) d.vy *= -1;
        const dx = d.x - mx, dy = d.y - my, dist = Math.hypot(dx, dy);
        if (dist < 120 && dist > 0) { d.x += (dx / dist) * .6; d.y += (dy / dist) * .6; }
      }
      ctx.fillStyle = `rgba(${c},.35)`; ctx.beginPath(); ctx.arc(d.x, d.y, 1.8, 0, 7); ctx.fill();
    }
    for (let i = 0; i < dots.length; i++) for (let j = i + 1; j < dots.length; j++) {
      const a = dots[i], b = dots[j], dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist < 130) { ctx.strokeStyle = `rgba(${c},${.12 * (1 - dist / 130)})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    if (mx > 0) { const g = ctx.createRadialGradient(mx, my, 0, mx, my, 140); g.addColorStop(0, `rgba(${t},.14)`); g.addColorStop(1, `rgba(${t},0)`); ctx.fillStyle = g; ctx.fillRect(mx - 140, my - 140, 280, 280); }
  }
  function loop() { draw(true); raf = requestAnimationFrame(loop); }
  function run() {
    cancelAnimationFrame(raf);
    if (mq.matches || document.hidden) { draw(false); return; }
    raf = requestAnimationFrame(loop);
  }
  addEventListener("resize", () => { size(); run(); });
  addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  addEventListener("pointerleave", () => { mx = my = -999; });
  document.addEventListener("visibilitychange", run);
  mq.addEventListener?.("change", run);
  size(); run();
}
