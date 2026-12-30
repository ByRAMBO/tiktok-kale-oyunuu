export function startConfetti(durationMs = 4200) {
  const canvas = document.getElementById('confetti-canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth; canvas.height = window.innerHeight; canvas.style.display = 'block';
  const colors = ['#22c55e', '#ef4444', '#facc15', '#38bdf8', '#f97316', '#e879f9'];
  const pieces = Array.from({ length: 160 }, () => ({
    x: Math.random() * canvas.width, y: -20 - Math.random() * canvas.height * 0.6,
    w: 7 + Math.random() * 8, h: 5 + Math.random() * 6,
    vx: (Math.random() - 0.5) * 4.5, vy: 2.5 + Math.random() * 4.5,
    rot: Math.random() * Math.PI * 2, vr: (Math.random() - 0.5) * 0.22,
    color: colors[Math.floor(Math.random() * colors.length)]
  }));
  const endAt = performance.now() + durationMs;
  let rafId = 0;
  function tick(now) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of pieces) {
      p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    }
    if (now < endAt) rafId = requestAnimationFrame(tick);
    else { cancelAnimationFrame(rafId); ctx.clearRect(0, 0, canvas.width, canvas.height); canvas.style.display = 'none'; }
  }
  rafId = requestAnimationFrame(tick);
}
