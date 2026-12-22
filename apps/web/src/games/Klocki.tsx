import { KLOCKI_WOOD } from "./colors.ts";

const PREVIEW_ROWS = ["....", ".#..", "###.", "##.#"];

/** Podgląd na ekranie instrukcji: plansza, na której brakuje jednego pola do pełnego rzędu. */
export function Preview() {
  return (
    <span className="grid grid-cols-4 gap-1">
      {[...PREVIEW_ROWS.join("")].map((c, i) => (
        <span key={i} className="size-6 rounded-sm bg-raised" style={c === "#" ? { backgroundColor: KLOCKI_WOOD } : undefined} />
      ))}
    </span>
  );
}
