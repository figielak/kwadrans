import type { MemberId } from "@kwadrans/games";
import { createContext } from "react";
import type { HallAnswer } from "./party.ts";

/** Stół imprezy oczami ekranów pokoju; null w zwykłym pokoju. Podaje go `App.tsx`, żeby nie przeciągać go przez propsy każdego ekranu. */
export interface PartyTable {
  /** Kod imprezy, nie stołu: tylko ten podaje się gościom. */
  code: string;
  /** Kto jest na sali, do listy zaproszeń. */
  ask: () => Promise<HallAnswer>;
  invite: (member: MemberId) => Promise<void>;
}
export const PartyTableContext = createContext<PartyTable | null>(null);
