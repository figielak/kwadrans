import { createRng, tajnaMisja as rules } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { MissionScreen } from "./TajnaMisja.tsx";

vi.mock("../net.ts", () => ({ missionRequest: vi.fn() }));

function game() {
  const rng = createRng(1);
  let state = rules.open("abc", { id: 1, nick: "Ala" }, 0);
  for (const id of [2, 3, 4, 5]) state = rules.join(state, { id, nick: "Agent " + id }, rng, 0) as rules.State;
  return rules.start(state, 1, false, rng, 1) as rules.State;
}
const show = (state: rules.State, id: number) => renderToStaticMarkup(
  <MissionScreen game={rules.view(state, id)} busy={false} send={() => {}} onBack={() => {}} />,
);

test("własne zadanie jest zakryte, prośbę widzi wyłącznie świadek", () => {
  const state = game();
  const text = state.players[0].missions[0].text;
  expect(show(state, 1)).toContain("Przytrzymaj");
  expect(show(state, 1)).not.toContain(text);
  const next = rules.report(state, 1, { witness: 2, mission: 0 }) as rules.State;
  expect(show(next, 2)).toContain(text);
  expect(show(next, 3)).not.toContain(text);
  expect(show(next, 1)).toContain("Czeka na świadka");
});

test("tylko demaskujący dostaje wybór, a finał odkrywa zadania uczestnikom", () => {
  const first = rules.probe(game(), 1, 2) as rules.State;
  for (const text of first.players[1].missions[0].options) {
    expect(show(first, 1)).toContain(text);
    expect(show(first, 3)).not.toContain(text);
  }
  const next = rules.accuse(first, 1, { attempt: 0, pick: 0 }) as rules.State;
  const last = rules.report(next, 3, { witness: 4, mission: 0 }) as rules.State;
  const end = rules.finish(last, 2);
  const text = first.players[2].missions[0].text;
  expect(show(end, 1)).toContain(text);
  expect(show(end, 6)).not.toContain(text);
});
