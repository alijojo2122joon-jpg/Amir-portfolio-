/* Scroll-responsive leather depth. Native scrolling and content are never intercepted. */
(() => {
  "use strict";
  const stage = document.querySelector(".leather-stage");
  if (!stage) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const layerCount = stage.querySelectorAll(".leather-shape").length;
  if (!layerCount) return;
  const maxShift = matchMedia("(max-width: 800px)").matches ? 9 : 13;
  let frame = 0,
    lastY = window.scrollY,
    lastTime = performance.now(),
    target = 0,
    current = 0,
    glow = 0;
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const blocked = () =>
    reduced.matches ||
    document.hidden ||
    document.documentElement.classList.contains("eg-intro-active") ||
    document.documentElement.classList.contains("download-priority");
  function paint() {
    stage.style.setProperty("--leather-shift", `${current.toFixed(2)}px`);
    stage.style.setProperty("--leather-glow", glow.toFixed(3));
    stage.style.setProperty(
      "--leather-sweep",
      `${(current * 3.2).toFixed(2)}px`,
    );
  }
  function reset() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    target = current = glow = 0;
    lastY = window.scrollY;
    lastTime = performance.now();
    paint();
  }
  function tick() {
    frame = 0;
    if (blocked()) {
      reset();
      return;
    }
    current += (target - current) * 0.22;
    target *= 0.7;
    const desiredGlow = Math.min(1, Math.abs(target) / maxShift);
    glow += (desiredGlow - glow) * 0.15;
    if (Math.abs(current) < 0.045 && Math.abs(target) < 0.045 && glow < 0.012) {
      reset();
      return;
    }
    paint();
    frame = requestAnimationFrame(tick);
  }
  function onScroll() {
    const now = performance.now(),
      y = window.scrollY,
      dt = Math.max(12, now - lastTime),
      dy = y - lastY;
    lastY = y;
    lastTime = now;
    if (blocked()) {
      if (frame) reset();
      return;
    }
    if (!dy) return;
    // Direction and intensity follow the user's physical scrolling speed.
    target = clamp((dy / dt) * 7.5, -maxShift, maxShift);
    if (!frame) frame = requestAnimationFrame(tick);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) reset();
  });
  window.addEventListener("pagehide", reset);
  reduced.addEventListener?.("change", reset);
})();
