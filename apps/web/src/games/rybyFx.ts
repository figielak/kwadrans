import type { Drop, Label, Ripple } from "./rybyDraw.ts";

/** Efekty łowienia w jednym miejscu, trzy poziomy. Małe zdarzenia nie trzęsą sceną. */
const TIERS = {
  small: { trauma: 0, drops: 5, speed: 80, ripple: 24 },
  medium: { trauma: 0.4, drops: 12, speed: 140, ripple: 42 },
  large: { trauma: 0.8, drops: 34, speed: 230, ripple: 80 },
};
const TRAUMA_DECAY = 1.3;
const LABEL_MS = 900;
const MAX_DROPS = 80;

export const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
export const easeOut = (t: number) => 1 - (1 - t) ** 3;

export type Fx = ReturnType<typeof createFx>;

/** Tylko obraz: symulacja nigdy tego nie czyta. Zatrzymanie klatki wstrzymuje też jej ticki, więc niczego nie zmienia w wyniku. */
export function createFx() {
  let trauma = 0;
  let freeze = 0;
  const fx = {
    drops: [] as Drop[],
    ripples: [] as Ripple[],
    labels: [] as Label[],
    say(text: string, x: number, y: number, good = false) {
      // Nowy napis zastępuje stary w tym samym miejscu.
      fx.labels = [...fx.labels.filter((l) => Math.abs(l.y - y) > 45).slice(-1), { text, x, y, good, life: 1 }];
    },
    burst(tier: keyof typeof TIERS, x: number, y: number) {
      const t = TIERS[tier];
      fx.ripples.push({ x, y, r: t.ripple, life: 1 });
      if (reducedMotion) return;
      trauma = Math.min(1, trauma + t.trauma);
      for (let i = 0; i < t.drops && fx.drops.length < MAX_DROPS; i++) {
        const a = -Math.PI * (0.1 + 0.8 * Math.random());
        const v = t.speed * (0.5 + Math.random());
        fx.drops.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 1.5 + Math.random() * 2.5, life: 1 });
      }
    },
    jolt(amount: number) {
      if (!reducedMotion) trauma = Math.min(1, trauma + amount);
    },
    /** Krótkie zatrzymania się nie sumują: liczy się najdłuższe. */
    freeze(ms: number) {
      if (!reducedMotion) freeze = Math.max(freeze, ms);
    },
    /** Posuwa efekty; zwraca, ile ms ma się ruszyć obraz i symulacja (0 w zatrzymanej klatce). */
    advance(dt: number): number {
      const moving = Math.max(0, dt - freeze);
      freeze = Math.max(0, freeze - dt);
      trauma = Math.max(0, trauma - (TRAUMA_DECAY * dt) / 1000);
      const s = moving / 1000;
      for (const d of fx.drops) {
        d.x += d.vx * s;
        d.y += d.vy * s;
        d.vy += 420 * s;
        d.life -= s * 1.5;
      }
      fx.drops = fx.drops.filter((d) => d.life > 0);
      for (const r of fx.ripples) r.life -= s * 1.8;
      fx.ripples = fx.ripples.filter((r) => r.life > 0);
      for (const l of fx.labels) {
        l.life -= dt / LABEL_MS;
        if (!reducedMotion) l.y -= s * 24;
      }
      fx.labels = fx.labels.filter((l) => l.life > 0);
      return moving;
    },
    shake(now: number) {
      const k = trauma * trauma;
      return { x: Math.sin(now * 0.051) * 10 * k, y: Math.sin(now * 0.069) * 7 * k, roll: Math.sin(now * 0.033) * 0.03 * k };
    },
  };
  return fx;
}
