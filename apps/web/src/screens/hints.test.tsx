import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";

// net.ts czyta `location` już przy imporcie, a podpowiedzi siedzą w localStorage; testy idą w node, więc obie namiastki.
vi.hoisted(() => {
  const store = new Map<string, string>();
  Object.assign(globalThis, {
    location: { hostname: "localhost", origin: "http://localhost", search: "" },
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v), removeItem: (k: string) => store.delete(k), clear: () => store.clear() },
  });
});

const { finalSeen, hintOnce, keepFinal } = await import("../net.ts");
const { Home } = await import("./Home.tsx");
const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");

describe("21-06: podpowiedzi raz", () => {
  beforeEach(() => localStorage.clear());

  test("hintOnce: pierwszy raz true, potem false", () => {
    expect(hintOnce("nick")).toBe(true);
    expect(hintOnce("nick")).toBe(false);
    expect(hintOnce("inna")).toBe(true);
  });

  test("finał imprezy: raz na kod, pamięta trzy ostatnie", () => {
    expect(finalSeen("AAAA")).toBe(false);
    for (const code of ["AAAA", "AAAA", "BBBB", "CCCC"]) keepFinal(code);
    expect(["AAAA", "BBBB", "CCCC", "DDDD"].map(finalSeen)).toEqual([true, true, true, false]);
    keepFinal("DDDD");
    expect(finalSeen("AAAA")).toBe(false);
  });

  test("ekran główny gracza, który wraca, nie ma zdania z objaśnieniem", () => {
    localStorage.setItem("mg.nick", "Ala");
    const html = text(renderToStaticMarkup(<Home onRoom={() => {}} onParty={() => {}} />));
    expect(html).not.toContain("Grasz jako");
    expect(html).not.toContain("Kółko u góry");
  });

  test("zdanie po zapisie nicku stoi za flagą", async () => {
    const { readFileSync } = await import("node:fs");
    const home = readFileSync(new URL("./Home.tsx", import.meta.url), "utf8");
    expect(home).toMatch(/setNamed\(hintOnce\("nick"\)\)/);
  });
});

test("27-13: „Na ryby” stoi w „Sam” na ekranie głównym, a prototypowego adresu już nie ma", async () => {
  const { readFileSync } = await import("node:fs");
  const html = text(renderToStaticMarkup(<Home onRoom={() => {}} onParty={() => {}} />));
  expect(html.indexOf("Na ryby")).toBeGreaterThan(html.indexOf("Sam"));
  expect(readFileSync(new URL("../../../server/src/index.ts", import.meta.url), "utf8")).not.toContain("/dev/ryby");
});
