import { initials, RYBY_CONTEST, type RybyContestPlace, type RybyContestView } from "@kwadrans/games";
import { plural } from "../screens/format.ts";
import { money } from "./rybySklep.ts";
import { WATER_NAME } from "./rybyShow.ts";

// Teksty ekranu „Połów tygodnia”. Nicków nie odmieniamy.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const points = (n: number) => `${money(n)} pkt`;

export function timeLeft(end: number, now = Date.now()): string {
  const left = end - now;
  if (left >= 48 * HOUR) return `jeszcze ${plural(Math.floor(left / (24 * HOUR)), "dzień", "dni", "dni")}`;
  if (left >= HOUR) return `jeszcze ${Math.floor(left / HOUR)} godz.`;
  return `jeszcze ${Math.max(1, Math.floor(left / MINUTE))} min`;
}

export const mine = (table: readonly RybyContestPlace[]) => table.find(({ me }) => me);

/** Do kogo mi najbliżej; null, gdy nie ma mnie w rankingu. */
export function chaseLine(table: readonly RybyContestPlace[]): string | null {
  const me = mine(table);
  if (!me) return null;
  const above = table.findLast((row) => row.points > me.points);
  if (above) return `Tuż przed tobą: ${above.nick}, ${points(above.points - me.points)} więcej`;
  const equal = table.filter((row) => !row.me && row.points === me.points);
  if (equal.length) return `Prowadzisz razem z: ${equal.map(({ nick }) => nick).join(", ")}`;
  const below = table.find((row) => row.points < me.points);
  return below ? `Prowadzisz. Za tobą: ${below.nick}, ${points(me.points - below.points)} mniej` : "Na razie nikt więcej nie łowił";
}

export const bestOf = (attempts: RybyContestView["attempts"]) => Math.max(0, ...attempts.map(({ points }) => points));

/** Ilu rywali minęło to podejście: o tyle miejsc przesuwa się moja deska w rankingu. */
export function climbed({ attempts, table }: RybyContestView, no: number): number {
  const now = attempts.find((attempt) => attempt.no === no)?.points ?? 0;
  const others = attempts.filter((attempt) => attempt.no !== no);
  // Przy pierwszym podejściu mojej deski jeszcze nie było, więc wchodzi z samego dołu.
  const before = others.length ? bestOf(others) : 0;
  return table.filter((row) => !row.me && row.points >= before && row.points < now).length;
}

/** Znak rywala na tarczy: `lane` 0 stoi na zewnątrz, 1 w środku, a null to sama kreska, bo na podpis nie ma miejsca. */
export type DialMark = { label: string; points: number; lane: 0 | 1 | null };
/** Najmniejszy odstęp podpisów na każdym z dwóch torów, jako część skali. */
const LANE_GAP = [0.06, 0.1] as const;

/** Skala wagi: rywale od najlepszego i zapas nad najwyższym wynikiem, żeby wskazówka nie stała na końcu. */
export function dial(table: readonly RybyContestPlace[], result: number): { max: number; marks: DialMark[] } {
  const rivals = table.filter(({ me }) => !me);
  const max = Math.max(100, result, ...table.map((row) => row.points)) * 1.1;
  const labels = initials(rivals.map(({ nick }) => nick));
  const last = [Infinity, Infinity];
  const marks = rivals.map(({ points }, i): DialMark => {
    const lane = ([0, 1] as const).find((l) => (last[l] - points) / max >= LANE_GAP[l]) ?? null;
    if (lane !== null) last[lane] = points;
    return { label: labels[i], points, lane };
  });
  return { max, marks };
}

const running = ({ attempts }: RybyContestView) => attempts.find(({ ended }) => !ended);

/** Napis na przycisku; null, gdy podejścia się skończyły. */
export function startLabel(view: RybyContestView): string | null {
  const open = running(view);
  if (open) return `Dokończ podejście ${open.no} z ${RYBY_CONTEST.attempts}`;
  const next = view.attempts.length + 1;
  return next > RYBY_CONTEST.attempts ? null : `Podejście ${next} z ${RYBY_CONTEST.attempts}`;
}

/** Druga linia kafla w porcie. */
export function tileLine(view: RybyContestView, now = Date.now()): string {
  if (view.locked) return "Otworzy się po pierwszej wyprawie";
  const time = timeLeft(view.end, now);
  const open = running(view);
  if (open) return `Podejście ${open.no} z ${RYBY_CONTEST.attempts} czeka · ${time}`;
  const left = RYBY_CONTEST.attempts - view.attempts.length;
  const tries = plural(left, "podejście", "podejścia", "podejść");
  const place = mine(view.table)?.place;
  if (!place) return `${WATER_NAME[view.water]} · ${tries} · ${time}`;
  // Na 360 px mieści się około 37 znaków, więc przy miejscu jest albo liczba podejść, albo czas.
  return `${place}. miejsce · ${left > 0 ? `${left === 1 ? "zostało" : "zostały"} ${tries}` : time}`;
}
