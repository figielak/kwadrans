import { createRng, LOOK_PARTS, wyznania, type WyznaniaView } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Stage } from "./CzolkoPostac.tsx";
import { Wyznania } from "./Glosowanie.tsx";
import { Spy } from "./PodPrzykrywkaPostac.tsx";

// 45-07, 45-08: własna postać nie może zdradzić roli ani autora odpowiedzi.
const LOOKS = LOOK_PARTS[0].options.map((_, hair) => `${hair}4331${hair % 4}364`);
const spy = (look: string, over: Partial<Parameters<typeof Spy>[0]> = {}) => renderToStaticMarkup(<Spy look={look} color="#3b9eff" {...over} />);
const change = (look: string, at: number, to: string) => look.slice(0, at) + to + look.slice(at + 1);
const HAT = 6;
const GLASSES = 7;

describe("przebranie w Pod przykrywką", () => {
  it.each([undefined, "majority", "agent", "blank"] as const)("strona %s: własna czapka i okulary nigdy nie są widoczne", (side) => {
    for (const look of LOOKS) {
      const plain = spy(change(change(look, HAT, "0"), GLASSES, "0"), { side });
      expect(spy(look, { side })).toBe(plain);
    }
  });
  it("w trakcie partii oczy zasłaniają te same okulary, więc wybrane oczy nic nie mówią", () => {
    expect(spy("400000000")).toBe(spy("430000000"));
  });
  it("po odsłonie większość, agent i Pusty różnią się także przy tej samej postaci", () => {
    for (const look of LOOKS) expect(new Set((["majority", "agent", "blank"] as const).map((side) => spy(look, { side }))).size).toBe(3);
  });
});

it("odsłona Anonimowych wyznań wygląda tak samo przy każdej postaci", () => {
  let state = wyznania.setup(["a", "b", "c"], createRng(1));
  for (const id of ["a", "b", "c"]) state = wyznania.applyMove(state, id, { type: "submit", answer: id === "a", guess: 1 } as never, createRng(2));
  expect(state.phase).toBe("reveal");
  const draw = (look: (id: string) => string) =>
    renderToStaticMarkup(<Wyznania view={wyznania.playerView(state, "b") as WyznaniaView} me="b" nick={(id) => id} color={() => "#3b9eff"} look={look} waiting={[]} canMove={false} onMove={() => {}} />);
  expect(draw(() => LOOKS[1])).toBe(draw((id) => LOOKS[5 + "abc".indexOf(id)]));
});

it("w Czółku karta stoi na czole każdej postaci, a własna czapka jej nie zasłania", () => {
  const draw = (look: string) => renderToStaticMarkup(<Stage look={look} color="#3b9eff" mood="think" deck="ogolne" className="">hasło</Stage>);
  for (const look of LOOKS) expect(draw(look)).toBe(draw(change(change(look, HAT, "0"), GLASSES, "0")));
});
