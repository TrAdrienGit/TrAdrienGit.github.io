/**
 * Calls `step(seconds, now)` on every frame, only while the page is visible and `target` is on screen.
 * Returning false stops the loop until `wake()` is called, so that a demo at rest costs nothing.
 */
export function loop(target: Element, step: (seconds: number, now: number) => boolean | void) {
  let frame = 0;
  let last = 0;
  let seen = true;
  let stopped = false;
  const tick = (now: number) => {
    frame = 0;
    const seconds = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (step(seconds, now) !== false) wake();
  };
  const wake = () => {
    if (frame || stopped || !seen || document.hidden) return;
    if (performance.now() - last > 200) last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  const observer = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    wake();
  });
  observer.observe(target);
  document.addEventListener('visibilitychange', wake);
  wake();
  return {
    wake,
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange', wake);
    },
  };
}

export const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
