import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";

// 35-08: impreza na ekranie głównym. Kod sprawdza się najpierw jako kod imprezy, dopiero potem jako kod pokoju.
vi.hoisted(() => {
  Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "", hash: "" } });
});
const { Home } = await import("./Home.tsx");
const { placeOf } = await import("../party.ts");

test("„Zrób imprezę” stoi w tacy z obrysem, a wypełniony przycisk zostaje jeden", () => {
  const html = renderToStaticMarkup(<Home onRoom={() => {}} onParty={() => {}} />);
  const tray = html.slice(html.indexOf('class="tray'));
  const button = /<button[^>]*>(?:(?!<\/button>).)*Zrób imprezę/s.exec(tray)![0];
  expect(button.slice(button.lastIndexOf("<button"))).toContain("btn-ghost");
  expect(tray.slice(0, tray.indexOf("<dialog") < 0 ? undefined : tray.indexOf("<dialog")).match(/btn-primary/g)).toHaveLength(1);
});

test("placeOf: impreza, moja skończona impreza, cudza skończona, pokój i brak odpowiedzi", () => {
  const live = { status: 200, ended: false };
  expect(placeOf(live, false)).toBe("party");
  expect(placeOf({ status: 200, ended: true }, true)).toBe("mine");
  expect(placeOf({ status: 200, ended: true }, false)).toBe("ended");
  expect(placeOf({ status: 404, ended: false }, false)).toBe("room");
  // Limit prób dotyczy imprez, więc nie może zamknąć drogi do pokoju.
  expect(placeOf({ status: 429, ended: false }, false)).toBe("room");
  expect(placeOf({ status: 0, ended: false }, false)).toBe("silent");
  expect(placeOf({ status: 502, ended: false }, false)).toBe("silent");
});

test("zajęty nick wraca do pola nicku, a kod zostaje", () => {
  const home = readFileSync(new URL("./Home.tsx", import.meta.url), "utf8");
  expect(home).toMatch(/refusal === "nick"[\s\S]{0,300}setWanted\(/);
});
