import {
  type RybyAlbumEntry, type RybyBeatenRecord, type RybyCatch, type RybyEvent, type RybyGear, type RybyHaulFish, type RybyPlayerState, type RybySize, type RybyWater,
} from "@kwadrans/games";
import { useEffect, useRef, useState } from "react";
import { plural } from "../screens/format.ts";
import { StickyBar } from "../screens/ui.tsx";
import { Hol } from "./RybyHol.tsx";
import { PANEL_IN } from "./rybyKamera.ts";
import { CountUp } from "./RybyLicznik.tsx";
import { RybyMedal } from "./RybyMedal.tsx";
import { LESSON_PICK } from "./rybyNauka.ts";
import { Odslona } from "./RybyOdslona.tsx";
import { Pasek } from "./RybyPasek.tsx";
import { beatenText } from "./rybyRekordy.ts";
import { money } from "./rybySklep.ts";
import { albumNews, bonusText, cm, lookOf, praise } from "./rybyShow.ts";
import { Strata } from "./RybyStrata.tsx";
import { SHADOW_NAME, SWIM_NAME } from "./RybyWoda.tsx";

// Jeden rzut od wyboru cienia do wyniku, wspólny dla wyprawy i połowu tygodnia (`contest`: punkty zamiast monet, pożyczony sprzęt).

export const OFFLINE = "Brak połączenia, próbuję dalej…";

export type Trip = NonNullable<RybyPlayerState["save"]["trip"]>;
/** Wynik rzutu; `before`: wyprawa sprzed niego, `record`: cudzy rekord, który pobiła ryba. */
export type Result = { record?: RybyBeatenRecord; before: Trip; fish: RybyCatch | null; event: RybyEvent | null; distance: number; reloaded: boolean };
export type Fight = { water: RybyWater; id: number; fish: RybyHaulFish; gear: RybyGear; waitMs: number; lesson: number | null; before: Trip };

/** Hol ryby, która właśnie wzięła; null, gdy na haczyku nic nie ma. */
export const fightOf = (trip: Trip, gear: RybyGear): Fight | null =>
  trip.hooked && trip.fish && { water: trip.water, id: trip.hooked.id, fish: trip.fish, gear, waitMs: trip.hooked.waitMs, lesson: trip.lessons ? trip.casts : null, before: trip };

/** Wynik holu z odpowiedzi serwera; null, gdy ten hol rozliczyło już inne urządzenie albo skończył się tydzień. */
export function resultOf({ events, refusal, record }: { events: RybyEvent[]; refusal: string | null; record?: RybyBeatenRecord }, before: Trip, distance: number, reloaded: boolean): Result | null {
  if (refusal) return null;
  const event = events[0] ?? null;
  const fish = event?.type === "caught" ? { species: event.species, mm: event.mm, coins: event.coins } : null;
  return { record, before, fish, event, distance, reloaded: reloaded && !fish };
}

/** Samo słowo, bo liczba obok dobiega osobno. */
const word = (n: number, contest: boolean) => (contest ? plural(n, "punkt", "punkty", "punktów") : plural(n, "moneta", "monety", "monet")).split(" ")[1];

type OutcomeProps = Result & { contest?: boolean; album?: readonly RybyAlbumEntry[]; water: RybyWater; gear: RybyGear; landed: number; coins: number; onNext: () => void };
export function Outcome({ record, before, fish, event, distance, reloaded, contest = false, album = [], water, gear, landed, coins, onNext }: OutcomeProps) {
  /** Monety wpadają dopiero po pokazie, żeby nie zdradzić rzadkiej ryby. */
  const [paid, setPaid] = useState(false);
  const extra = reloaded ? null : ((fish && albumNews(fish, album)) ?? praise(before, fish, distance, contest));
  const bonuses = (event?.type === "caught" && event.bonuses) || [];
  /** Ryba razem z premiami: tyle dolicza pasek u góry. */
  const earned = bonuses.reduce((sum, bonus) => sum + bonus.coins, fish?.coins ?? 0);
  const cast = contest ? before.casts + 1 : undefined;
  const badge = extra && <p className={`mt-2 animate-[stone-pop_0.35s_ease-out] rounded-full bg-bg px-4 py-2 font-bold ${fish ? "text-success" : ""}`}>{extra}</p>;
  if (!fish) {
    const size = before.fish?.size ?? "medium";
    return (
      <>
        <Pasek landed={landed} coins={coins} cast={cast} />
        <Strata
          kind={reloaded ? "reload" : event?.type === "lost" ? event.reason : "timeout"}
          water={water}
          gear={gear}
          size={size}
          // Rada o mocniejszej wędce ze sklepu nie pasuje do pożyczonej.
          heavy={!contest && lookOf(water, size, gear.rod).heavy}
          again={contest ? "Dalej" : undefined}
          onAgain={onNext}
        >
          {badge}
        </Strata>
      </>
    );
  }
  return (
    <>
      <Pasek landed={landed} coins={paid ? coins : coins - earned} earned={paid ? earned : 0} cast={cast} />
      <Odslona fish={fish} gear={gear}>
        <Shown onShow={setPaid} />
        <p className="mt-1 flex flex-wrap items-center justify-center gap-x-3">
          <span className="font-mono text-lg font-bold tabular-nums">{cm(fish.mm)}</span>
          {!contest && <RybyMedal species={fish.species} mm={fish.mm} />}
        </p>
        <p className="mt-1 text-lg font-bold" aria-label={`${contest ? "Punkty" : "Monety"}: ${money(earned)}`} role="img">
          <span className="font-mono text-4xl whitespace-nowrap tabular-nums [word-spacing:-0.35em]">
            +<CountUp to={earned} show={money} />
          </span>{" "}
          {word(earned, contest)}
        </p>
        {bonuses.length > 0 && <p className="text-sm font-semibold text-balance">{bonusText(bonuses)}</p>}
        {record && <p className="mt-2 animate-[stone-pop_0.35s_ease-out] rounded-3xl bg-bg px-4 py-2 font-bold text-balance text-success">{beatenText(record)}</p>}
        {badge}
      </Odslona>
      <StickyBar className="mt-auto">
        <button type="button" className="btn btn-primary w-full" onClick={onNext}>
          Dalej
        </button>
      </StickyBar>
    </>
  );
}
/** Odsłona pokazuje swoje dzieci dopiero po pokazie. */
function Shown({ onShow }: { onShow: (shown: true) => void }) {
  useEffect(() => onShow(true), [onShow]);
  return null;
}

type CastProps = { trip: Trip; chosen: RybySize | null; rod: number; contest?: boolean; note: string | null; busy: boolean; onCast: () => void };
/** Na dole wyboru: podpis wskazanego cienia i zarzucenie. Wysokość jest stała, żeby woda nie skakała po dotknięciu. */
export function Cast({ trip, chosen, rod, contest = false, note, busy, onCast }: CastProps) {
  const shadow = trip.shadows.find((s) => s.size === chosen);
  const look = shadow && lookOf(trip.water, shadow.size, rod, contest);
  return (
    <StickyBar className={`mt-auto flex-col ${trip.casts ? "" : PANEL_IN}`}>
      <div className="grid min-h-12 w-full content-center text-center" role="status">
        {note || !shadow || !look ? (
          <p className="font-semibold">{note ?? ((trip.lessons && LESSON_PICK[trip.casts]) || "Dotknij ryby, którą chcesz złowić")}</p>
        ) : (
          <>
            <p className="font-bold">
              {SHADOW_NAME[shadow.size]} · {look.coins.join("-")} {contest ? "pkt" : "monet"}
              {contest && shadow.size === "big" && ", za połowę"}
            </p>
            <p className={`text-sm ${look.heavy ? "text-warning-text" : "text-fg-muted"}`}>{look.heavy ? "Za ciężka na tę wędkę, może się zerwać" : SWIM_NAME[shadow.temperament]}</p>
          </>
        )}
      </div>
      <button type="button" className="btn btn-primary w-full" disabled={busy || !shadow} onClick={onCast}>
        Zarzuć
      </button>
    </StickyBar>
  );
}

type WalkaProps<A> = {
  fight: Fight;
  contest?: boolean;
  landed: number;
  coins: number;
  slow: boolean;
  /** Wysyła zapis dotknięć, gdy tylko hol się rozstrzygnie. */
  send: (ticks: number[]) => Promise<A>;
  /** Odpowiedź serwera, najwcześniej po locie albo ucieczce ryby. */
  onSettled: (answer: A, distance: number) => void;
  onError: (error: unknown) => void;
};
export function Walka<A extends { events: RybyEvent[] }>({ fight, contest = false, landed, coins, slow, send, onSettled, onError }: WalkaProps<A>) {
  const [ended, setEnded] = useState<false | "landed" | "lost">(false);
  const answer = useRef<Promise<A> | null>(null);
  return (
    <>
      <Pasek landed={landed} coins={coins} cast={contest ? fight.before.casts + 1 : undefined} />
      <Hol
        water={fight.water}
        fish={fight.fish}
        gear={fight.gear}
        waitMs={fight.waitMs}
        lesson={fight.lesson}
        waiting={ended && (slow ? OFFLINE : ended === "landed" ? "Ważenie…" : "Chwila…")}
        onResult={(ticks) => {
          const sent = (answer.current = send(ticks));
          // Błąd obsłuży `onEnd`; tu ryba po prostu zostaje cieniem.
          return sent.then(({ events: [event] }) => (event?.type === "caught" ? event.species : null), () => null);
        }}
        onEnd={(distance) => {
          setEnded(distance === 0 ? "landed" : "lost");
          answer.current?.then((got) => onSettled(got, distance)).catch(onError);
        }}
      />
    </>
  );
}
