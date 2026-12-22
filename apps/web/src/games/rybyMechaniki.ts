import { createRybyHaul, type Rng, RYBY_MAX_DISTANCE, type RybyFish, type RybyHaul, rybyHaulPhase, stepRybyHaul } from "@kwadrans/games";
import { VIBRATE } from "../vibrate.ts";
import type { RybyInk } from "./rybyDraw.ts";
import type { Fx } from "./rybyFx.ts";
import { createRing, createTug, type Ring, ringOffset, STRANDS, stepRing, stepTug, type Tug, TUG_CHARGE } from "./rybyProby.ts";

/** Palec: `tapped` to nowe dotknięcie od ostatniego ticku, `x` to miejsce na szerokości sceny od 0 do 1. */
export type Hand = { down: boolean; tapped: boolean; x: number };
export type Spot = { x: number; y: number; width: number; height: number };

/** Co scena ma pokazać; `heading` i `lean` od -1 do 1. */
export interface HaulView {
  distance: number;
  tension: number;
  held: boolean;
  alarm: boolean;
  wild: number;
  heading?: number;
  lean?: number;
}

/** Jedna mechanika holu: zasady, reakcje i nakładka. Rzut, branie, scenę i zakończenie daje wspólny `Hol`. */
export interface Mechanic<S> {
  create(fish: RybyFish, rng: Rng): S;
  step(s: S, hand: Hand): S;
  outcome(s: S): { landed: boolean; lost: [title: string, reason: string] | null } | null;
  view(s: S, hand: Hand): HaulView;
  text(s: S): { text: string; alarm?: boolean };
  bar: { label: string; hotText: string; stripes: boolean; value(s: S): number; hot(s: S): boolean };
  /** Po każdym ticku: nagrody i kary za to, co się właśnie stało. */
  react(before: S, after: S, fx: Fx, spot: Spot): void;
  overlay?(c: CanvasRenderingContext2D, s: S, spot: Spot, ink: RybyInk, hand: Hand): void;
}

const LOST: Record<string, [string, string]> = {
  snapped: ["Żyłka pękła", "Puść, gdy ryba szarpie."],
  slack: ["Ryba się zerwała", "Żyłka była za luźna."],
  timeout: ["Ryba uciekła", "Hol trwał za długo."],
};
/** Tyle ticków trzymania w szarpnięciu jeszcze liczy się jako unik. */
const DODGE_SLIP = 6;

const trzymanie: Mechanic<{ haul: RybyHaul; slips: number; dodges: number }> = {
  create: (fish) => ({ haul: createRybyHaul(fish), slips: 0, dodges: 0 }),
  step(s, { down }) {
    const before = rybyHaulPhase(s.haul.fish, s.haul.tick);
    const haul = stepRybyHaul(s.haul, down);
    const after = rybyHaulPhase(haul.fish, haul.tick);
    const slips = before === "jerk" ? s.slips + (down ? 1 : 0) : 0;
    return { haul, slips, dodges: before === "jerk" && after !== "jerk" ? (slips <= DODGE_SLIP ? s.dodges + 1 : 0) : s.dodges };
  },
  outcome: ({ haul }) => (haul.status === "fighting" ? null : { landed: haul.status === "landed", lost: LOST[haul.status] ?? null }),
  view({ haul }, { down }) {
    const phase = rybyHaulPhase(haul.fish, haul.tick);
    return { distance: haul.distance / RYBY_MAX_DISTANCE, tension: haul.tension / 100, held: down, alarm: phase !== "calm", wild: phase === "jerk" ? 1 : phase === "warning" ? 0.35 : 0 };
  },
  text({ haul }) {
    const phase = rybyHaulPhase(haul.fish, haul.tick);
    return phase === "warning" ? { text: "Puść!", alarm: true } : phase === "jerk" ? { text: "Szarpie!", alarm: true } : { text: "Trzymaj, żeby zwijać" };
  },
  bar: { label: "Napięcie żyłki", hotText: "Zaraz pęknie!", stripes: true, value: ({ haul }) => haul.tension, hot: ({ haul }) => haul.tension >= 80 },
  react(before, after, fx, { x, y, width, height }) {
    const [a, b] = [before, after].map(({ haul }) => rybyHaulPhase(haul.fish, haul.tick));
    if (a === b) return;
    if (b === "warning") navigator.vibrate?.(VIBRATE.jerk);
    if (b === "jerk") fx.burst("medium", x, y);
    if (a === "jerk" && after.dodges > before.dodges) {
      fx.say(after.dodges > 1 ? `Unik ×${after.dodges}` : "Unik!", width / 2, height * 0.8, true);
      fx.ripples.push({ x, y, r: 30, life: 1 });
    }
  },
};

const RAD = Math.PI / 180;

const zaciecie: Mechanic<Ring> = {
  create: createRing,
  step: (s, { tapped }) => stepRing(s, tapped),
  outcome: (s) => (s.status === "fighting" ? null : { landed: s.status === "landed", lost: s.lost }),
  view: (s) => ({ distance: s.distance / 100, tension: 0.45 + 0.1 * Math.min(s.combo, 5), held: s.combo > 0, alarm: s.strands === 1, wild: s.strands === 1 ? 0.3 : 0 }),
  text: (s) => (s.combo > 1 ? { text: `Seria ×${s.combo}` } : { text: "Stuknij w zielonym polu" }),
  bar: { label: "Włókna żyłki", hotText: "Ostatnie włókno!", stripes: false, value: (s) => (s.strands / STRANDS) * 100, hot: (s) => s.strands === 1 },
  react(_, after, fx, { x, y, width, height }) {
    if (after.last === "perfect") {
      fx.freeze(60);
      fx.burst("medium", x, y);
      fx.say(after.combo > 1 ? `Idealnie! ×${after.combo}` : "Idealnie!", width / 2, height * 0.24, true);
      navigator.vibrate?.(VIBRATE.jerk);
    } else if (after.last === "hit") {
      fx.burst("small", x, y);
      fx.say(after.combo > 1 ? `Dobrze ×${after.combo}` : "Dobrze", width / 2, height * 0.24);
    } else if (after.last === "miss") {
      fx.jolt(0.55);
      fx.say("Obok!", width / 2, height * 0.24);
      navigator.vibrate?.(VIBRATE.mistake);
    } else if (after.last === "pass") fx.say("Za późno", width / 2, height * 0.24);
  },
  overlay(c, s, { width, height }, ink) {
    const [x, y, r] = [width / 2, height * 0.52, Math.min(width * 0.36, height * 0.3)];
    const at = (deg: number) => (deg - 90) * RAD;
    const arc = (from: number, to: number, color: string, w: number, alpha = 1) => {
      c.globalAlpha = alpha;
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.arc(x, y, r, at(from), at(to));
      c.stroke();
    };
    c.lineCap = "butt";
    arc(0, 360, ink.bg, 24, 0.55);
    const inside = Math.abs(ringOffset(s)) <= s.half;
    arc(s.zone - s.half, s.zone + s.half, ink.success, inside ? 26 : 20, inside ? 1 : 0.75);
    // Środek pola ma też inną grubość, więc widać go bez koloru.
    arc(s.zone - s.half * 0.35, s.zone + s.half * 0.35, ink.text, inside ? 32 : 26);
    c.globalAlpha = 1;
    c.strokeStyle = ink.bg;
    c.lineCap = "round";
    for (const [w, color] of [[11, ink.bg], [6, ink.warning]] as const) {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x + Math.cos(at(s.needle)) * (r - 22), y + Math.sin(at(s.needle)) * (r - 22));
      c.lineTo(x + Math.cos(at(s.needle)) * (r + 20), y + Math.sin(at(s.needle)) * (r + 20));
      c.stroke();
    }
  },
};

const leanOf = ({ down, x }: Hand) => (down ? Math.max(-1, Math.min(1, (x - 0.5) * 2.4)) : null);

const przeciaganie: Mechanic<Tug> = {
  create: createTug,
  step: (s, hand) => stepTug(s, leanOf(hand)),
  outcome: (s) => (s.status === "fighting" ? null : { landed: s.status === "landed", lost: s.lost }),
  view: (s, hand) => ({ distance: s.distance / 100, tension: 0.35 + 0.4 * s.match + s.strain / 200, held: s.match > 0, alarm: s.strain >= 55, wild: s.strain >= 55 ? 0.4 : s.warning ? 0.25 : 0, heading: s.heading, lean: leanOf(hand) ?? 0 }),
  text: (s) => (s.strain >= 55 ? { text: "W drugą stronę!", alarm: true } : s.warning ? { text: s.side === 1 ? "Skręca w lewo!" : "Skręca w prawo!" } : { text: "Ciągnij przeciwnie do ryby" }),
  bar: { label: "Napięcie żyłki", hotText: "Zaraz pęknie!", stripes: true, value: (s) => s.strain, hot: (s) => s.strain >= 80 },
  react(before, after, fx, { x, y, width, height }) {
    if (after.last === "surge") {
      fx.freeze(60);
      fx.burst("medium", x, y);
      fx.say(after.surges > 1 ? `Zryw ×${after.surges}` : "Zryw!", width / 2, height * 0.3, true);
      navigator.vibrate?.(VIBRATE.jerk);
    }
    if (after.last === "turn") fx.burst("small", x, y);
    if (before.strain < 80 && after.strain >= 80) {
      fx.jolt(0.45);
      navigator.vibrate?.(VIBRATE.mistake);
    }
  },
  overlay(c, s, { width, height }, ink, hand) {
    // Tor u dołu: pole, w którym trzeba trzymać palec, i miejsce palca. Skala jak w `leanOf`.
    const at = (lean: number) => width * (0.5 + lean / 2.4);
    const y = height * 0.9;
    c.lineCap = "round";
    const bar = (from: number, to: number, color: string, w: number, alpha = 1) => {
      c.globalAlpha = alpha;
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(at(from), y);
      c.lineTo(at(to), y);
      c.stroke();
    };
    bar(-1, 1, ink.bg, 34, 0.6);
    bar(Math.max(-1, -s.heading - 0.3), Math.min(1, -s.heading + 0.3), ink.success, 26, s.match > 0 ? 0.95 : 0.6);
    const lean = leanOf(hand);
    c.globalAlpha = 1;
    c.fillStyle = ink.text;
    c.strokeStyle = ink.bg;
    c.lineWidth = 3;
    c.beginPath();
    c.arc(at(lean ?? 0), y, lean === null ? 9 : 14, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // Strzałka zapowiada, dokąd trzeba będzie przejść: ryba skręca w `-side`, więc palec w `side`.
    if (s.warning) {
      c.fillStyle = ink.text;
      const x = width / 2 + s.side * width * 0.3;
      c.beginPath();
      c.moveTo(x + s.side * 18, y - 46);
      c.lineTo(x - s.side * 8, y - 62);
      c.lineTo(x - s.side * 8, y - 30);
      c.fill();
    }
    // Ładowanie zrywu: łuk wokół palca.
    c.strokeStyle = ink.success;
    c.lineWidth = 5;
    c.beginPath();
    c.arc(at(lean ?? 0), y, 22, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * s.charge) / TUG_CHARGE);
    c.stroke();
  },
};

// Stan każdej mechaniki zna tylko ona sama, więc `Hol` trzyma go bez typu.
export const MECHANICS: Record<"zaciecie" | "przeciaganie" | "trzymanie", Mechanic<any>> = { zaciecie, przeciaganie, trzymanie };
export type MechanicId = keyof typeof MECHANICS;
