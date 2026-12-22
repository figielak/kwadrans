import { createRybyHaul, type Rng, RYBY_MAX_DISTANCE, type RybyFish, type RybyHaul, rybyHaulPhase, stepRybyHaul } from "@kwadrans/games";
import { VIBRATE } from "../vibrate.ts";
import type { RybyInk } from "./rybyDraw.ts";
import type { Fx } from "./rybyFx.ts";
import { createRing, createTug, type Ring, ringOffset, STRANDS, stepRing, stepTug, type Tug, TUG_FULL } from "./rybyProby.ts";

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

const fingerOf = ({ down, x }: Hand) => (down ? Math.max(-1, Math.min(1, (x - 0.5) * 2.4)) : null);
/** Od tylu mocy w dół pasek ostrzega. */
const LOW = 22;

const przeciaganie: Mechanic<Tug> = {
  create: createTug,
  step: (s, hand) => stepTug(s, fingerOf(hand)),
  outcome: (s) => (s.status === "fighting" ? null : { landed: s.status === "landed", lost: s.lost }),
  view: (s, hand) => ({
    distance: s.distance / 100, tension: s.inside ? 0.4 + (0.6 * s.charge) / TUG_FULL : 0.25, held: s.inside, alarm: s.charge < LOW, wild: s.charge < LOW ? 0.3 : 0,
    // Ryba rwie tam, gdzie ucieka pole; wędka idzie za palcem.
    heading: Math.max(-1, Math.min(1, -s.zone * 1.1)), lean: fingerOf(hand) ?? 0,
  }),
  text: (s) => (s.charge < LOW ? { text: "Wracaj na pole!", alarm: true } : s.inside ? { text: s.chain > 0 ? `Seria ×${s.chain}` : "Ładujesz zryw…" } : { text: "Goń pole palcem" }),
  bar: { label: "Moc zrywu", hotText: "Zaraz się zerwie!", stripes: false, value: (s) => s.charge, hot: (s) => s.charge < LOW },
  react(before, after, fx, { x, y, width, height }) {
    if (after.last === "surge") {
      fx.freeze(60);
      fx.burst("medium", x, y);
      fx.say(after.chain > 1 ? `Zryw ×${after.chain}` : "Zryw!", width / 2, height * 0.3, true);
      navigator.vibrate?.(VIBRATE.jerk);
    } else if (after.last === "slip" && before.chain > 0) fx.say("Seria przerwana", width / 2, height * 0.3);
    if (before.charge >= LOW && after.charge < LOW) {
      fx.jolt(0.45);
      navigator.vibrate?.(VIBRATE.mistake);
    }
  },
  overlay(c, s, { width, height }, ink, hand) {
    const at = (place: number) => width * (0.5 + place / 2.4);
    const y = height * 0.88;
    const box = (from: number, to: number, h: number, color: string, alpha: number) => {
      c.globalAlpha = alpha;
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(at(from), y - h / 2, at(to) - at(from), h, Math.min(16, h / 2, (at(to) - at(from)) / 2));
      c.fill();
    };
    const finger = fingerOf(hand);
    const full = s.charge / TUG_FULL;
    box(-1.08, 1.08, 52, ink.bg, 0.65);
    // Pole: ciemny brzeg i wypełnienie, które rośnie od środka razem z mocą.
    box(s.zone - s.half, s.zone + s.half, s.inside ? 50 : 44, s.charge < LOW ? ink.warning : ink.success, s.inside ? 0.45 : 0.3);
    box(s.zone - s.half * full, s.zone + s.half * full, s.inside ? 50 : 44, s.charge < LOW ? ink.warning : ink.success, 1);
    c.globalAlpha = 1;
    c.strokeStyle = ink.text;
    c.lineWidth = s.inside ? 3 : 1.5;
    c.beginPath();
    c.roundRect(at(s.zone - s.half), y - 25, at(s.zone + s.half) - at(s.zone - s.half), 50, 16);
    c.stroke();
    if (finger === null) return;
    // Znacznik palca wystaje nad tor, bo sam palec może go zasłaniać.
    c.fillStyle = ink.text;
    c.strokeStyle = ink.bg;
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(at(finger) - 5, y - 38, 10, 76, 5);
    c.fill();
    c.stroke();
  },
};

// Stan każdej mechaniki zna tylko ona sama, więc `Hol` trzyma go bez typu.
export const MECHANICS: Record<"zaciecie" | "przeciaganie" | "trzymanie", Mechanic<any>> = { zaciecie, przeciaganie, trzymanie };
export type MechanicId = keyof typeof MECHANICS;
