import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const source = readFileSync(new URL("./Sloik.tsx", import.meta.url), "utf8");
const play = source.slice(source.indexOf("function Play("), source.indexOf("export function Sloik("));

test("cudzy wynik nie zaczyna słoika od nowa: pętla gry rusza raz, a kolejka jest z początku próby", () => {
  expect(play).toContain("useState(received)");
  // Tablica zależności pętli gry; `queue` z widoku ma nową tożsamość po każdej wiadomości.
  expect(play.match(/useEffect\(/g)).toHaveLength(1);
  expect(play).toMatch(/onRound\?\.\(null\);\s*\};\s*\}, \[\]\);/);
});
