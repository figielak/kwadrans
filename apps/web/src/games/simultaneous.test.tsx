import {
  createRng,
  GAMES,
  type LicytacjaMove,
  type LicytacjaView,
  type LobbyPlayer,
  type PodrobkaView,
} from "@kwadrans/games";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { LicytacjaBoard } from "./Licytacja.tsx";
import { outcome, PodrobkaBoard } from "./Podrobka.tsx";

// Gry naraz (22-07), wiersze spisu:
// - P01 Podróbka: objaśnienia pisania tylko w pierwszej rundzie,
// - P02 Podróbka: w głosowaniu jedno zdanie, własna odpowiedź bez „Nie można głosować na siebie”,
// - P03 Podróbka: odsłona zaczyna się dużym tytułem („Podróbka złapana: X” / „Podróbka uciekła: X”), pod nim krótko głosy,
// - Z01 Licytacja: bez rzędu wyników pod nagrodą (wynik stoi przy kropkach nagłówka),
// - Z02 Licytacja: po wyborze w tacy samo „Zatwierdzone: 11”.

const [A, B, C, D] = ["p1", "p2", "p3", "p4"];
const lobby = (id: string, nick: string, color: string): LobbyPlayer => ({ id, nick, color, connected: true, ready: false });
const PLAYERS = [lobby(A, "Ania", "#3b9eff"), lobby(B, "Bartek", "#ffc53d"), lobby(C, "Celina", "#46a758"), lobby(D, "Darek", "#8e7cff")];
const NICK: Record<string, string> = { [A]: "Ania", [B]: "Bartek", [C]: "Celina", [D]: "Darek" };
const nick = (id: string) => NICK[id] ?? "?";
const text = (markup: string) => markup.replace(/<span class="sr-only">.*?<\/span>|<p[^>]*class="sr-only"[^>]*>.*?<\/p>/g, " ").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
const noop = () => {};

describe("Podróbka (P01-P03)", () => {
  const game = GAMES.podrobka;
  type S = unknown;
  const ids = [A, B, C, D];
  const view = (s: S, me = "") => game.playerView(s, me) as PodrobkaView;
  const apply = (s: S, p: string, m: unknown) => game.applyMove(s, p, m as never, createRng(1)) as S;
  const stamp = (s: S) => ({ nonce: view(s).nonce, round: view(s).round });
  const start = game.setup(ids, createRng(4)) as S;
  const written = (s: S) => ids.reduce((acc, p) => apply(acc, p, { type: "write", ...stamp(acc), answer: "jest", done: true }), s);
  const html = (s: S, me: string) =>
    renderToStaticMarkup(<PodrobkaBoard view={view(s, me)} me={me} players={PLAYERS} waitingFor={game.waitingFor(s)} onMove={noop} places={null} draft={{}} onDraft={noop} onText={noop} />);
  const impostor = (s: S) => (s as { deals: { impostor: string }[] }).deals[view(s).round].impostor;
  const vote = (s: S, votes: Record<string, string | null>) =>
    ids.reduce((acc, p) => apply(acc, p, { type: "vote", ...stamp(acc), target: votes[p] ?? null }), s);
  const second = (() => {
    const s = written(start);
    const imp = impostor(s);
    const voted = vote(s, Object.fromEntries(ids.map((p) => [p, p === imp ? ids.find((o) => o !== imp)! : imp])));
    return ids.reduce((acc, p) => apply(acc, p, { type: "next", ...stamp(acc) }), voted);
  })();

  test("P01: objaśnienia pisania tylko w pierwszej rundzie", () => {
    expect(view(start).round).toBe(0);
    expect(view(second).round).toBe(1);
    expect(view(second).phase).toBe("write");
    expect(text(html(start, A))).toContain("Jedna osoba dostała inne");
    expect(text(html(start, A))).toContain("Nie zdążysz?");
    expect(text(html(second, A))).not.toContain("Jedna osoba dostała inne");
    expect(text(html(second, A))).not.toContain("Nie zdążysz?");
  });

  test("P02: głosowanie ma jedno zdanie, własna odpowiedź bez podpisu", () => {
    const seen = text(html(written(start), A));
    expect(seen).not.toContain("W rozmowie broń odpowiedzi");
    expect(seen).not.toContain("Nie można głosować na siebie");
    expect(seen).toContain("Bez Gotowe po czasie nie ma głosu.");
  });

  test("P03: odsłona zaczyna się dużym tytułem, a głosy są pod nim", () => {
    const s = written(start);
    const imp = impostor(s);
    const caught = vote(s, Object.fromEntries(ids.map((p) => [p, p === imp ? ids.find((o) => o !== imp)! : imp])));
    const markup = html(caught, A);
    const title = markup.indexOf(`Podróbka złapana: ${nick(imp)}`);
    expect(title).toBeGreaterThan(-1);
    expect(title).toBeLessThan(markup.indexOf("Pytanie większości"));
    expect(markup).toMatch(/<p[^>]*text-xl[^>]*>Podróbka złapana/);
  });

  test("P03: outcome daje tytuł i krótkie głosy dla każdego rozstrzygnięcia", () => {
    const s = written(start);
    const imp = impostor(s);
    const [o0, o1, o2] = ids.filter((p) => p !== imp);
    const record = (votes: Record<string, string | null>) => view(vote(s, votes)).history[0];
    expect(outcome(record({ [imp]: o0, [o0]: imp, [o1]: imp, [o2]: imp }), nick)).toEqual({ title: `Podróbka złapana: ${nick(imp)}`, detail: "3 głosy." });
    expect(outcome(record({ [imp]: o0, [o0]: o1, [o1]: o0, [o2]: o0 }), nick)).toEqual({
      title: `Podróbka uciekła: ${nick(imp)}`,
      detail: `Najwięcej głosów: ${nick(o0)} (3 głosy).`,
    });
    expect(outcome(record({ [imp]: o0, [o0]: imp, [o1]: imp, [o2]: o0 }), nick).detail).toBe("Remis na prowadzeniu (2 głosy), bez dogrywki.");
    expect(outcome(record({ [imp]: null, [o0]: imp, [o1]: null, [o2]: null }), nick)).toEqual({
      title: `Podróbka uciekła: ${nick(imp)}`,
      detail: `Najwięcej 1 głos, do złapania trzeba 2. Wstrzymali się: ${[imp, o1, o2].map(nick).join(", ")}.`,
    });
    expect(outcome(record({ [imp]: null, [o0]: null, [o1]: null, [o2]: null }), nick)).toEqual({
      title: "Wszyscy wstrzymali głos",
      detail: `Podróbka: ${nick(imp)}. Nikt nie dostaje punktów.`,
    });
  });
});

describe("Licytacja (Z01, Z02)", () => {
  const game = GAMES.licytacja;
  type S = unknown;
  const view = (s: S, me = "") => game.playerView(s, me) as LicytacjaView;
  const s0 = game.setup([A, B, C], createRng(1)) as S;
  const played = game.applyMove(s0, A, { type: "play", card: 11, nonce: view(s0).nonce, round: view(s0).round } satisfies LicytacjaMove, createRng(1)) as S;
  const html = (s: S, me: string) =>
    renderToStaticMarkup(<LicytacjaBoard view={view(s, me)} me={me} players={PLAYERS} waitingFor={game.waitingFor(s)} onMove={noop} draft={{}} onDraft={noop} />);

  test("Z01: bez rzędu wyników graczy pod nagrodą, wynik stoi przy kropkach nagłówka", () => {
    expect(html(s0, A)).not.toMatch(/<li[^>]*data-player=/);
    const screen = readFileSync(new URL("../screens/Game.tsx", import.meta.url), "utf8");
    expect(screen).toMatch(/const SCORE_ON_DOTS = new Set\(\[[^\]]*"licytacja"/);
  });

  test("Z02: po wyborze w tacy samo „Zatwierdzone: 11”", () => {
    const seen = text(html(played, A));
    expect(seen).toMatch(/Zatwierdzone: 11/);
    expect(seen).not.toContain("Czekasz na pozostałych");
  });

  test("kropki nagłówka pokazują ujemny wynik z typograficznym minusem", () => {
    const ui = readFileSync(new URL("../screens/ui.tsx", import.meta.url), "utf8");
    expect(ui).toMatch(/d\.score < 0 \? `−\$\{-d\.score\}` : d\.score/);
  });
});
