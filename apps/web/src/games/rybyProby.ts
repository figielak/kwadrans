import type { Rng, RybyFish, RybySize } from "@kwadrans/games";

// Trzy próbne mechaniki łowienia (faza 26), czyste kroki 1/60 s bez Reacta i zegara. Wybrana przejdzie do `packages/games`, reszta zniknie.

type Lost = [title: string, reason: string];
type Common = { fish: RybyFish; tick: number; distance: number; status: "fighting" | "landed" | "lost"; lost: Lost | null };

const MAX_DISTANCE = 100;
const START: Record<RybySize, number> = { small: 45, medium: 65, big: 85 };
const AWAY: Lost = ["Ryba uciekła", "Hol trwał za długo."];
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
/** Losy na cały hol z góry, żeby krok nie potrzebował `rng`. */
const rolls = (rng: Rng) => Array.from({ length: 64 }, () => rng());

// ---------- Zacięcie ----------

export const STRANDS = 3;
const RING_TICKS = 40 * 60;
/** Środkowa część pola, która liczy się jako trafienie idealne. */
const PERFECT = 0.35;
const RING_SIZE: Record<RybySize, { speed: number; half: number }> = { small: { speed: 2.4, half: 34 }, medium: { speed: 2.8, half: 28 }, big: { speed: 3.2, half: 23 } };

export type Ring = Common & {
  /** Stopnie: wskazówka i środek pola. */
  needle: number;
  zone: number;
  half: number;
  speed: number;
  dir: 1 | -1;
  strands: number;
  combo: number;
  hits: number;
  /** Wskazówka była już w tym polu. */
  seen: boolean;
  /** Co stało się w tym ticku. */
  last: "hit" | "perfect" | "miss" | "pass" | null;
  rolls: number[];
};

export const createRing = (fish: RybyFish, rng: Rng): Ring => ({
  fish, tick: 0, distance: START[fish.size], status: "fighting", lost: null,
  needle: 0, zone: 170, half: RING_SIZE[fish.size].half * (fish.temperament === "stubborn" ? 1.2 : 1), speed: RING_SIZE[fish.size].speed, dir: 1,
  strands: STRANDS, combo: 0, hits: 0, seen: false, last: null, rolls: rolls(rng),
});

/** O ile stopni wskazówka jest od środka pola, od -180 do 180. */
export const ringOffset = (r: Ring) => ((((r.needle - r.zone + 180) % 360) + 360) % 360) - 180;

export function stepRing(r: Ring, tap: boolean): Ring {
  if (r.status !== "fighting") return r;
  const s: Ring = { ...r, tick: r.tick + 1, last: null };
  if (tap) {
    const off = Math.abs(ringOffset(r));
    if (off <= r.half) {
      const perfect = off <= r.half * PERFECT;
      s.last = perfect ? "perfect" : "hit";
      s.combo = r.combo + 1;
      s.hits = r.hits + 1;
      const pull = (perfect ? 11 : 7) * (1 + 0.14 * Math.min(r.combo, 5)) * (r.fish.temperament === "stubborn" ? 0.8 : 1);
      s.distance = Math.max(0, r.distance - pull);
      // Wskazówka zawraca, a pole przeskakuje przed nią.
      const roll = r.rolls[s.hits % r.rolls.length];
      s.dir = r.dir === 1 ? -1 : 1;
      s.zone = r.needle + s.dir * (95 + 130 * roll);
      s.speed = RING_SIZE[r.fish.size].speed * (1 + 0.04 * Math.min(s.hits, 8)) * (r.fish.temperament === "jerky" ? 0.8 + 0.6 * r.rolls[(s.hits * 7) % r.rolls.length] : 1);
      s.seen = false;
      if (s.distance === 0) s.status = "landed";
    } else {
      s.last = "miss";
      s.combo = 0;
      s.strands = r.strands - 1;
      s.distance = Math.min(MAX_DISTANCE, r.distance + 6);
      if (s.strands === 0) [s.status, s.lost] = ["lost", ["Żyłka pękła", "Trzy stuknięcia poza polem."]];
    }
    return s;
  }
  s.needle = r.needle + r.dir * r.speed;
  // Pole nurkującej ryby ucieka przed wskazówką.
  if (r.fish.temperament === "diver") s.zone = r.zone + r.dir * 0.7;
  if (Math.abs(ringOffset(s)) <= r.half) s.seen = true;
  else if (r.seen) {
    s.seen = false;
    s.last = "pass";
    s.combo = 0;
    s.distance = Math.min(MAX_DISTANCE, r.distance + 5);
  }
  if (s.tick >= RING_TICKS) [s.status, s.lost] = ["lost", AWAY];
  return s;
}

// ---------- Przeciąganie ----------

/** Tyle ticków przed zmianą strony ekran ją zapowiada. */
export const TUG_WARNING = 24;
/** Tyle ticków dobrego ciągnięcia ładuje zryw. */
export const TUG_CHARGE = 80;
const TUG_STRENGTH: Record<RybySize, number> = { small: 0.9, medium: 1.25, big: 1.75 };
const TUG_GAP: Record<RybyFish["temperament"], readonly [min: number, max: number]> = { calm: [110, 170], jerky: [50, 85], diver: [85, 130], stubborn: [150, 230] };

export type Tug = Common & {
  /** Dokąd ryba ciągnie, od -1 do 1. */
  heading: number;
  side: 1 | -1;
  /** Siła ciągnięcia w tę stronę. */
  reach: number;
  turnAt: number;
  turns: number;
  warning: boolean;
  strain: number;
  charge: number;
  surges: number;
  /** Jak dobrze gracz ciągnie, 0-1. */
  match: number;
  last: "surge" | "turn" | null;
  rolls: number[];
};

const gapOf = (fish: RybyFish, roll: number) => {
  const [min, max] = TUG_GAP[fish.temperament];
  return Math.round(min + (max - min) * roll);
};

export function createTug(fish: RybyFish, rng: Rng): Tug {
  const list = rolls(rng);
  return {
    fish, tick: 0, distance: START[fish.size], status: "fighting", lost: null,
    heading: 0, side: list[0] < 0.5 ? -1 : 1, reach: 0.75, turnAt: 40 + gapOf(fish, list[1]), turns: 0, warning: false,
    strain: 0, charge: 0, surges: 0, match: 0, last: null, rolls: list,
  };
}

/** `lean` to wychylenie wędki od -1 do 1; null, gdy palec nie dotyka ekranu. */
export function stepTug(t: Tug, lean: number | null): Tug {
  if (t.status !== "fighting") return t;
  const s: Tug = { ...t, tick: t.tick + 1, last: null };
  const strength = TUG_STRENGTH[t.fish.size];
  if (s.tick >= t.turnAt) {
    s.turns = t.turns + 1;
    s.side = t.side === 1 ? -1 : 1;
    s.reach = (t.fish.temperament === "diver" ? 0.8 : 0.55) + 0.2 * t.rolls[(s.turns * 5) % t.rolls.length];
    s.turnAt = s.tick + gapOf(t.fish, t.rolls[(s.turns * 3 + 1) % t.rolls.length]);
    s.last = "turn";
  }
  s.warning = s.tick >= s.turnAt - TUG_WARNING;
  s.heading = t.heading + (s.side * s.reach - t.heading) * 0.12;
  if (lean === null) {
    s.match = 0;
    s.strain = Math.max(0, t.strain - 0.5);
    s.charge = Math.max(0, t.charge - 1);
    s.distance = Math.min(MAX_DISTANCE, t.distance + 0.06 * strength);
  } else {
    const error = Math.abs(lean + s.heading);
    s.match = clamp(1 - error / 0.6, 0, 1);
    if (s.match > 0) {
      s.strain = Math.max(0, t.strain - 0.9);
      s.charge = t.charge + 0.5 + s.match * 0.5;
      s.distance = Math.max(0, t.distance - 0.07 * s.match);
    } else {
      s.charge = Math.max(0, t.charge - 1.5);
      if (lean * s.heading > 0) s.strain = Math.min(100, t.strain + 1.25 * strength);
    }
    if (s.charge >= TUG_CHARGE) {
      s.charge = 0;
      s.surges = t.surges + 1;
      s.last = "surge";
      s.distance = Math.max(0, s.distance - 9);
    }
  }
  if (s.distance === 0) s.status = "landed";
  else if (s.strain >= 100) [s.status, s.lost] = ["lost", ["Żyłka pękła", "Ciągnij w stronę przeciwną niż ryba."]];
  else if (s.distance >= MAX_DISTANCE || s.tick >= 45 * 60) [s.status, s.lost] = ["lost", ["Ryba uciekła", "Trzymaj palec na wodzie i ciągnij."]];
  return s;
}

// ---------- W głąb ----------

/** Świat ma 100 jednostek szerokości; dno na tej głębokości. */
export const DIVE_DEPTH = 500;
export const HOOK_RADIUS = 2.5;
/** Tyle ostatnich ryb zabiera meduza. */
export const JELLY_LOSS = 2;
const HOOK_SPEED = 2.6;
const COMBO_TICKS = 45;
const STUN_TICKS = 40;

export type CreatureKind = "small" | "medium" | "big" | "gold" | "jelly";
/** `phase` to droga przebyta na torze od lewej ściany w ticku 0. */
export type Creature = { id: number; kind: CreatureKind; y: number; r: number; speed: number; phase: number; points: number };
const CREATURES: Record<CreatureKind, { r: number; speed: number; points: number }> = {
  small: { r: 4, speed: 0.22, points: 5 },
  medium: { r: 6, speed: 0.3, points: 12 },
  big: { r: 9, speed: 0.24, points: 30 },
  gold: { r: 4, speed: 0.6, points: 75 },
  jelly: { r: 5, speed: 0.1, points: 0 },
};

export type Dive = {
  tick: number;
  x: number;
  y: number;
  up: boolean;
  deepest: number;
  creatures: Creature[];
  caught: { id: number; kind: CreatureKind; points: number }[];
  /** Zabrane przez meduzę i same meduzy po użądleniu: już nie wracają. */
  gone: number[];
  combo: number;
  lastCatch: number;
  stunnedUntil: number;
  over: boolean;
  last: "hook" | "catch" | "jelly" | "bottom" | null;
};

export function createDive(rng: Rng): Dive {
  const creatures: Creature[] = [];
  const add = (kind: CreatureKind, y: number) => {
    const { r, speed, points } = CREATURES[kind];
    creatures.push({ id: creatures.length, kind, y, r, speed: speed * (0.7 + 0.6 * rng()), phase: rng() * 4 * (50 - r), points });
  };
  for (let y = 32; y < DIVE_DEPTH - 8; y += 11 + rng() * 5) {
    const depth = y / DIVE_DEPTH;
    const roll = rng();
    add(depth > 0.35 && roll < 0.03 + 0.05 * depth ? "gold" : roll < depth * 0.55 ? "big" : roll < 0.15 + depth * 0.75 ? "medium" : "small", y);
  }
  for (let y = 85; y < DIVE_DEPTH - 20; y += 60 + rng() * 45) add("jelly", y);
  return { tick: 0, x: 50, y: 0, up: false, deepest: 0, creatures, caught: [], gone: [], combo: 0, lastCatch: -COMBO_TICKS, stunnedUntil: 0, over: false, last: null };
}

const lane = (c: Creature) => 100 - 2 * c.r;
/** Droga na torze tam i z powrotem. */
const track = (c: Creature, tick: number) => (c.phase + c.speed * tick) % (2 * lane(c));
export const diveX = (c: Creature, tick: number) => c.r + (track(c, tick) <= lane(c) ? track(c, tick) : 2 * lane(c) - track(c, tick));
export const swimsRight = (c: Creature, tick: number) => track(c, tick) <= lane(c);

/** `target` to miejsce palca od 0 do 100; null zostawia haczyk w miejscu. */
export function stepDive(d: Dive, target: number | null): Dive {
  if (d.over) return d;
  const s: Dive = { ...d, tick: d.tick + 1, last: null };
  if (target !== null) s.x = clamp(d.x + clamp((target - d.x) * 0.25, -HOOK_SPEED, HOOK_SPEED), HOOK_RADIUS, 100 - HOOK_RADIUS);
  // Im głębiej, tym szybciej w dół.
  s.y = d.up ? d.y - 0.72 : d.y + 0.42 + 0.3 * (d.y / DIVE_DEPTH);
  if (!d.up && s.y >= DIVE_DEPTH) [s.y, s.up, s.last] = [DIVE_DEPTH, true, "bottom"];
  s.deepest = Math.max(d.deepest, s.y);
  if (s.y <= 0) return { ...s, y: 0, over: true };
  for (const c of d.creatures) {
    if (Math.abs(c.y - s.y) > c.r + HOOK_RADIUS || s.gone.includes(c.id) || s.caught.some((f) => f.id === c.id)) continue;
    const dx = diveX(c, s.tick) - s.x;
    // Ryby są niższe niż dłuższe.
    const dy = (c.y - s.y) * (c.kind === "jelly" ? 1 : 1.5);
    const reach = c.r + HOOK_RADIUS;
    if (dx * dx + dy * dy > reach * reach) continue;
    if (c.kind === "jelly") {
      if (s.tick < s.stunnedUntil) continue;
      s.last = "jelly";
      s.up = true;
      s.combo = 0;
      s.stunnedUntil = s.tick + STUN_TICKS;
      const lost = s.caught.slice(-JELLY_LOSS).map((f) => f.id);
      s.caught = s.caught.slice(0, -JELLY_LOSS);
      s.gone = [...s.gone, c.id, ...lost];
      return s;
    }
    s.combo = s.tick - s.lastCatch <= COMBO_TICKS ? s.combo + 1 : 1;
    s.lastCatch = s.tick;
    s.last = s.up ? "catch" : "hook";
    s.up = true;
    s.caught = [...s.caught, { id: c.id, kind: c.kind, points: c.points + Math.min(s.combo - 1, 10) }];
    return s;
  }
  return s;
}
