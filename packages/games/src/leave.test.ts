import type { State as KalamburyState } from "./kalambury.ts";
import { type Any, type Case, testLeaving } from "./leaveTable.ts";
import type { State as PanstwaState } from "./panstwa-miasta.ts";
import type { State as PodrobkaState } from "./podrobka.ts";
import { CUP_ID } from "./turniej.ts";

// Gry, w których w jednej fazie działa kilka osób. Zasady próby opisuje `leaveTable.ts`.
const stamp = ({ nonce, round }: Any) => ({ nonce, round });
const CASES: Case[] = [
  ...[undefined, CUP_ID].flatMap((mode): Case[] => [
    { id: "kapsle", mode, play: (s, p) => (s.phase === "aim" ? { type: "shoot", angle: (s.players.indexOf(p) * 90 + 200) % 360, power: 60, ...stamp(s) } : null) },
    { id: "minigolf", mode, play: (s, p) => (s.phase === "play" ? { type: "stroke", angle: 2700, power: 40, tick: 0, stroke: s.balls[p].strokes + 1, nonce: s.nonce, hole: s.hole } : null) },
    { id: "wyscig-kurczakow", mode, play: (s) => (s.phase === "run" ? { type: "result", input: [30, 60], nonce: s.nonce, heat: s.heat } : null) },
  ]),
  {
    id: "podrobka",
    endsAtTwo: true,
    play: (s: PodrobkaState, p) => {
      if (s.phase === "write") return { type: "write", answer: `odp ${p.slice(0, 2)}`, done: true, ...stamp(s) };
      const target = s.players.find((q) => q !== p && !s.out?.includes(q));
      return s.phase === "vote" ? { type: "vote", target, ...stamp(s) } : null;
    },
  },
  {
    id: "panstwa-miasta",
    play: (s: PanstwaState, p) => {
      if (s.phase === "write") return { type: "write", answers: Array.from({ length: 6 }, (_, i) => `${s.letters[s.round]}${i % 2 ? "" : p.slice(0, 2)}`), done: true };
      const player = s.players.find((q) => q !== p)!;
      return s.phase === "vote" ? { type: "vote", rejected: [{ player, category: 0 }] } : { type: "next" };
    },
  },
  ...["krotka", "dluga"].map((mode): Case => ({
    id: "kalambury",
    mode,
    play: (s: KalamburyState, p) => {
      if (s.phase === "choose") return { type: "choose", index: 1 };
      if (s.phase === "draw") return s.half === 0 ? null : p.startsWith("p2") ? { type: "guess", text: s.word } : { type: "pass" };
      return { type: "next" };
    },
  })),
  { id: "anonimowe-wyznania", endsAtTwo: true, play: (s, p) => (s.phase === "vote" ? { type: "vote", round: s.round, yes: p.startsWith("p2"), guess: 1 } : null) },
  { id: "ranking-znajomych", play: (s, p) => (s.phase === "vote" ? { type: "vote", round: s.round, order: [p, ...s.players.filter((q: string) => q !== p)].slice(0, 3) } : null) },
  // Karty wybiera zegar; „Dalej” dają obecni.
  { id: "licytacja" },
];

testLeaving(CASES);
