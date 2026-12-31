import type { RoomView } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { leaveEffect, leftMoment, peopleOf, remembered } from "./left.ts";

// Osoba poza grą (40-05): plansze dalej znają jej nick i kolor, reszta raz widzi wyjście i powrót, a okno mówi prawdę o skutku.

const COLORS: Record<string, string> = { Ala: "#a", Ola: "#o", Iga: "#i", Jan: "#j" };
const person = (id: string, nick = id) => ({ id, nick, color: COLORS[nick.trim()] ?? "#x" });
const room = (seats: string[], left: string[] = [], over: Partial<RoomView> = {}, nicks: Record<string, string> = {}) =>
  ({
    phase: "playing", gameId: "kapsle", party: null, tournament: null, seats,
    players: seats.map((id) => ({ ...person(id, nicks[id]), connected: true, ready: false })),
    game: { ...(left.length && { left: left.map((id) => person(id)) }) },
    ...over,
  }) as unknown as RoomView;

describe("peopleOf", () => {
  test("obecni i osoby poza grą w jednej liście, z nickiem i kolorem", () => {
    const people = peopleOf(room(["Ala", "Iga"], ["Ola"]));
    expect(people.map((p) => p.nick)).toEqual(["Ala", "Iga", "Ola"]);
    expect(people.at(-1)).toMatchObject({ color: "#o", connected: false, left: true });
    expect(people[0].left).toBeUndefined();
  });
  test("bez wyjść to po prostu lista pokoju", () => {
    const view = room(["Ala", "Iga"]);
    expect(peopleOf(view)).toBe(view.players);
  });
});

describe("remembered", () => {
  test("kto wyszedł z wyników albo oddał partię walkowerem, zostaje na planszy pod swoim nickiem", () => {
    const seen = new Map();
    remembered(peopleOf(room(["Ala", "Ola"])), seen);
    const people = remembered(peopleOf(room(["Ala"], [], { phase: "over" })), seen);
    expect(people.find((p) => p.id === "Ola")).toMatchObject({ nick: "Ola", color: "#o", connected: false });
    // To nie jest osoba poza trwającą partią, więc nagłówek jej nie dokłada.
    expect(people.some((p) => p.left)).toBe(false);
  });
  test("po powrocie pod nowym id stary wpis nie jest już osobą poza grą", () => {
    const seen = new Map();
    remembered(peopleOf(room(["Ala", "Iga"], ["Ola"])), seen);
    const people = remembered(peopleOf(room(["Ala", "nowe", "Iga"], [], {}, { nowe: "Ola" })), seen);
    expect(people.filter((p) => p.left)).toEqual([]);
    expect(people.find((p) => p.id === "nowe")!.connected).toBe(true);
  });
});

describe("leftMoment", () => {
  const all = room(["Ala", "Ola", "Iga", "Jan"]);
  const without = room(["Ala", "Iga", "Jan"], ["Ola"]);
  test("wyjście ogłasza się raz", () => {
    expect(leftMoment(all, without)).toMatchObject({ text: "Ola wychodzi, gracie dalej", playerId: "Ola" });
    expect(leftMoment(without, without)).toBeNull();
  });
  test("dwie osoby naraz", () => {
    expect(leftMoment(all, room(["Ala", "Jan"], ["Ola", "Iga"]))!.text).toBe("Ola i Iga wychodzą, gracie dalej");
  });
  test("powrót pod nowym id i inną pisownią", () => {
    const back = room(["Ala", "nowe", "Iga", "Jan"], [], {}, { nowe: "ola" });
    expect(leftMoment(without, back)).toMatchObject({ text: "ola wraca", playerId: "nowe" });
  });
  test("odświeżenie, koniec partii i nowa partia niczego nie ogłaszają", () => {
    expect(leftMoment(null, without)).toBeNull();
    expect(leftMoment(all, { ...without, phase: "over" })).toBeNull();
    expect(leftMoment({ ...without, phase: "over" }, all)).toBeNull();
    expect(leftMoment(without, { ...all, gameId: "minigolf" })).toBeNull();
  });
});

describe("leaveEffect", () => {
  const party = { code: "WXYZ", name: "", mine: null } as unknown as RoomView["party"];
  const series = { cup: false } as unknown as RoomView["tournament"];
  test("od trzech osób reszta gra dalej i można wrócić, we dwoje jest walkower", () => {
    expect(leaveEffect(room(["Ala", "Ola", "Iga"]), "Ala")).toBe("Reszta gra dalej. Możesz wrócić kodem pokoju.");
    expect(leaveEffect(room(["Ala", "Ola"]), "Ala")).toBe("Rywal wygra walkowerem.");
  });
  test("na imprezie wraca się do stołu, nie kodem", () => {
    expect(leaveEffect(room(["Ala", "Ola", "Iga"], [], { party }), "Ala")).toBe("Reszta gra dalej. Możesz wrócić, dosiadając się do tego stołu.");
  });
  test("w serii miejsce czeka do jej końca, a we dwoje gra przepada", () => {
    const three = (over: Partial<RoomView>) => leaveEffect(room(["Ala", "Ola", "Iga"], [], over), "Ala");
    expect(three({ tournament: series })).toBe("Reszta gra dalej. Do końca serii możesz wrócić kodem pokoju.");
    expect(three({ tournament: series, party })).toBe("Reszta gra dalej. Do końca serii możesz wrócić, dosiadając się do tego stołu.");
    expect(leaveEffect(room(["Ala", "Ola"], [], { tournament: series }), "Ala")).toBe("Ta gra turnieju przepadnie bez punktów.");
    expect(leaveEffect(room(["Ala", "Ola"], [], { tournament: { cup: true } as unknown as RoomView["tournament"] }), "Ala")).toBe("Ta gra Igrzysk przepadnie bez punktów.");
  });
  test.each(["podrobka", "anonimowe-wyznania"])("%s we dwoje się kończy, więc nie ma do czego wracać", (gameId) => {
    expect(leaveEffect(room(["Ala", "Ola", "Iga"], [], { gameId }), "Ala")).toBe("Zostaną dwie osoby, więc partia skończy się z obecnymi punktami.");
    expect(leaveEffect(room(["Ala", "Ola", "Iga", "Jan"], [], { gameId }), "Ala")).toBe("Reszta gra dalej. Możesz wrócić kodem pokoju.");
  });
  test("obserwator nie zmienia partii", () => {
    expect(leaveEffect(room(["Ala", "Ola", "Iga"]), "Widz")).toBe("Partia potoczy się dalej bez Ciebie.");
  });
});
