import type { TajniacyCard as Card, TajniacyTeam as Team } from "@kwadrans/games";
import { Skull } from "@phosphor-icons/react";
import type { CSSProperties } from "react";
import { TAJNIACY_COVERS as covers } from "./colors.ts";

/** Znak rodzaju karty: zawsze obok koloru, żeby klucz był czytelny bez rozróżniania barw. */
export const MARKS = { red: "▲", blue: "●", neutral: "◆", assassin: "×" };
/** Kolor karty agenta dla klas `.spy-cover` i `.spy-key`. */
export const spy = (kind: Card) => ({ "--spy": covers[kind] }) as CSSProperties;

/**
 * Popiersie postaci. Drużyny różni sylwetka, nie tylko kolor: czerwony agent ma kapelusz z rondem, niebieska agentka szeroki kapelusz i włosy do ramion, przechodzień nie ma nakrycia głowy.
 * Kształt bierze `currentColor`, a wycięcia (okulary, klapy płaszcza) kolor `cut`.
 */
export function Figure({ kind, cut, className = "" }: { kind: Team | "neutral"; cut: string; className?: string }) {
  return (
    <svg viewBox="0 0 48 36" className={className} fill="currentColor" preserveAspectRatio="xMidYMax meet" aria-hidden>
      <path d="M5 36 C6 28 13 25.5 24 25.5 C35 25.5 42 28 43 36 Z" />
      {kind === "blue" && <path d="M14.5 13 H33.5 C35 20 35 24 33 27 H15 C13 24 13 20 14.5 13 Z" />}
      <path stroke={kind === "blue" ? cut : "none"} strokeWidth="1.3" d="M17.2 13 H30.8 V18 C30.8 23 28 26.5 24 26.5 C20 26.5 17.2 23 17.2 18 Z" />
      {kind === "red" && <path d="M15.5 11 L17.2 4.4 C18.4 1.6 21.6 2.4 24 3.6 C26.4 2.4 29.6 1.6 30.8 4.4 L32.5 11 C38 11.4 40.5 12.4 40.5 13.4 C40.5 15.2 33 15.8 24 15.8 C15 15.8 7.5 15.2 7.5 13.4 C7.5 12.4 10 11.4 15.5 11 Z" />}
      {kind === "blue" && <path stroke={cut} strokeWidth="1" d="M16 11.5 C16 5 19 2.6 24 2.6 C29 2.6 32 5 32 11.5 C39 12.4 42.5 14.6 41 16 C39 17.2 32 14.6 24 14.6 C16 14.6 9 17.2 7 16 C5.5 14.6 9 12.4 16 11.5 Z" />}
      {kind === "neutral" && <path d="M16.4 15 C15.4 7.6 19 4.6 24.4 4.6 C29.8 4.6 32.8 8 31.6 15 C29 13.6 27.6 12 26.6 10.6 C24 13.2 20 14.4 16.4 15 Z" />}
      {kind === "neutral" ? (
        <g fill={cut}><circle cx="21" cy="17.6" r="1.1" /><circle cx="27" cy="17.6" r="1.1" /></g>
      ) : (
        <path fill={cut} d="M18.4 17.2 H23.2 V18.6 C23.2 20.2 18.4 20.2 18.4 18.2 Z M24.8 17.2 H29.6 V18.2 C29.6 20.2 24.8 20.2 24.8 18.6 Z M22.8 17.2 H25.2 V18 H22.8 Z" />
      )}
      <path fill={cut} d="M20.4 27.6 L24 32.4 L27.6 27.6 L26.2 27 L24 29.8 L21.8 27 Z" />
    </svg>
  );
}

/** Karta agenta: przykrywa odkryte hasło. Słowo zostaje na dole, bo wraca się do niego w rozmowie. */
export function CoverCard({ kind, word, size, className = "", style }: { kind: Card; word: string; size: string; className?: string; style?: CSSProperties }) {
  return (
    <span className={`spy-cover flex flex-col overflow-hidden ${className}`} style={{ ...spy(kind), ...style }}>
      <span className="spy-figure relative flex min-h-0 flex-1 items-end justify-center" aria-hidden>
        {kind === "assassin" ? <Skull weight="fill" className="h-full w-auto py-0.5" /> : <Figure kind={kind} cut={covers[kind]} className="h-full w-full" />}
        <span className="absolute top-1 left-1.5 text-[8px] leading-none">{kind !== "assassin" && MARKS[kind]}</span>
      </span>
      <span className={`shrink-0 pt-px pb-1 text-center leading-none font-bold ${size}`}>{word}</span>
    </span>
  );
}
