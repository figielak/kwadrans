import {
  createRng,
  GAMES,
  type LicytacjaMove,
  type LicytacjaView,
  type LobbyPlayer,
  type PodrobkaView,
  type SabotazMove,
  type SabotazView,
  type WyprawaMove,
  type WyprawaView,
} from "@kwadrans/games";
import { readFileSync } from "node:fs";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { LicytacjaBoard } from "./Licytacja.tsx";
import { outcome, PodrobkaBoard } from "./Podrobka.tsx";
import { SabotazBoard } from "./Sabotaz.tsx";
import { DecisionControls, WyprawaBoard } from "./Wyprawa.tsx";

// Gry naraz (22-07), wiersze spisu:
// - B01/B02 Sabotaż: czekający nie czyta, kto dokłada albo decyduje, ani „Teraz” na stosie (mówi to nagłówek); zdanie zostaje dla czytnika,
// - X01 Wyprawa: „Idę dalej” / „Wracam” od razu wysyła wybór, bez „Gotowe” i bez zdania o limicie,
// - X02 Wyprawa: podsumowanie wyprawy pokazuje tylko niezerowe zyski i straty,
// - X03 Wyprawa: kafel „Niesiesz” w jednej linii, duża liczba dopiero przy niesionym łupie,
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
const buttons = (markup: string) => markup.match(/<button[^>]*>.*?<\/button>/g) ?? [];
const buttonWith = (markup: string, label: string) => buttons(markup).find((b) => b.replace(/<[^>]*>/g, "").includes(label));
const noop = () => {};

/** Przyciski z drzewa elementów komponentu bez hooków, w kolejności występowania. */
function findButtons(node: ReactNode): ReactElement<{ onClick: () => void; children?: ReactNode }>[] {
  if (Array.isArray(node)) return node.flatMap(findButtons);
  if (!isValidElement<{ children?: ReactNode }>(node)) return [];
  const own = node.type === "button" ? [node as ReactElement<{ onClick: () => void; children?: ReactNode }>] : [];
  return [...own, ...findButtons(node.props.children)];
}

describe("Sabotaż (B01, B02)", () => {
  const game = GAMES.sabotaz;
  type S = unknown;
  const view = (s: S, me = "") => game.playerView(s, me) as SabotazView;
  const apply = (s: S, p: string, m: SabotazMove) => game.applyMove(s, p, m, createRng(1)) as S;
  const stamp = (s: S) => ({ nonce: view(s).nonce, round: view(s).round });
  const start = game.setup([A, B, C], createRng(1)) as S;
  const placing = view(start).players.reduce((acc, p) => apply(acc, p, { type: "place", kind: "safe", ...stamp(acc) }), start);
  const turn = (s: S) => view(s).turn!;
  const bidding = apply(placing, turn(placing), { type: "bid", amount: 1, ...stamp(placing), decision: view(placing).decision });
  const html = (s: S, me: string) =>
    renderToStaticMarkup(<SabotazBoard view={view(s, me)} me={me} players={PLAYERS} waitingFor={game.waitingFor(s)} onMove={noop} places={null} draft={{}} onDraft={noop} />);

  test("czekający przy dokładaniu nie widzi zdania o graczu z ruchem ani „Teraz”, czytnik dostaje zdanie", () => {
    const other = [A, B, C].find((p) => p !== turn(placing))!;
    const markup = html(placing, other);
    expect(text(markup)).not.toContain("dokłada albo otwiera licytację");
    expect(text(markup)).not.toMatch(/\bTeraz\b/);
    expect(markup).toMatch(/class="sr-only"[^>]*>[^<]*dokłada albo otwiera licytację/);
  });

  test("w licytacji czekający widzi deklarację, bez „Teraz decyduje”", () => {
    const other = [A, B, C].find((p) => p !== turn(bidding))!;
    const seen = text(html(bidding, other));
    expect(seen).toMatch(/Deklaracja\s*1/);
    expect(seen).not.toContain("Teraz decyduje");
  });
});

describe("Wyprawa (X01-X03)", () => {
  const game = GAMES.wyprawa;
  type S = unknown;
  const view = (s: S, me = "") => game.playerView(s, me) as WyprawaView;
  const apply = (s: S, p: string, m: WyprawaMove) => game.applyMove(s, p, m, createRng(1)) as S;
  const stamp = (s: S) => ({ nonce: view(s).nonce, expedition: view(s).expedition });
  const choose = (s: S, p: string, choice: "continue" | "return") => apply(s, p, { type: "choose", choice, ...stamp(s), reveal: view(s).reveal });
  const opened = (kind: "treasure" | "hazard") => {
    for (let seed = 1; seed < 500; seed++) {
      const s = game.setup([A, B, C], createRng(seed)) as S;
      if (view(s).trail[0].kind === kind) return s;
    }
    throw new Error("brak seeda");
  };
  const html = (s: S, me: string) =>
    renderToStaticMarkup(<WyprawaBoard view={view(s, me)} me={me} players={PLAYERS} waitingFor={game.waitingFor(s)} onMove={noop} places={null} />);

  test("X01: dotknięcie opcji od razu wysyła choose ze stemplem, bez „Gotowe” i zdania o limicie", () => {
    const s = opened("treasure");
    const onMove = vi.fn();
    const [go, back] = findButtons(DecisionControls({ view: view(s, A), me: A, waitingFor: game.waitingFor(s), color: "#3b9eff", onMove }));
    back.props.onClick();
    go.props.onClick();
    expect(onMove.mock.calls).toEqual([
      [{ type: "choose", choice: "return", ...stamp(s), reveal: 1 }],
      [{ type: "choose", choice: "continue", ...stamp(s), reveal: 1 }],
    ]);
    expect(game.validateMove(s, A, onMove.mock.calls[0][0])).toBe(true);
    const markup = html(s, A);
    expect(buttonWith(markup, "Gotowe")).toBeUndefined();
    expect(text(markup)).not.toContain("po czasie wracasz");
  });

  test("X02: podsumowanie wyprawy pokazuje tylko niezerowe zyski i straty", () => {
    const s = [A, B, C].reduce((acc, p) => choose(acc, p, "return"), opened("hazard"));
    expect(view(s).phase).toBe("summary");
    const seen = text(html(s, A));
    expect(seen).not.toMatch(/zdobyte \+0|utracone -0|utracone −0/);
  });

  test("X03: bez łupu kafel w jednej linii bez dużej liczby, z łupem „Niesiesz” duże w kolorze gracza", () => {
    const empty = opened("hazard");
    expect(view(empty, A).carried[A]).toBe(0);
    expect(html(empty, A)).not.toContain("text-4xl");
    expect(text(html(empty, A))).toMatch(/Niesiesz 0/);
    const full = opened("treasure");
    expect(view(full, A).carried[A]).toBeGreaterThan(0);
    expect(html(full, A)).toMatch(/<dt[^>]*>Niesiesz<\/dt><dd[^>]*text-4xl[^>]*color:#3b9eff/);
  });
});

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
