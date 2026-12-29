import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig, useReducedMotion } from 'framer-motion';

const preference = 'carta.effects';
const Effects = createContext({ enabled: true, reduced: false, toggle: () => {} });
export const useEffects = () => useContext(Effects);

// Move only the light on the surface beneath the cursor, without re-rendering the game.
function trackLighting() {
  let frame = 0;
  let active: HTMLElement | null = null;
  let x = 0, y = 0;
  const reset = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    active?.style.removeProperty('--lamp-x');
    active?.style.removeProperty('--lamp-y');
    active = null;
  };
  const update = () => {
    frame = 0;
    if (!active) return;
    const rect = active.getBoundingClientRect();
    active.style.setProperty('--lamp-x', ((x - rect.left) / rect.width - 0.5) * 55 + '%');
    active.style.setProperty('--lamp-y', ((y - rect.top) / rect.height - 0.5) * 52 + '%');
  };
  const move = (e: PointerEvent) => {
    const surface = e.target instanceof Element ? e.target.closest<HTMLElement>(
      '.felt-arena,.burgundy-arena,.poker-oval-felt,.game-tile,.apple-sheet,.ambience-menu'
    ) : null;
    const target = surface?.classList.contains('game-tile')
      ? surface.querySelector<HTMLElement>('.gallery-felt') : surface;
    if (active !== target) reset();
    active = target;
    x = e.clientX;
    y = e.clientY;
    if (active && !frame) frame = requestAnimationFrame(update);
  };
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerleave', reset);
  window.addEventListener('blur', reset);
  return () => {
    reset();
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerleave', reset);
    window.removeEventListener('blur', reset);
  };
}

// A short burst of tumbling brass flecks with gravity and air resistance.
// The canvas is allocated only for the duration of a reward.
function rewardLight(canvas: HTMLCanvasElement) {
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    canvas.width = canvas.height = 0;
    canvas.hidden = true;
  };
  const play = () => {
    if (frame || document.hidden) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = innerWidth, h = innerHeight;
    const dpr = Math.min(devicePixelRatio, 1.5);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.hidden = false;
    ctx.scale(dpr, dpr);
    const particles = Array.from({ length: 64 }, () => ({
      vx: (Math.random() - 0.5) * Math.min(w, 1200),
      vy: -(0.13 + Math.random() * 0.62) * Math.min(h, 880),
      spin: 3 + Math.random() * 9, radius: 1 + Math.random() * 3,
      phase: Math.random() * Math.PI * 2,
    }));
    const start = performance.now();
    const glow = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.55);
    glow.addColorStop(0, '#ffdc8c66');
    glow.addColorStop(0.55, '#f2be580f');
    glow.addColorStop(1, '#1d0e002c');
    const draw = (now: number) => {
      const t = Math.max(0, (now - start) / 1000);
      if (t >= 1.45) return stop();
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = Math.min(1, t * 9) * Math.exp(-3.5 * t);
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      const distance = (1 - Math.exp(-1.6 * t)) / 1.6;
      for (const p of particles) {
        const a = p.phase + p.spin * t;
        const x = w / 2 + p.vx * distance;
        const y = h * 0.52 + p.vy * distance + 190 * (t - distance);
        ctx.globalAlpha = Math.min(1, t * 10) * (1 - t / 1.45);
        ctx.fillStyle = Math.cos(a) > 0 ? '#fff1be' : '#db9a3e';
        ctx.beginPath();
        ctx.ellipse(x, y, p.radius, p.radius * Math.abs(Math.cos(a)) * 0.58, a, 0, 2 * Math.PI);
        ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
  };
  window.addEventListener('carta:reward', play);
  document.addEventListener('visibilitychange', stop);
  return () => {
    stop();
    window.removeEventListener('carta:reward', play);
    document.removeEventListener('visibilitychange', stop);
  };
}

export function EffectsProvider({ children }: React.PropsWithChildren) {
  const reduced = useReducedMotion();
  const [enabled, setEnabled] = useState(() => {
    try { return localStorage.getItem(preference) !== 'off'; } catch { return true; }
  });
  const canvas = useRef<HTMLCanvasElement>(null);
  const animate = enabled && !reduced;
  useEffect(() => {
    document.documentElement.dataset.effects = animate ? 'on' : 'off';
    if (!animate || !canvas.current) return;
    const clearLight = trackLighting();
    const clearReward = rewardLight(canvas.current);
    return () => { clearLight(); clearReward(); };
  }, [animate]);
  const settings = useMemo(() => ({
    enabled: animate,
    reduced: !!reduced,
    toggle: () => {
      setEnabled(!enabled);
      try { localStorage.setItem(preference, enabled ? 'off' : 'on'); } catch { /* session only */ }
    },
  }), [enabled, animate, reduced]);
  return (
    <Effects.Provider value={settings}>
      <MotionConfig reducedMotion={animate ? 'never' : 'always'}>
        {children}
        <canvas hidden ref={canvas} aria-hidden="true" className="reward-light" />
      </MotionConfig>
    </Effects.Provider>
  );
}
