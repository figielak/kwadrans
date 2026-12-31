import { kampusTour, type Move as KampusMove, type State as KampusState } from "./kampus-tour.ts";
import { labirynt, type Move as LabiryntMove, type State as LabiryntState } from "./labirynt.ts";
import { type Case, testLeaving } from "./leaveTable.ts";
import type { State as MemoryState } from "./memory.ts";
import { CARDS, type Move as PoprawkaMove, poprawka, type State as PoprawkaState, SUBJECTS } from "./poprawka.ts";

// Gry, w których rusza się po kolei. Zasady próby opisuje `leaveTable.ts`; bez `play` gra zegar.
const CASES: Case[] = [
  {
    id: "memory",
    mode: "mala",
    // Tura to dwa odkrycia: przy wyjściu po każdym ruchu wszyscy odchodziliby z jedną kartą i nikt nie zebrałby pary.
    pace: 2,
    // Druga osoba pamięta układ i zbiera pierwsze dwie pary, reszta odkrywa na chybił trafił.
    play: (s: MemoryState, p) => {
      if (!p.startsWith("p2") || s.owner.filter((o) => o === p).length >= 4) return null;
      const free = s.cards.map((_, i) => i).filter((i) => s.owner[i] === null && i !== s.first);
      return { card: s.first === null ? free[0] : free.find((i) => s.cards[i] === s.cards[s.first!]) };
    },
  },
  { id: "kropki-i-kreski", mode: "mala" },
  {
    id: "labirynt",
    mode: "szybki",
    play: (s: LabiryntState, p) => {
      const wall: LabiryntMove = { type: "wall", x: (s.walls.length * 2) % 6, y: 1 + (s.walls.length % 4), dir: "h" };
      return labirynt.validateMove(s, p, wall) ? wall : null;
    },
  },
  // Wyjście w swojej turze kończy ją, a zmiana osoby co ruch nie zostawiłaby nikomu trzech prób na szóstkę.
  { id: "chinczyk", mode: "klasyczny", pace: 5 },
  { id: "chinczyk", mode: "szybki", pace: 5 },
  {
    id: "kampus-tour",
    // Kupuje, co może, sprzedaje dopiero przy długu: na planszy są cudze pola i czynsze.
    play: (s: KampusState, p) => {
      const level = (s.levels[s.positions[p]] ?? 0) + 1;
      return [{ type: "buy" }, { type: "build", level }].find((move) => kampusTour.validateMove(s, p, move as KampusMove)) ?? null;
    },
  },
  {
    id: "poprawka",
    // Pierwsza karta, którą wolno zagrać, a bez takiej dobranie i koniec tury.
    play: (s: PoprawkaState, p) => {
      const stamp = { nonce: s.nonce, turn: s.turn };
      for (const card of s.hands[p]) {
        const subject = CARDS[card].subject ? undefined : SUBJECTS[card % 4];
        for (const target of [undefined, ...s.players]) {
          const move: PoprawkaMove = { type: "play", card, ...(subject && { subject }), ...(target && { target }), ...stamp };
          if (poprawka.validateMove(s, p, move)) return move;
        }
      }
      return { type: s.phase === "play" ? "draw" : "pass", ...stamp };
    },
  },
];

testLeaving(CASES);
