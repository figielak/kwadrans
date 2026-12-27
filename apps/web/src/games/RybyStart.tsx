import { RYBY_WATERS, type RybyPlayerState, rybySpecies } from "@kwadrans/games";
import { ArrowLeft } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { useShare } from "../screens/share.tsx";
import { StickyBar } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { reducedMotion } from "./rybyFx.ts";
import { PANEL_IN } from "./rybyKamera.ts";
import { Karta, PustaKarta } from "./RybyKarta.tsx";
import { Odejscie } from "./RybyPytanie.tsx";
import { WATER_NAME } from "./rybyShow.ts";
import { Widok } from "./RybyWidok.tsx";

/** Panele zjeżdżają, zanim wejdzie port albo trwająca wyprawa. */
const LEAVE_MS = 220;

type Props = {
  state: RybyPlayerState | null;
  /** Stan jeszcze nie przyszedł: scena już żyje, a karta jest pusta. `slow`: serwer nie odpowiada. */
  loading: boolean;
  slow: boolean;
  /** Inne urządzenie odłączyło to: karta istnieje, ale nie tutaj. */
  gone: boolean;
  /** Co nowego od ostatniej wizyty. */
  news: string | null;
  onGo: () => void;
  onCode: () => void;
  /** Gracz odłożył kartę i zaczyna nową. */
  onFresh: () => void;
  onError: (error: unknown) => void;
  /** Na ekran główny. */
  onExit: () => void;
};

/** Ekran startowy: moja karta wędkarska nad wodą i trzy drogi, czyli dalej, od nowa albo kodem. */
export function RybyStart({ state, loading, slow, gone, news, onGo, onCode, onFresh, onError, onExit }: Props) {
  const [leaving, setLeaving] = useState(false);
  const [ask, setAsk] = useState(false);
  const { element, copy } = useShare();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const gear = state?.save.gear ?? { rod: 1, float: 1, boat: 1, sonar: 1 };
  const trip = state?.save.trip;
  const water = trip?.water ?? RYBY_WATERS[gear.boat - 1];
  const caught = (state?.album ?? []).map((e) => e.species).filter((id) => rybySpecies(id).water === water);
  const go = () => {
    if (leaving) return;
    navigator.vibrate?.(VIBRATE.cup);
    if (reducedMotion) return onGo();
    setLeaving(true);
    timer.current = setTimeout(onGo, LEAVE_MS);
  };
  const panel = `${PANEL_IN} ${leaving ? "translate-y-10 opacity-0" : ""}`;
  return (
    <>
      {element}
      <section className="relative -mx-4 -mt-[var(--top)] flex min-h-56 grow flex-col px-4 pt-[var(--top)]" aria-label={WATER_NAME[water]}>
        <Widok water={water} gear={gear} caught={caught} sailing={false} label={WATER_NAME[water]} />
        <h1 className={`pointer-events-none relative pt-14 text-center text-6xl leading-none font-extrabold tracking-tighter ${PANEL_IN} ${leaving ? "opacity-0" : ""}`}>Na ryby</h1>
        <button type="button" className="press absolute top-[calc(var(--top)-0.75rem)] left-4 flex min-h-12 items-center gap-1.5 rounded-btn bg-bg px-3.5 text-sm font-semibold" onClick={onExit}>
          <ArrowLeft size={16} weight="bold" aria-hidden />
          Wróć
        </button>
      </section>
      {gone ? (
        <p className={`tile p-4 text-center text-pretty ${panel}`} role="status">
          To urządzenie zostało odłączone od twojej karty. Wpisz kod, żeby do niej wrócić, albo zacznij od nowa.
        </p>
      ) : (
        <div className={`relative -mt-14 ${panel}`}>
          {loading ? <PustaKarta /> : <Karta state={state} />}
        </div>
      )}
      {state && !gone && (trip || news) && <p className={`text-center text-sm font-semibold text-balance ${panel}`}>{trip ? `Wyprawa trwa: ${WATER_NAME[trip.water]}` : news}</p>}
      <StickyBar className={`mt-auto flex-col ${panel}`}>
        {loading ? (
          <p className="grid min-h-29 w-full place-items-center text-center font-semibold" role="status">
            {slow ? "Brak połączenia, próbuję dalej…" : "Wczytuję…"}
          </p>
        ) : gone ? (
          <>
            <button type="button" className="btn btn-primary w-full" onClick={onCode}>
              Wpisz kod
            </button>
            <button type="button" className="btn btn-ghost w-full" onClick={go}>
              Zacznij od nowa
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-primary w-full" onClick={go}>
              {state ? "Kontynuuj" : "Zacznij łowić"}
            </button>
            <div className="flex w-full gap-2">
              {state && (
                <button type="button" className="btn btn-ghost grow basis-0" disabled={leaving} onClick={() => setAsk(true)}>
                  Od nowa
                </button>
              )}
              <button type="button" className="btn btn-ghost grow basis-0" disabled={leaving} onClick={onCode}>
                Mam kod
              </button>
            </div>
          </>
        )}
      </StickyBar>
      {ask && state && <Odejscie state={state} title="Zacząć od nowa?" go="Nowa karta" onCopy={copy} onClose={() => setAsk(false)} onLeft={onFresh} onError={onError} />}
    </>
  );
}
