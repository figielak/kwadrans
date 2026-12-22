import { CloseCode } from "@colyseus/sdk";
import type { RoomView } from "@kwadrans/games";
import { plural } from "./format.ts";

type Evening = RoomView["evening"];

/** Podsumowanie tylko po własnym wyjściu z pokoju (nie po zerwanym połączeniu), po co najmniej dwóch partiach i nie w pokoju solo. */
export function shouldSummarize(room: Pick<RoomView, "solo" | "evening"> | null, code: number): boolean {
  return !!room && !room.solo && room.evening.games >= 2 && code === CloseCode.CONSENTED;
}

/** Osoby z największą liczbą punktów; remis daje kilka. */
export function champions(evening: Evening) {
  const best = Math.max(0, ...evening.table.map((row) => row.points));
  return evening.table.filter((row) => row.points === best);
}

/** „2 gry”, „5 gier”, „22 gry”: odmiana liczebnika. */
export function gamesWord(n: number): string {
  const few = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14);
  return `${n} ${few ? "gry" : "gier"}`;
}

const joinNicks = (nicks: string[]) => (nicks.length > 1 ? `${nicks.slice(0, -1).join(", ")} i ${nicks.at(-1)}` : nicks[0]);

/** Krótki tekst do udostępnienia: bez kodu pokoju (pokój się kończy), bez grafiki. */
export function shareText(evening: Evening): string {
  const top = champions(evening);
  const lines = [`Wieczór w Kwadransie: ${gamesWord(evening.games)}.`];
  if (top.length === 1) lines.push(`Mistrz: ${top[0].nick} (${top[0].points} pkt)`);
  else if (top.length > 1) lines.push(`Remis na szczycie: ${joinNicks(top.map((row) => row.nick))} (${top[0].points} pkt)`);
  for (const { title, nick, detail } of evening.titles) lines.push(`${title}: ${nick} (${detail})`);
  lines.push("games.figielak.dev");
  return lines.join("\n");
}

/** Najciekawszy wyczyn najpierw: odrobiona strata, potem seria, na końcu liczba zwycięstw (mistrz i tak ma ich zwykle najwięcej). */
const FEATS: { title: string; line: (detail: string) => string }[] = [
  { title: "Największy powrót", line: (d) => `Strata ${d} odrobiona` },
  { title: "Najlepsza seria", line: (d) => `${plural(parseInt(d), "raz", "razy", "razy")} z rzędu na 1. miejscu` },
  { title: "Najwięcej zwycięstw", line: (d) => plural(parseInt(d), "samodzielna wygrana", "samodzielne wygrane", "samodzielnych wygranych") },
];
/** Seria z jednej partii to żadna seria: nie może stać na czele bloku przed wygranymi. */
const rank = (t: { title: string; detail: string }) => (t.title === "Najlepsza seria" && t.detail === "1" ? FEATS.length : FEATS.findIndex((f) => f.title === t.title));

/** Tytuły wieczoru po osobie (L-66): każda ma jeden blok z najciekawszym wyczynem na czele, a resztę krótko pod nim. */
export function titleBlocks(evening: Evening) {
  const byNick = new Map<string, Evening["titles"]>();
  for (const t of evening.titles) byNick.set(t.nick, [...(byNick.get(t.nick) ?? []), t]);
  return [...byNick].map(([nick, titles]) => {
    const [top, ...rest] = [...titles].sort((a, b) => rank(a) - rank(b));
    return { nick, title: top.title, feat: FEATS.find((f) => f.title === top.title)?.line(top.detail) ?? top.detail, rest };
  });
}

/** Najwięcej osób na podium: przy 360 px słupek ma jeszcze 48 px, więcej osób dostaje listę wierszy (L-65). */
export const PODIUM_MAX = 6;
const STEP_MS = 120;
/** Odsłona od ostatniego miejsca: opóźnienie słupka w ms; remis rusza razem, a szczyt jako ostatni. */
export function podiumDelays(points: number[]): number[] {
  const steps = [...new Set(points)].sort((a, b) => a - b);
  return points.map((p) => steps.indexOf(p) * STEP_MS);
}
