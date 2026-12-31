import { ktoZNas, type PartyMember } from "@kwadrans/games";
import { plural } from "../screens/format.ts";
import { joinNicks } from "../screens/partySummary.ts";

const { MIN_VOTES } = ktoZNas;
type Reveal = ktoZNas.Reveal;
type Row = ktoZNas.Row;
type Stopped = ktoZNas.Stopped;
type View = ktoZNas.View;
const NAMES_MAX = 3;
export const people = (n: number) => plural(n, "osoba", "osoby", "osób");

/** Lista do wskazania: alfabetycznie, żeby w 30 osobach dało się kogoś szybko znaleźć. */
export const byNick = (players: PartyMember[]) => [...players].sort((a, b) => a.nick.localeCompare(b.nick, "pl"));

/** Im więcej osób, tym więcej kolumn; pole zawsze ma 48 px wysokości. */
export const columns = (n: number) => (n <= 8 ? "grid-cols-2" : n <= 21 ? "grid-cols-3" : "grid-cols-4");

/** Wynik pytania, ten sam na telefonie i na TV: kto jest na czele i ile ma głosów, nigdy kto głosował. */
export function revealText({ leaders, count, votes, tied }: Reveal): { title: string; note: string } {
  if (votes < MIN_VOTES) return { title: "Za mało głosów", note: `Wynik pokazujemy od ${MIN_VOTES} głosów. Nikt nie dostaje punktu.` };
  if (!leaders.length) return { title: `Remis ${tied} osób`, note: `Każda ma ${plural(count, "głos", "głosy", "głosów")} z ${votes}. Nikt nie dostaje punktu.` };
  return { title: joinNicks(leaders.map((p) => p.nick)), note: `${leaders.length > 1 ? "Po " : ""}${plural(count, "głos", "głosy", "głosów")} z ${votes}` };
}

/** Co wynik znaczy dla mnie; bez odpowiedzi nie ma czego oceniać. */
export function hitText({ hit, reveal }: Pick<View, "hit" | "reveal">): string {
  if (hit === null) return "Bez twojej odpowiedzi.";
  if (hit) return "Twój typ trafiony, +1 pkt.";
  return reveal?.leaders.length ? "Twój typ nietrafiony." : "Tym razem bez punktów.";
}

export function finalTitle(rows: Row[], me: number | null): string {
  const top = rows.filter((row) => row.place === 1);
  if (top.length === 1) return top[0].id === me ? "Wygrywasz!" : `Wygrywa ${top[0].nick}`;
  return top.length > NAMES_MAX ? `Remis, na czele ${people(top.length)}` : `Remis: ${joinNicks(top.map((row) => row.nick))}`;
}

export const STOPPED: Record<Stopped, string> = {
  host: "Gra została przerwana, więc nie ma punktów.",
  few: "Zostało za mało osób, więc gra się skończyła bez punktów.",
  idle: "Nikt nie odpowiadał, więc gra się skończyła bez punktów.",
};

/** Po ilu ms zapytać znowu: częściej w grze, a tuż po końcu czasu od razu, żeby wynik był u wszystkich naraz. */
export function askAgainIn(view: Pick<View, "phase" | "msLeft"> | null): number {
  if (!view || view.phase === "lobby") return 2000;
  if (view.phase === "over") return 4000;
  return Math.min(1500, Math.max(250, (view.msLeft ?? 1500) + 80));
}

/** Czy sala ma od razu ustąpić grze: jestem w niej, a nie właśnie z niej wyszedłem (`left`), o czym widok sali może jeszcze nie wiedzieć. */
export const pullsIn = (tile: ktoZNas.Tile | null, left: string | null) => !!tile?.joined && tile.phase !== "over" && tile.id !== left;

/** Wynik zostaje na ekranie, choć ktoś założył już następną grę albo stary stan wygasł na serwerze. */
export const keepsResult = (shown: View | null, next: View | null) => shown?.phase === "over" && shown.joined && next?.id !== shown.id && !next?.joined;
