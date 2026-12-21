import { createRng, GAMES, KAPSLE_RING, KAPSLE_TARGET, kapsleIslands, type KapsleLayout, type KapsleMove, type KapsleShot, type KapsleView, PLAYER_COLORS } from "@kwadrans/games";
import { type PointerEvent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { aimHandlers, Kapsle, track, type Drag } from "./Kapsle.tsx";

const game = GAMES.kapsle;
const players = ["Ania", "Bartek", "Celina", "Darek", "Ewa", "Filip"].map((nick, i) => ({
  id: "p" + i, nick, color: PLAYER_COLORS[i], ready: false, connected: true,
}));
const setup = (n = 2) => game.setup(players.slice(0, n).map((p) => p.id), createRng(1));
const view = (s: unknown, me = "p0") => game.playerView(s, me) as KapsleView;
function move(s: unknown, id: string, action: { type: "next" | "stay" } | ({ type: "shoot" } & KapsleShot)) {
  const { nonce, round } = view(s);
  const m = { nonce, round, ...action } satisfies KapsleMove;
  expect(game.validateMove(s, id, m)).toBe(true);
  return game.applyMove(s, id, m, createRng(1));
}
function html(s: unknown, me = "p0") {
  return renderToStaticMarkup(<Kapsle view={view(s, me)} players={players} me={me} waitingFor={game.waitingFor(s)} onMove={vi.fn()} />);
}

describe("Kapsle: celowanie", () => {
  function pointer(side: number) {
    const currentTarget = { setPointerCapture: vi.fn(), getBoundingClientRect: () => ({ width: side }) };
    const at = (x: number, y: number, pointerId = 1) =>
      ({ currentTarget, pointerId, clientX: x, clientY: y, button: 0 } as unknown as PointerEvent<SVGSVGElement>);
    const drag = { current: null as Drag | null };
    const change = vi.fn();
    return { ...aimHandlers(drag, change), change, at, currentTarget };
  }

  test.each([284, 400])("na planszy %i px ćwierć boku daje połowę siły, drugi palec nie zmienia celu", (side) => {
    const p = pointer(side);
    p.onPointerDown(p.at(100, 150));
    p.onPointerDown(p.at(20, 20, 2));
    p.onPointerUp(p.at(180, 90, 2));
    expect(p.currentTarget.setPointerCapture).toHaveBeenCalledExactlyOnceWith(1);
    expect(p.change).not.toHaveBeenCalled();
    p.onPointerMove(p.at(100, 150 - side / 4));
    p.onPointerUp(p.at(100, 150 - side / 4));
    expect(p.change).toHaveBeenLastCalledWith({ angle: 270, power: 50 }, true);
  });

  test("dotknięcie, za krótki gest i anulowanie nie zatwierdzają szkicu, utrata przechwycenia kończy gest", () => {
    const p = pointer(300);
    for (const dx of [0, 10]) {
      p.onPointerDown(p.at(10, 10));
      p.onPointerUp(p.at(10 + dx, 10));
    }
    for (const cancel of [p.onPointerCancel, p.onLostPointerCapture]) {
      p.onPointerDown(p.at(10, 10));
      p.onPointerMove(p.at(250, 10));
      expect(p.change).toHaveBeenLastCalledWith({ angle: 0, power: 100 }, false);
      cancel(p.at(250, 10));
      p.onPointerUp(p.at(250, 10));
      expect(p.change).toHaveBeenLastCalledWith(null, false);
    }
    expect(p.change.mock.calls.some(([, commit]) => commit)).toBe(false);
  });

  test.each([2, 6])("%i miejsc, tyle samo luk i kapsli, zostań od razu, strzel dopiero po wycelowaniu", (n) => {
    const board = html(setup(n));
    expect(board.match(/data-gap=/g)).toHaveLength(n);
    expect(board.match(/data-cap=/g)).toHaveLength(n);
    expect(board.match(/data-own=/g)).toHaveLength(1);
    expect(board).toMatch(/<button(?![^>]*disabled)[^>]*>Zostań/);
    expect(board).toMatch(/<button[^>]*disabled=""[^>]*><svg.*Strzel/);
    expect(board).not.toContain("data-arrow");
  });

  test("po powrocie właściciel widzi strzał bez możliwości poprawki, obserwator nie widzi strzału ani akcji", () => {
    const s = move(setup(), "p0", { type: "shoot", angle: 140, power: 46 });
    expect(html(s)).toContain("data-arrow");
    expect(html(s)).not.toContain("<button");
    expect(html(s, "p1")).not.toContain("data-arrow");
    expect(html(s, "")).not.toMatch(/data-arrow|data-own|<button/);
  });
});

describe("Kapsle: układ zostaje na stole", () => {
  const round = (s: unknown, power: number) => move(move(s, "p0", { type: "shoot", angle: 270, power }), "p1", { type: "stay" });
  const next = (s: unknown) => move(move(s, "p0", { type: "next" }), "p1", { type: "next" });

  test("następne celowanie pokazuje kapsel tam, gdzie stanął, i punkty za to miejsce", () => {
    const target = { ...(setup() as object), layouts: Array.from({ length: 8 }, () => KAPSLE_TARGET) };
    const s = next(round(target, 22));
    const { positions } = view(s);
    expect(Math.hypot(...positions[0])).toBeLessThan(31);
    expect(html(s)).toContain(`translate(${positions[0]})`);
    expect(html(s)).toContain("Stoisz na 3 pkt");
    expect(html(s, "p1")).not.toContain("Stoisz na");
  });

  test("zostań: gracz widzi potwierdzenie bez strzałki", () => {
    const board = html(move(setup(), "p0", { type: "stay" }));
    expect(board).toContain("Zostajesz na miejscu");
    expect(board).not.toMatch(/data-arrow|<button/);
  });

  test("napis o powrocie na start widzi tylko ten, kto wypadł, a po pięciu punktach nikt", () => {
    const five = round(setup(), 32);
    expect(view(five).score.p0).toBe(5);
    expect(html(five)).not.toContain("Wracasz na start");
    const out = move(move(setup(), "p0", { type: "shoot", angle: 320, power: 100 }), "p1", { type: "stay" });
    expect(html(out)).toContain("Wracasz na start");
    for (const viewer of ["p1", ""]) expect(html(out, viewer)).not.toContain("Wracasz na start");
  });
});

describe("Kapsle: pola rundy", () => {
  /** Ten sam stan z podstawionymi układami. */
  const shown = (layout: KapsleLayout, next: KapsleLayout | null) => renderToStaticMarkup(
    <Kapsle view={{ ...view(setup(4)), layout, next }} players={players} me="p0" waitingFor={["p0"]} onMove={vi.fn()} />);

  test("stół pokazuje pola tej rundy, a miniatura pola następnej, bez podpisów", () => {
    const board = shown(kapsleIslands(4, 0), KAPSLE_RING);
    expect(board.match(/data-field="wyspy"/g)).toHaveLength(2);
    expect(board).toContain('aria-label="Następna runda: Pierścień"');
    const mini = board.slice(board.indexOf("data-next"));
    expect(mini.match(/data-field="pierscien"/g)).toHaveLength(1);
    expect(mini.slice(0, mini.indexOf("</svg>")).match(/<text/g)).toHaveLength(1);
    expect(board).toContain("Wyspy: przeciągnij i celuj.");
  });

  test("w ostatniej rundzie nie ma miniatury, zastane pola stoją bez animacji", () => {
    const board = shown(KAPSLE_TARGET, null);
    expect(board).not.toContain("data-next");
    expect(board).not.toContain("stone-pop");
  });
});

describe("Kapsle: odsłona i koniec", () => {
  const shot = (s: unknown) => move(move(s, "p0", { type: "shoot", angle: 270, power: 30 }), "p1", { type: "shoot", angle: 90, power: 30 });
  const next = (s: unknown) => move(move(s, "p0", { type: "next" }), "p1", { type: "next" });

  test("obie osie zachowują czas każdej klatki z serwera, także w chwili potrącenia", () => {
    const replay = view(shot(setup())).replay!;
    expect(replay.hits).toHaveLength(1);
    for (const axis of [0, 1] as const) {
      const stops = track(replay, 0, axis).slice(7, -1).split(",");
      expect(stops).toHaveLength(replay.frames.length);
      for (const [i, stop] of stops.entries()) {
        const [position, percent] = stop.split(" ").map(parseFloat);
        expect(position * 100).toBeCloseTo(replay.frames[i].at[0]![axis], 6);
        expect(percent / 100 * replay.seconds).toBeCloseTo(replay.frames[i].t, 6);
      }
    }
  });

  test("zastana odsłona pokazuje od razu koniec, punkty i tylko jedną akcję gracza", () => {
    const s = shot(setup());
    const board = html(s);
    expect(board).not.toContain("Pomiń");
    expect(board).toContain("Dalej");
    expect(board.match(/data-gain=/g)).toHaveLength(2);
    for (const point of view(s).replay!.frames.at(-1)!.at) expect(board).toContain(`translate(${point})`);
    expect(html(s, "")).not.toContain("<button");
    const waiting = html(move(s, "p0", { type: "next" }));
    expect(waiting).toContain("Bartek");
    expect(waiting).not.toContain("<button");
  });

  test("ostatnia odsłona prowadzi do wyników, tabela ma po osiem wartości na gracza", () => {
    let s = setup();
    for (let i = 0; i < 7; i++) s = next(shot(s));
    const last = shot(s);
    expect(html(last)).toContain("Wyniki");
    const end = html(next(last));
    expect(end).toContain("Punkty w każdej rundzie");
    expect(end.match(/aria-label="Runda /g)).toHaveLength(16);
    expect(end).not.toContain("<button");
  });

  test("wypadnięcie zostawia znacznik w miejscu wyjścia i zero punktów", () => {
    const s = move(move(setup(), "p0", { type: "shoot", angle: 320, power: 100 }), "p1", { type: "shoot", angle: 90, power: 1 });
    expect(view(s).replay!.exits[0]).not.toBeNull();
    expect(html(s)).toContain("Poza stołem");
    expect(html(s)).toContain('data-gain="0"');
  });
});
