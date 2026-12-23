import { type ComponentProps, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { Intro, IntroContext } from "./ui.tsx";

vi.hoisted(() => {
  Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "" } });
});

type Room = NonNullable<ComponentProps<typeof IntroContext.Provider>["value"]>;
const OLA = { id: "b", nick: "Ola", color: "#3d9bff", began: true };

/** Ekran instrukcji zamontowany, gdy partia już trwa: tak wygląda odświeżenie strony. */
const refreshed = (others: Room["others"], seated = true): ReactNode => (
  <IntroContext.Provider
    value={{
      game: { view: {}, waitingFor: ["a"], msLeft: 40_000, intro: false, countdown: false, skipIntro: false, began: ["a", ...others.map((o) => o.id)], live: {}, result: null, places: null } as Room["game"],
      seated,
      me: "a",
      myNick: "Ala",
      myColor: "#f5b400",
      others,
      begin: () => {},
    }}
  >
    <Intro time="Do minuty" task="Dotknij" score="Czas" preview={null} onStart={() => {}} />
  </IntroContext.Provider>
);

test.each([["solo", []], ["w pokoju", [OLA]]])("odświeżenie w trakcie mini-gry %s: jest „Start”, nie ma czekania na innych", (_, others) => {
  const html = renderToStaticMarkup(refreshed(others));
  expect(html).toMatch(/<button[^>]*>Start<\/button>/);
  expect(html).not.toContain("Czekamy na pozostałych");
});
