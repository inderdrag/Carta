/* ==========================================================================
   Apple Fluid Motion Primitives (WWDC 2018 "Designing Fluid Interfaces")
   - Momentum projection: (v / 1000) * d / (1 - d)
   - Progressive rubber-banding at boundaries
   - Rolling pointer velocity tracker for seamless drag -> spring handoff
   ========================================================================== */

export const SPRING_UI = {
  type: 'spring' as const,
  bounce: 0,
  duration: 0.36,
};

export const SPRING_SHEET = {
  type: 'spring' as const,
  bounce: 0.08,
  duration: 0.34,
};

export const SPRING_CARD_DEAL = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 30,
  mass: 0.82,
};

export const SPRING_CARD_FLICK = {
  type: 'spring' as const,
  stiffness: 320,
  damping: 23,
  mass: 0.85,
};

export const SPRING_CHIP = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 26,
  mass: 0.7,
};

/**
 * Apple's exact scroll/gesture deceleration projection formula.
 * Projects where a flicked object would naturally come to rest.
 */
export function projectMomentum(initialVelocityPxPerSec: number, decelerationRate = 0.998): number {
  return ((initialVelocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

/**
 * Apple's progressive rubber-band resistance past a boundary.
 */
export function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  if (dimension <= 0 || overshoot === 0) return 0;
  const sign = overshoot < 0 ? -1 : 1;
  const abs = Math.abs(overshoot);
  return sign * ((abs * dimension * constant) / (dimension + constant * abs));
}

interface PointerSample {
  x: number;
  y: number;
  t: number;
}

/**
 * Tracks a rolling 90ms window of pointer samples so release velocity
 * reflects the actual flick trajectory rather than a noisy single frame.
 */
export function createVelocityTracker() {
  let samples: PointerSample[] = [];

  return {
    reset(x: number, y: number) {
      samples = [{ x, y, t: performance.now() }];
    },
    push(x: number, y: number) {
      const now = performance.now();
      samples.push({ x, y, t: now });
      const cutoff = now - 95;
      while (samples.length > 2 && samples[0].t < cutoff) {
        samples.shift();
      }
    },
    getVelocity(): { vx: number; vy: number; speed: number } {
      if (samples.length < 2) return { vx: 0, vy: 0, speed: 0 };
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dt = (last.t - first.t) / 1000;
      if (dt <= 0.004) return { vx: 0, vy: 0, speed: 0 };
      const vx = (last.x - first.x) / dt;
      const vy = (last.y - first.y) / dt;
      return { vx, vy, speed: Math.hypot(vx, vy) };
    },
  };
}
