import { createRng, GAMES, type LobbyPlayer, POPRAWKA_CARDS, POPRAWKA_SUBJECTS, poprawkaArrange, type PoprawkaMove, type PoprawkaState, type PoprawkaSubject, type PoprawkaSymbol, type PoprawkaView } from "@kwadrans/games";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { funnyFrom } from "../moments.ts";
import { decisionKey } from "../vibrate.ts";
import { Actions, cardName, currentDraft, type Draft, draftKey, eventText, HandControls, harmKey, hint, options, playMove, PoprawkaBoard, SUBJECT } from "./Poprawka.tsx";

// Testy ekranu na prawdziwych widokach z playerView po legalnych ruchach:
// - szkic żyje w kluczu nonce/tura/faza, karta spoza ręki i karta, która nie pasuje, nie dają ruchu,
// - karta bez przedmiotu pyta o przedmiot, Przepisywanie potem o osobę z mniejszą liczbą kart; bez wyboru nic nie wychodzi, a krok wstecz jest zawsze,
// - każdy ruch złożony przez ekran przechodzi validateMove,
// - po dobraniu dobrana karta unosi się sama, jest „Zostaw”; ręka 18 kart ma 18 pól,
// - zdarzenie jednym zdaniem bez form rodzajowych, szkoda od rywala raz, obserwator bez ręki i akcji, koniec z rękami wszystkich.

const [A, B, C, D] = ["p1", "p2", "p3", "p4"];
const game = GAMES.poprawka;
const NICK: Record<string, string> = { [A]: "Ania", [B]: "Bartek", [C]: "Celina", [D]: "Darek" };
const COLORS = ["#3b9eff", "#ffc53d", "#46a758", "#8e7cff"];
const PLAYERS: LobbyPlayer[] = Object.entries(NICK).map(([id, nick], i) => ({ id, nick, color: COLORS[i], connected: true, ready: false }));
const nick = (id: string) => NICK[id] ?? "?";
type S = PoprawkaState;

const card = (symbol: PoprawkaSymbol, subject: PoprawkaSubject | null = null, copy = 0) => POPRAWKA_CARDS.flatMap((c, id) => (c.symbol === symbol && c.subject === subject ? [id] : []))[copy];
/** Oceny z Polskiego i Chemii bez piątek: do piątki z Matmy nie pasują. */
const FILL = POPRAWKA_CARDS.flatMap((c, id) => ((c.subject === "polski" || c.subject === "chemia") && /^[234]/.test(c.symbol) ? [id] : []));
const fill = (n: number, from = 0) => FILL.slice(from, from + n);
const table = (hands: Record<string, number[]>, over = {}) => poprawkaArrange(game.setup(Object.keys(hands), createRng(1)) as S, { hands, top: card("5", "matma"), ...over });
const view = (s: S, me = "") => game.playerView(s, me) as PoprawkaView;
const apply = (s: S, player: string, move: PoprawkaMove): S => {
  expect(game.validateMove(s, player, move), JSON.stringify(move)).toBe(true);
  return game.applyMove(s, player, move, createRng(1));
};
const stamp = (s: S) => ({ nonce: s.nonce, turn: s.turn });
const play = (s: S, id: number, more = {}) => apply(s, s.current, { type: "play", card: id, ...more, ...stamp(s) });
const draw = (s: S) => apply(s, s.current, { type: "draw", ...stamp(s) });
const board = (s: S, me: string, draft: Draft = {}) => renderToStaticMarkup(<PoprawkaBoard view={view(s, me)} me={me} players={PLAYERS} onMove={vi.fn()} draft={draft} onDraft={vi.fn()} />);

/** Przyciski z drzewa React bez DOM: etykieta i dotknięcie. */
type Button = { label: string; disabled: boolean; click: () => void };
function buttons(node: unknown): Button[] {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap(buttons);
  const el = node as { type?: unknown; props?: Record<string, unknown> };
  if (el.type === "button") return [{ label: String(el.props!["aria-label"] ?? text(el.props!.children)), disabled: !!el.props!.disabled, click: el.props!.onClick as () => void }];
  if (typeof el.type === "function") return buttons((el.type as (p: unknown) => unknown)(el.props));
  return buttons(el.props?.children);
}
function text(node: unknown): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(text).join("");
  return node && typeof node === "object" ? text((node as { props?: { children?: unknown } }).props?.children) : "";
}
function actions(s: S, me: string, draft: Draft = {}) {
  const onMove = vi.fn();
  const onDraft = vi.fn();
  const list = buttons(Actions({ view: view(s, me), me, players: PLAYERS, draft, onDraft, onMove }));
  const press = (label: RegExp) => {
    const found = list.find((b) => label.test(b.label));
    expect(found, `${label} w: ${list.map((b) => b.label)}`).toBeDefined();
    expect(found!.disabled).toBe(false);
    found!.click();
  };
  return { list, labels: list.map((b) => b.label), press, onMove, onDraft };
}

describe("szkic i zwykła karta", () => {
  const fit = card("2", "matma");
  const s = table({ [A]: [fit, ...fill(2)], [B]: fill(3, 2) });

  test("bez wyboru jest „Dobierz”, a „Zagraj” czeka; po wyborze ruch ma stempel", () => {
    const empty = actions(s, A);
    expect(empty.list).toMatchObject([{ label: "Dobierz", disabled: false }, { label: "Zagraj", disabled: true }]);
    empty.press(/Dobierz/);
    expect(empty.onMove).toHaveBeenCalledWith({ type: "draw", ...stamp(s) });
    const picked = actions(s, A, { card: fit });
    picked.press(/Zagraj/);
    expect(picked.onMove).toHaveBeenCalledWith({ type: "play", card: fit, ...stamp(s) });
  });

  test("karta spoza ręki i karta, która nie pasuje, nie dają ruchu", () => {
    expect(playMove(view(s, A), A, { card: fill(1)[0] })).toBeNull();
    expect(playMove(view(s, A), A, { card: card("2", "matma", 1) })).toBeNull();
    expect(playMove(view(s, B), B, { card: fill(1, 2)[0] })).toBeNull();
  });

  test("nowa tura, dobranie i rewanż kasują szkic", () => {
    const stored = { key: draftKey(view(s, A)), draft: { card: fit } };
    expect(currentDraft(stored, view(s, A))).toEqual({ card: fit });
    expect(currentDraft(stored, view(draw(s), A))).toEqual({});
    expect(currentDraft(stored, view(play(s, fit), A))).toEqual({});
    expect(currentDraft(stored, { ...view(s, A), nonce: 1 })).toEqual({});
  });

  test("poza turą przyciski stoją nieaktywne, żeby ręka nie skakała", () => {
    expect(actions(s, B).list.every((b) => b.disabled)).toBe(true);
  });
});

describe("dobranie i dodatkowe zagranie", () => {
  test("pasująca dobrana karta unosi się sama, reszta ręki nie gra", () => {
    const drawn = card("3", "matma");
    const s = draw(table({ [A]: [card("2", "matma"), ...fill(2)], [B]: fill(3, 2) }, { deck: [drawn, ...fill(3, 8)] }));
    expect(options(view(s, A), A, {})).toMatchObject({ card: drawn, fitting: [drawn] });
    const bar = actions(s, A);
    expect(bar.labels).toEqual(["Zostaw", "Zagraj"]);
    bar.press(/Zagraj/);
    apply(s, A, bar.onMove.mock.calls[0][0]);
    bar.press(/Zostaw/);
    apply(s, A, bar.onMove.mock.calls[1][0]);
  });

  test("dobrana karta nie pasuje: zostaje tylko „Zostaw”", () => {
    const s = draw(table({ [A]: fill(2), [B]: fill(3, 2) }, { deck: fill(3, 8) }));
    const bar = actions(s, A);
    expect(bar.list.map((b) => b.disabled)).toEqual([false, true]);
    expect(hint(view(s, A), A, {}, nick)).toBe("Dobrana karta nie pasuje");
  });

  test("dobrana karta bez przedmiotu: przedmiot albo „Zostaw”", () => {
    const s = draw(table({ [A]: fill(2), [B]: fill(3, 2) }, { deck: [card("sesja"), ...fill(3, 8)] }));
    const bar = actions(s, A);
    expect(bar.labels).toEqual(["Zostaw", "Matma", "Fizyka", "Chemia", "Polski"]);
    bar.press(/Chemia/);
    expect(apply(s, A, bar.onMove.mock.calls[0][0]).subject).toBe("chemia");
  });

  test("po Terminie zerowym: druga karta albo „Koniec tury”; pełna ręka nie obiecuje dobrania", () => {
    const termin = card("termin", "matma");
    const extra = play(table({ [A]: [termin, card("2", "matma"), ...fill(2)], [B]: fill(3, 2) }), termin);
    const bar = actions(extra, A);
    expect(bar.labels).toEqual(["Koniec tury", "Zagraj"]);
    bar.press(/Koniec tury/);
    apply(extra, A, bar.onMove.mock.calls[0][0]);
    const full = table({ [A]: fill(18), [B]: fill(2, 18) });
    expect(actions(full, A).labels[0]).toBe("Koniec tury");
    expect(hint(view(full, A), A, {}, nick)).toBe("Nic nie pasuje, a ręka jest pełna");
    expect(hint(view(table({ [A]: [card("2", "matma"), ...fill(17)], [B]: fill(2, 17) }), A), A, {}, nick)).toBe("Wybierz kartę albo zakończ turę");
  });
});

describe("wybór przedmiotu i osoby", () => {
  test.each(["warunek", "sesja"] as const)("%s: bez przedmiotu nic nie wychodzi, przedmiot od razu zagrywa, powrót kasuje wybór", (symbol) => {
    const id = card(symbol);
    const s = table({ [A]: [id, ...fill(3)], [B]: fill(2, 3), [C]: fill(4, 5) });
    expect(playMove(view(s, A), A, { card: id })).toBeNull();
    const bar = actions(s, A, { card: id });
    expect(bar.labels).toEqual(["Wróć do ręki", ...POPRAWKA_SUBJECTS.map((x) => SUBJECT[x].name)]);
    bar.press(/Wróć/);
    expect(bar.onDraft).toHaveBeenCalledWith({});
    expect(bar.onMove).not.toHaveBeenCalled();
    bar.press(/Fizyka/);
    expect(apply(s, A, bar.onMove.mock.calls[0][0]).subject).toBe("fizyka");
  });

  test("Przepisywanie: przedmiot, potem tylko osoby z mniejszą liczbą kart, z krokiem wstecz", () => {
    const id = card("przepisywanie");
    const s = table({ [A]: [id, ...fill(3)], [B]: fill(3, 3), [C]: fill(2, 6), [D]: fill(1, 8) });
    const first = actions(s, A, { card: id });
    first.press(/Polski/);
    expect(first.onMove).not.toHaveBeenCalled();
    expect(first.onDraft).toHaveBeenCalledWith({ card: id, subject: "polski" });
    const draft = { card: id, subject: "polski" as const };
    expect(playMove(view(s, A), A, draft)).toBeNull();
    expect(playMove(view(s, A), A, draft, B)).toBeNull();
    const second = actions(s, A, draft);
    expect(second.labels).toEqual(["Wróć do przedmiotu", "Celina2 karty", "Darek1 karta"]);
    second.press(/Wróć/);
    expect(second.onDraft).toHaveBeenCalledWith({ card: id });
    second.press(/Darek/);
    expect(apply(s, A, second.onMove.mock.calls[0][0]).event!.swap).toEqual([A, D]);
  });

  test("Przepisywanie, gdy nikt nie ma mniej: sam przedmiot i powód", () => {
    const id = card("przepisywanie");
    const s = table({ [A]: [id, ...fill(2)], [B]: fill(2, 2) });
    expect(hint(view(s, A), A, { card: id }, nick)).toContain("nikt nie ma mniej kart");
    const bar = actions(s, A, { card: id });
    bar.press(/Matma/);
    expect(apply(s, A, bar.onMove.mock.calls[0][0]).event!.swap).toBeUndefined();
  });
});

describe("ręka i stół", () => {
  test("18 kart to 18 pól po 6 w rzędzie, po przedmiocie, niepasujące przyciemnione i nieaktywne", () => {
    const hand = [card("sesja"), ...fill(16), card("2", "matma")];
    const s = table({ [A]: hand, [B]: fill(2, 17) });
    const html = renderToStaticMarkup(HandControls({ view: view(s, A), me: A, players: PLAYERS, draft: {}, onDraft: vi.fn(), onMove: vi.fn() }));
    const ids = [...html.matchAll(/data-card="(\d+)"/g)].map((m) => Number(m[1]));
    expect(ids).toEqual([...hand].sort((a, b) => a - b));
    expect(html).toContain("grid-cols-6");
    expect(html.match(/paper-dim/g)).toHaveLength(16);
    expect(html).toContain("h-13");
  });

  test("każda karta ma nazwę, a przedmiot literę i ikonę", () => {
    expect(cardName(card("4.5", "matma"))).toBe("Matma 4,5");
    expect(cardName(card("kolokwium", "fizyka"))).toBe("Kolokwium, Fizyka");
    expect(cardName(card("sesja"))).toBe("Sesja");
    expect(new Set(Object.values(SUBJECT).map((x) => x.letter)).size).toBe(4);
    expect(new Set(Object.values(SUBJECT).map((x) => x.Icon)).size).toBe(4);
  });

  test("obserwator widzi stół bez ręki i akcji, a nikt nie widzi dobranej karty rywala", () => {
    const s = draw(table({ [A]: fill(2), [B]: fill(3, 2) }));
    const html = board(s, "");
    expect(html).toContain("Ania dobiera 1");
    expect(html).not.toMatch(/Twoja ręka|Dobierz|Zagraj/);
    expect(board(s, B)).not.toContain(`aria-label="${cardName(s.drawn!)}`);
  });

  test("ostatnia karta ma znacznik z nickiem", () => {
    const html = board(table({ [A]: fill(3), [B]: fill(1, 3), [C]: fill(2, 4) }), A);
    expect(html.match(/data-last=/g)).toHaveLength(1);
    expect(html).toMatch(/data-seat="p2"(?:(?!data-seat).)*data-last="p2"[^>]*>ostatnia karta/);
  });

  test("zastany stan nie animuje się", () => {
    expect(board(table({ [A]: fill(3), [B]: fill(2, 3) }), A)).not.toContain("animate-");
  });

  test("koniec: ręce wszystkich, miejsca z serwera, bez akcji", () => {
    const last = card("2", "matma");
    const over = play(table({ [A]: [last], [B]: fill(3), [C]: fill(2, 3) }), last);
    const html = renderToStaticMarkup(<PoprawkaBoard view={view(over, B)} me={B} players={PLAYERS} onMove={vi.fn()} places={game.places!(over)} draft={{}} onDraft={vi.fn()} />);
    expect([...html.matchAll(/data-player="(\w+)"/g)].map((m) => m[1])).toEqual([A, C, B]);
    expect(html.match(/data-left=/g)).toHaveLength(5);
    expect(html).toContain("bez kart");
    expect(html).toContain("1. ");
    expect(html).not.toContain("<button");
  });
});

describe("co się stało", () => {
  const after = (id: number, more = {}, n = 3) => {
    const players = [A, B, C].slice(0, n);
    return play(table(Object.fromEntries(players.map((p, i) => [p, i ? fill(4, i * 4) : [id, ...fill(3)]])), {}), id, more);
  };
  const say = (s: S) => eventText(s.event!, nick, s.players.length === 2);

  test("jedno zdanie na każdą kartę", () => {
    expect(say(after(card("2", "matma")))).toBe("Ania: Matma 2");
    expect(say(after(card("kolokwium", "matma")))).toBe("Ania: Kolokwium, Bartek dobiera 2");
    expect(say(after(card("dziekanka", "matma")))).toBe("Ania: Dziekanka, Bartek traci turę");
    expect(say(after(card("zmiana", "matma")))).toBe("Ania: Zmiana planu, gramy w drugą stronę");
    expect(say(after(card("zmiana", "matma"), {}, 2))).toBe("Ania: Zmiana planu, Bartek traci turę");
    expect(say(after(card("termin", "matma")))).toBe("Ania: Termin zerowy");
    expect(say(after(card("warunek"), { subject: "chemia" }))).toBe("Ania: Warunek, Chemia, dobiera 1");
    expect(say(after(card("sesja"), { subject: "polski" }))).toBe("Ania: Sesja, Polski, pozostali dobierają po 1");
    expect(say(after(card("sesja"), { subject: "polski" }, 2))).toBe("Ania: Sesja, Polski, Bartek dobiera 1");
  });

  test("dobranie, koniec tury i koniec czasu", () => {
    const s = table({ [A]: fill(2), [B]: fill(3, 2) });
    const d = draw(s);
    expect(say(d)).toBe("Ania dobiera 1");
    expect(say(apply(d, A, { type: "pass", ...stamp(d) }))).toBe("Ania kończy turę");
    expect(say(game.applyMove(s, A, game.timeoutMove!(s, A, createRng(1)), createRng(1)))).toBe("Ania: koniec czasu, dobiera 1");
  });

  test("Kolokwium, Sesja i zamiana to szkoda tylko dla poszkodowanych, własne karty i dobranie nie", () => {
    const hit = after(card("kolokwium", "matma"));
    expect(harmKey(view(hit, B), B)).not.toBeNull();
    for (const p of [A, C, ""]) expect(harmKey(view(hit, p), p)).toBeNull();
    const sesja = after(card("sesja"), { subject: "polski" });
    expect([A, B, C].map((p) => harmKey(view(sesja, p), p) !== null)).toEqual([false, true, true]);
    const id = card("przepisywanie");
    const before = table({ [A]: [id, ...fill(3)], [B]: fill(2, 3), [C]: fill(4, 5) });
    const swap = play(before, id, { subject: "polski", target: B });
    expect([A, B, C].map((p) => harmKey(view(swap, p), p) !== null)).toEqual([false, true, false]);
    expect(say(swap)).toBe("Ania: Przepisywanie, Polski, zamiana rąk: Ania i Bartek");
    const own = draw(table({ [A]: fill(2), [B]: fill(3, 2) }));
    expect(harmKey(view(own, A), A)).toBeNull();
    // Emotki podsuwa tylko świeża zamiana.
    expect(funnyFrom("poprawka", view(before, C), view(swap, C))).toBe(true);
    expect(funnyFrom("poprawka", view(swap, C), view(swap, C))).toBe(false);
    expect(funnyFrom("poprawka", null, view(swap, C))).toBe(false);
    expect(funnyFrom("poprawka", view(before, C), view(hit, C))).toBe(false);
  });

  test("wibracja tury: dobranie nie jest nową decyzją, tura po Dziekance w duecie jest", () => {
    const id = card("dziekanka", "matma");
    const s = table({ [A]: [id, ...fill(3)], [B]: fill(3, 3) });
    const key = (x: S, me = A) => decisionKey("poprawka", view(x, me), me, game.waitingFor(x));
    expect(key(draw(s))).toBe(key(s));
    expect(key(play(s, id))).not.toBe(key(s));
    expect(key(s, B)).toBeNull();
  });
});

describe("osoba poza grą", () => {
  const leave = (s: S, id: string) => game.leave!(s, id, createRng(1)) as S;
  const id = card("przepisywanie");
  const s = table({ [A]: [id, ...fill(4)], [B]: fill(1, 4), [C]: fill(2, 5), [D]: fill(6, 7) });

  test("Przepisywanie nie proponuje jej jako celu, a szkic innych osób zostaje", () => {
    const draft: Draft = { card: id, subject: "chemia" };
    expect(actions(s, A, draft).labels.join()).toContain("Bartek");
    const left = leave(s, B);
    expect(draftKey(view(left, A))).toBe(draftKey(view(s, A)));
    const { labels, press, onMove } = actions(left, A, draft);
    expect(labels.join()).not.toContain("Bartek");
    press(/Celina/);
    expect(game.validateMove(left, A, onMove.mock.calls[0][0])).toBe(true);
  });

  test("wyszła jedyna osoba do zamiany po wyborze przedmiotu: „Zagraj” wysyła sam przedmiot", () => {
    const left = leave(leave(s, B), C);
    const draft: Draft = { card: id, subject: "chemia" };
    expect(hint(view(left, A), A, draft, nick)).toBe("Przepisywanie: nikt nie ma mniej kart, zmieniasz sam przedmiot");
    const { press, onMove } = actions(left, A, draft);
    press(/Zagraj/);
    expect(game.validateMove(left, A, onMove.mock.calls[0][0])).toBe(true);
  });

  test("podpowiedzi mówią o następnej obecnej osobie, a przy dwóch o straconej turze", () => {
    const [exam, change] = [card("kolokwium", "matma"), card("zmiana", "matma")];
    const t = table({ [A]: [exam, change, ...fill(2)], [B]: fill(3, 2), [C]: fill(3, 5), [D]: fill(3, 8) });
    const say = (x: S, c: number) => hint(view(x, A), A, { card: c }, nick);
    expect(say(leave(t, B), exam)).toContain("Celina dobiera 2");
    expect(say(leave({ ...t, dir: -1 }, D), exam)).toContain("Celina dobiera 2");
    expect(say(leave(t, B), change)).toContain("gramy w drugą stronę");
    expect(say(leave(leave(t, B), D), change)).toContain("Celina traci turę");
  });

  test("miejsce przy stole jest podpisane, bez liczby i znaku ostatniej karty", () => {
    expect(board(s, A)).toContain(`data-last="${B}"`);
    const html = board(leave(s, B), A);
    expect(html).toContain("poza grą");
    expect(html).not.toContain(`data-last="${B}"`);
  });

  test("wynik: na końcu, bez miejsca i bez kart", () => {
    const last = card("2", "matma");
    const over = play(leave(table({ [A]: [last], [B]: fill(1), [C]: fill(4, 1) }), B), last);
    const html = renderToStaticMarkup(<PoprawkaBoard view={view(over, A)} me={A} players={PLAYERS} onMove={vi.fn()} places={{ [A]: 1, [C]: 2 }} draft={{}} onDraft={vi.fn()} />);
    expect([...html.matchAll(/data-player="(\w+)"/g)].map((m) => m[1])).toEqual([A, C, B]);
    expect(html).not.toContain("undefined");
    expect(html).toContain("poza grą");
    expect(html).not.toContain(`data-left="${fill(1)[0]}"`);
  });
});

test("plik bez em-dashy i własnych wibracji", () => {
  const source = readFileSync(new URL("./Poprawka.tsx", import.meta.url), "utf8");
  expect(source).not.toContain("—");
  expect(source).not.toContain("navigator.vibrate");
});
