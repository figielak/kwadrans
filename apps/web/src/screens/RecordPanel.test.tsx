import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { RecordPanel } from "./Records.tsx";

// Records.tsx przez net.ts czyta `location` już przy imporcie; testy idą w node, więc dostaje namiastkę.
vi.hoisted(() => {
  Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "" } });
});

const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
const row = (nick: string, best: number) => ({ nick, best, tie: null, played: 1 });
const panel = (props: Partial<Parameters<typeof RecordPanel>[0]>) =>
  text(renderToStaticMarkup(<RecordPanel gameId="stoper" before={[row("Ola", 200)]} after={[row("Ola", 200), row("Ala", 300)]} nick="Ala" score={{ best: 300, tie: null }} {...props} />));

describe("21-03: panel rekordów nie powtarza wyniku partii", () => {
  test("pierwszy wynik: mój wiersz to „ten wynik”, nie druga kopia liczby z bohatera", () => {
    const html = panel({});
    expect(html).toContain("ten wynik");
    expect(html).not.toContain("300 ms");
    expect(html).toContain("200 ms");
  });

  test("partia gorsza od rekordu: mój wiersz pokazuje rekord", () => {
    const rows = [row("Ola", 200), row("Ala", 250)];
    const html = panel({ before: rows, after: rows });
    expect(html).toContain("250 ms");
    expect(html).not.toContain("ten wynik");
  });

  test("obserwator: liczby w wierszach", () => {
    const html = panel({ score: undefined });
    expect(html).toContain("300 ms");
    expect(html).not.toContain("ten wynik");
  });
});
