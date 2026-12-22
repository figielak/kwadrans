import type { Rng, RybyFish, RybySize } from "@kwadrans/games";

// Próbne mechaniki łowienia (faza 26), czyste kroki 1/60 s bez Reacta i zegara. Wybrana przejdzie do `packages/games`, reszta zniknie.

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

/** Pełna moc daje zryw; po nim zostaje `TUG_REST`, żeby chwila nieuwagi nie kończyła holu. */
export const TUG_FULL = 100;
const TUG_REST = 40;
/** Tyle ticków na start moc nie spada: czas na położenie palca. */
export const TUG_GRACE = 60;
/** Tyle ticków poza polem nie przerywa jeszcze serii zrywów. */
export const TUG_SLIP = 12;
/** Pole: połowa szerokości na torze od -1 do 1, prędkość na tick i spadek mocy poza polem. */
const TUG_SIZE: Record<RybySize, { half: number; speed: number; drain: number }> = {
  small: { half: 0.29, speed: 0.014, drain: 0.6 },
  medium: { half: 0.27, speed: 0.0155, drain: 0.65 },
  big: { half: 0.25, speed: 0.017, drain: 0.7 },
};
/** `gap`: ticki do losowej zmiany kierunku, `rush`: rozrzut prędkości między odcinkami. */
const TUG_NATURE: Record<RybyFish["temperament"], { gap: readonly [min: number, max: number]; speed: number; rush: number }> = {
  calm: { gap: [45, 90], speed: 0.85, rush: 0.3 },
  jerky: { gap: [18, 45], speed: 1.15, rush: 0.5 },
  diver: { gap: [30, 80], speed: 0.8, rush: 1.3 },
  stubborn: { gap: [35, 75], speed: 0.95, rush: 0.4 },
};

export type Tug = Common & {
  /** Środek pola i jego prędkość; `way` to kierunek, do którego dąży. */
  zone: number;
  velocity: number;
  way: 1 | -1;
  pace: number;
  half: number;
  turnAt: number;
  turns: number;
  charge: number;
  /** Zrywy z rzędu bez dłuższego wyjechania z pola. */
  chain: number;
  outside: number;
  inside: boolean;
  last: "surge" | "slip" | null;
  rolls: number[];
};

export function createTug(fish: RybyFish, rng: Rng): Tug {
  const list = rolls(rng);
  return {
    fish, tick: 0, distance: START[fish.size], status: "fighting", lost: null,
    zone: 0, velocity: 0, way: list[0] < 0.5 ? -1 : 1, pace: 1, half: TUG_SIZE[fish.size].half, turnAt: 30, turns: 0,
    charge: TUG_REST, chain: 0, outside: 0, inside: false, last: null, rolls: list,
  };
}

/** `finger` to miejsce palca na torze od -1 do 1; null, gdy palec nie dotyka ekranu. */
export function stepTug(t: Tug, finger: number | null): Tug {
  if (t.status !== "fighting") return t;
  const s: Tug = { ...t, tick: t.tick + 1, last: null };
  const { speed, drain } = TUG_SIZE[t.fish.size];
  const nature = TUG_NATURE[t.fish.temperament];
  const roll = (step: number) => t.rolls[(s.turns * step + step) % t.rolls.length];
  const edge = 1 - t.half;
  const wall = t.zone * t.way >= edge * 0.9;
  if (wall || s.tick >= t.turnAt) {
    s.turns = t.turns + 1;
    // Losowo w drugą stronę albo dalej w tę samą, tylko innym tempem; od brzegu zawsze z powrotem.
    s.way = wall || roll(3) < 0.65 ? (t.way === 1 ? -1 : 1) : t.way;
    s.pace = 1 + nature.rush * (roll(5) - 0.3);
    s.turnAt = s.tick + Math.round(nature.gap[0] + (nature.gap[1] - nature.gap[0]) * roll(7));
  }
  s.velocity = t.velocity + (s.way * speed * nature.speed * s.pace - t.velocity) * 0.18;
  s.zone = clamp(t.zone + s.velocity, -edge, edge);

  const off = finger === null ? Infinity : Math.abs(finger - s.zone);
  s.inside = off <= t.half;
  if (s.inside) {
    s.outside = 0;
    s.charge = t.charge + 0.7 + 0.5 * (1 - off / t.half);
    s.distance = Math.max(0, t.distance - 0.03);
    if (s.charge >= TUG_FULL) {
      s.charge = TUG_REST;
      s.chain = t.chain + 1;
      s.last = "surge";
      s.distance = Math.max(0, s.distance - 9 * (1 + 0.15 * Math.min(t.chain, 5)));
    }
  } else if (s.tick > TUG_GRACE) {
    s.outside = t.outside + 1;
    if (s.outside > TUG_SLIP) {
      s.chain = 0;
      if (t.outside === TUG_SLIP) s.last = "slip";
    }
    s.charge = Math.max(0, t.charge - drain);
  }
  if (s.distance === 0) s.status = "landed";
  else if (s.charge === 0) [s.status, s.lost] = ["lost", ["Ryba się zerwała", "Moc spadła do zera. Trzymaj palec na polu."]];
  else if (s.tick >= 45 * 60) [s.status, s.lost] = ["lost", AWAY];
  return s;
}
