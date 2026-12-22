import type { RybyTemperament } from "@kwadrans/games";

// Pływanie cieni przy wyborze. Tylko obraz: tor zależy od czasu, a sposób pływania zdradza temperament.

/** `x`, `y`: miejsce w wodzie tej ryby, 0-1. `turn`: od -1 (w lewo) do 1 (w prawo), przez zero ryba się obraca. `tilt` w radianach, `depth`: 1 pod powierzchnią, mniej w głębi. */
export type Swim = { x: number; y: number; turn: number; tilt: number; depth: number };

const DASH_S = 1.7;
/** Taką część zrywu ryba płynie, resztę stoi. */
const DASH = 0.4;
const DIVE_S = 5;
const STEP = 0.01;

const wave = (u: number, phase: number) => 0.5 + 0.38 * Math.sin(u + phase) + 0.1 * Math.sin(2.3 * u + 2 * phase);
const smooth = (t: number) => t * t * (3 - 2 * t);

export function swim(temperament: RybyTemperament, seconds: number, phase: number): Swim {
  let u = seconds * 0.45;
  if (temperament === "jerky") {
    const dash = seconds / DASH_S;
    u = (Math.floor(dash) + smooth(Math.min(1, (dash % 1) / DASH))) * 0.9;
  }
  const spread = temperament === "stubborn" ? 0.18 : 1;
  const at = (v: number) => ({ x: 0.5 + (wave(v, phase) - 0.5) * spread, y: 0.5 + (wave(v * 1.37, phase * 1.7 + 1) - 0.5) * spread });
  const here = at(u);
  const next = at(u + STEP);
  // Prędkość względem toru, żeby prawie stojąca ryba też miała wyraźny kierunek.
  const [vx, vy] = [(next.x - here.x) / STEP / spread, (next.y - here.y) / STEP / spread];
  const dive = Math.sin((seconds / DIVE_S) * Math.PI + phase) ** 2;
  return { ...here, turn: Math.tanh(vx * 14), tilt: Math.atan2(vy, Math.abs(vx) + 0.25) * 0.45, depth: temperament === "diver" ? 1 - 0.75 * smooth(dive) : 1 };
}
