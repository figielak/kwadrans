import type { RoomView } from "@kwadrans/games";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { partyLine } from "./results.ts";

// 35-10: stół imprezy to te same ekrany co zwykły pokój; różni je kod, wyjście, lista gier i linia po partii.
vi.hoisted(() => {
  Object.assign(globalThis, { location: { hostname: "localhost", origin: "http://localhost", search: "", hash: "" } });
});
const { Lobby } = await import("./Lobby.tsx");
const { OverActions } = await import("./Game.tsx");
const { PartyTableContext } = await import("../partyTable.ts");

const text = (html: string) => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
const player = (id: string, nick: string, color: "#3b9eff" | "#ffc53d") => ({ id, nick, color, connected: true, ready: false });
const room = (party: RoomView["party"], people = 2): RoomView => ({
  code: "STOL", hostId: "p1", phase: "lobby", solo: false, party, gameId: null, mode: null,
  players: [player("p1", "Ala", "#3b9eff"), player("p2", "Ola", "#ffc53d")].slice(0, people), seats: ["p1", "p2"].slice(0, people), tournament: null, markedBy: {}, scores: {},
  evening: { games: 0, played: [], table: [], titles: [] }, wishes: {}, vote: null, game: null,
});
const PARTY = { code: "IMPR", name: "Sylwester", mine: { points: 0, place: 1, gained: null, was: null } };
const lobby = (party: RoomView["party"], people?: number) =>
  text(renderToStaticMarkup(
    <PartyTableContext.Provider value={party && { code: party.code, ask: async () => "silent", invite: async () => {} }}>
      <Lobby view={room(party, people)} me="p1" dropped={false} send={() => {}} onLeave={() => {}} onMini={() => {}} />
    </PartyTableContext.Provider>,
  ));

describe("lobby", () => {
  test("zwykły pokój: swój kod, „Wyjdź” i wszystkie gry", () => {
    const t = lobby(null);
    for (const s of ["STOL", "Wyjdź", "Kampus Tour", "Kapsle"]) expect(t).toContain(s);
    expect(t).not.toContain("Na salę");
  });
  test("stół: kod imprezy, „Na salę” i tylko gry imprezy", () => {
    const t = lobby(PARTY);
    for (const s of ["IMPR", "Na salę", "Kapsle", "Statki", "Mini-gry", "Turniej", "Igrzyska"]) expect(t).toContain(s);
    for (const s of ["STOL", "Kampus Tour", "Chińczyk", "Owocowy słoik", "Gomoku"]) expect(t).not.toContain(s);
  });
  test("sam przy stole: zaproszenie do stołu zamiast plakatu z kodem pokoju", () => {
    expect(lobby(PARTY, 1)).toContain("Zaproś do stołu");
    expect(lobby(PARTY, 1)).not.toContain("Kod pokoju");
    expect(lobby(null, 1)).toContain("Zaproś znajomych");
  });
});

describe("po partii", () => {
  const actions = (party: RoomView["party"], me: string) => text(renderToStaticMarkup(<OverActions view={{ ...room(party), phase: "over", gameId: "stoper" }} me={me} send={() => {}} onLeave={() => {}} />));
  test("na salę wraca każdy przy stole imprezy, w zwykłym pokoju tego nie ma", () => {
    for (const me of ["p1", "p2", "widz"]) {
      expect(actions(PARTY, me)).toContain("Na salę");
      expect(actions(null, me)).not.toContain("Na salę");
    }
    expect(actions(PARTY, "p1")).toContain("Do lobby");
    expect(actions(PARTY, "p2")).not.toContain("Do lobby");
  });
  test("partyLine: suma, awans i wyjaśnienie wygranej bez premii", () => {
    expect(partyLine({ points: 12, place: 3, gained: 4, was: 5 }, true)).toEqual({ total: "Razem 12 pkt", move: "Awans z 5. na 3. miejsce", climbed: true, note: null });
    for (const was of [3, 1, null]) expect(partyLine({ points: 12, place: 3, gained: 1, was }, false)).toEqual({ total: "Razem 12 pkt", move: "3. miejsce na imprezie", climbed: false, note: null });
    expect(partyLine({ points: 9, place: 1, gained: 1, was: 1 }, true).note).toContain("bez premii");
    expect(partyLine({ points: 9, place: 1, gained: 1, was: 1 }, false).note).toBeNull();
  });
});
