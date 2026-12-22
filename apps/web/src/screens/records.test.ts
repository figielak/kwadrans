import { GAMES, type RecordRow, SOLO_GAME_IDS } from "@kwadrans/games";
import { describe, expect, test } from "vitest";
import { recordSections, winSummary } from "./records.ts";

const row = (nick: string, best: number, tie: number | null = null): RecordRow => ({ nick, best, tie, played: 1 }) as RecordRow;
const ids = (list: { id: string }[]) => list.map((g) => g.id);

describe("recordSections", () => {
  const records = {
    refleks: [row("Ola", 200), row("Ala", 300)], // 50% od rekordu
    stoper: [row("Ola", 100), row("Ala", 110)], // 10%
    rytm: [row("Ola", 100), row("Ala", 120)], // 20%
    zaslona: [row("Ola", 100), row("Ala", 190)], // 90%
    kat: [row("Ala", 10), row("Ola", 20)],
    rok: [row("Ola", 10)],
  };

  test("trzy najbliższe na górze, reszta w swoich sekcjach, żadna gra dwa razy ani wcale", () => {
    const s = recordSections(records, "ala");
    expect(ids(s.reach)).toEqual(["stoper", "rytm", "refleks"]);
    expect(ids(s.led)).toEqual(["kat"]);
    expect(ids(s.toBeat)).toEqual(["zaslona"]);
    expect(ids(s.without)).toEqual(["rok"]);
    expect(s.played).toBe(5);
    const all = ids([...s.reach, ...s.led, ...s.toBeat, ...s.without, ...s.fresh]);
    expect([...all].sort()).toEqual([...SOLO_GAME_IDS].sort());
  });

  test("nowy gracz: łatwy łup przed resztą, bez „Do pobicia”", () => {
    const easy = SOLO_GAME_IDS.find((id) => !GAMES[id].record!.lower)!;
    const s = recordSections({ ...records, [easy]: [row("Ola", 0), row("Ela", 0), row("Iga", 0)] }, "Tomek");
    expect(s.reach[0].id).toBe(easy);
    expect(s.reach).toHaveLength(3);
    expect(s.toBeat).toEqual([]);
    expect(s.without).toHaveLength(4);
  });

  test("wszystkie rekordy moje: jedna gra bez wyniku, a bez nicku nic na górze", () => {
    const s = recordSections({ kat: records.kat }, "Ala");
    expect(s.reach).toHaveLength(1);
    expect(s.reach[0].rows).toEqual([]);
    expect(s.fresh).toHaveLength(SOLO_GAME_IDS.length - 2);
    expect(recordSections(records, null).reach).toEqual([]);
  });
});

describe("winSummary", () => {
  const rows = [{ nick: "Ola", wins: 3, played: 5 }, { nick: "Ala", wins: 3, played: 5 }, { nick: "Iga", wins: 1, played: 5 }];
  test("remis na szczycie i moje miejsce", () => {
    expect(winSummary(rows, "ala")).toMatchObject({ leaders: "Ola, Ty", mine: { place: 1, wins: 3, played: 5 }, missing: "" });
    expect(winSummary(rows, "Iga").mine?.place).toBe(3);
  });
  test("brak mnie w tabeli: pełna dziesiątka nie znaczy, że nie grałem", () => {
    expect(winSummary(rows, "Tomek").missing).toBe("bez twojej partii");
    expect(winSummary(Array.from({ length: 10 }, (_, i) => ({ nick: `g${i}`, wins: 20 - i, played: 20 })), "Tomek").missing).toBe("poza pierwszą 10");
    expect(winSummary(rows, null).missing).toBe("");
  });
});
