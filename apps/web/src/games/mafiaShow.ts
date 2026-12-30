import type { MafiaView as View } from "@kwadrans/games";
import { useEffect, useState } from "react";
import { calm } from "../screens/motion.ts";
import { play } from "./mafiaSound.ts";

/** Odsłona świtu i werdyktu: do `NAME_MS` nikt nie wie, kto odpadł, w `END_MS` wraca zwykły ekran. */
export const NAME_MS = 3100;
export const END_MS = 4400;
const FIRST_MS = 500;
const LAST_MS = 2300;
/** Cisza przed imieniem: na stole słychać wtedy tylko dwa uderzenia serca. Takie same, gdy ktoś odpadł i gdy nie. */
export const HEART_MS = 2620;

export type Entry = View["log"][number];
type Seen = Pick<View, "nonce" | "log">;

/** Nowy skutek nocy albo głosowania na moich oczach; zastany po odświeżeniu i z innej partii nie ma odsłony. */
export function newEntry(prev: Seen | null, next: Seen | null): Entry | null {
  return prev && next && prev.nonce === next.nonce && next.log.length > prev.log.length ? next.log.at(-1)! : null;
}

/** Kolejność niezależna od miejsc, ale ta sama na każdym telefonie. */
function mix<T>(items: T[], seed: string): T[] {
  const rank = (i: number) => {
    let h = 2166136261;
    for (const c of `${seed}:${i}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  };
  return items.map((item, i) => ({ item, rank: rank(i) })).sort((a, b) => a.rank - b.rank).map(({ item }) => item);
}

/** Chwile rozłożone równo między pierwszą a ostatnią. */
const spread = (n: number, last = LAST_MS) => Array.from({ length: n }, (_, i) => (n === 1 ? last : FIRST_MS + ((last - FIRST_MS) * i) / (n - 1)));

/**
 * Kiedy zapala się okno każdej osoby. Trzy ostatnie domy czekają razem: albo zapalają się wszystkie, albo jeden zostaje ciemny.
 * Dzięki temu spokojna noc nie wskazuje nikogo, więc nie zdradza, że kogoś uratowano.
 */
export function lights(before: string[], out: string | null, seed: string): Record<string, number> {
  const safe = mix(before.filter((id) => id !== out), seed);
  const last = out ? 2 : 3;
  const early = safe.slice(0, -last);
  const times = spread(early.length, 1800);
  return Object.fromEntries([...early.map((id, i) => [id, times[i]]), ...safe.slice(-last).map((id) => [id, LAST_MS])]);
}

/** Głosy po jednym; ostatni dostaje osoba, która odpada. */
export function ballots(tally: Record<string, number>, out: string | null, seed: string): { id: string; at: number }[] {
  const votes = mix(Object.entries(tally).flatMap(([id, n]) => Array<string>(id === out ? n - 1 : n).fill(id)), seed);
  if (out) votes.push(out);
  // Przedostatnie głosy sypią się szybciej, a na rozstrzygający trzeba poczekać.
  const times = votes.length > 1 ? [...spread(votes.length - 1, 1700), LAST_MS] : spread(votes.length);
  return votes.map((id, i) => ({ id, at: times[i] }));
}

/** Ruch kamienicy w miejscu, od bruku: podskok, gdy coś ją spotkało, i osunięcie, gdy gaśnie. Kończy się zawsze w spoczynku. */
export function budge(house: Element | null, kind: "hop" | "slump", power = 1, delay = 0) {
  if (!house || calm() || document.hidden) return;
  const p = Math.min(power, 1.8);
  const frames = kind === "hop"
    ? [{ transform: "none" }, { transform: `scale(${1 + 0.09 * p}, ${1 - 0.1 * p})`, offset: 0.25 }, { transform: `translateY(${-5 * p}px) scale(${1 - 0.04 * p}, ${1 + 0.07 * p})`, offset: 0.55 }, { transform: "none" }]
    : [{ transform: "none" }, { transform: "scale(1.1, 0.8)", offset: 0.3 }, { transform: "scale(0.98, 1.03)", offset: 0.65 }, { transform: "none" }];
  house.animate(frames, { duration: kind === "hop" ? 260 : 420, delay, easing: "ease-out" });
}

/** Drgnięcie całej sceny, gdy pada imię: jedno, gasnące, 0,36 s. */
export function quake(scene: Element | null) {
  if (!scene || calm() || document.hidden) return;
  const steps = [0, 7, -6, 4, -3, 1.5, 0];
  scene.animate(steps.map((x, i) => ({ transform: `translate(${x}px, ${i % 2 ? x * 0.5 : x * -0.4}px)` })), { duration: 360, easing: "ease-out" });
}

export interface Show {
  key: string;
  view: View;
  entry: Entry;
  named: boolean;
}

/** Trwająca odsłona. Startuje w tym samym renderze, w którym przychodzi wynik, więc nic nie mignie przed nią. Przy ograniczonym ruchu zostaje sam dźwięk. */
export function useMafiaShow(view: View | null): Show | null {
  const [seen, setSeen] = useState(view);
  const [show, setShow] = useState<Show | null>(null);
  const [still, setStill] = useState<{ out: string | null } | null>(null);
  if (view !== seen) {
    setSeen(view);
    const entry = newEntry(seen, view);
    if (entry && calm()) setStill({ out: entry.out });
    else if (entry) setShow({ key: `${view!.nonce}:${view!.log.length}`, view: view!, entry, named: false });
  }
  useEffect(() => {
    if (still) play(still.out ? "out" : "safe");
  }, [still]);
  useEffect(() => {
    if (!show) return;
    const name = setTimeout(() => setShow((s) => s && { ...s, named: true }), NAME_MS);
    const end = setTimeout(() => setShow(null), END_MS);
    return () => {
      clearTimeout(name);
      clearTimeout(end);
    };
  }, [show?.key]);
  return view && show;
}
