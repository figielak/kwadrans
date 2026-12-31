import { PIEC_SEKUND_ROTATIONS, PIEC_SEKUND_SECONDS, type PiecSekundView } from "@kwadrans/games";
import { Check, X } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { useAwake } from "../screens/awake.ts";
import { StickyBar, TrayNote } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import type { TableProps } from "./Glosowanie.tsx";
import { nameSize } from "./MafiaTown.tsx";
import { Holder } from "./PiecSekundWiezyczka.tsx";
import { Spy } from "./PodPrzykrywkaPostac.tsx";

/** Tyle „Start” czeka po ocenie: sędzia staje się mówiącym, a jego kciuk leży jeszcze tam, gdzie było „Zalicz”. */
const GUARD_MS = 600;
/** Ostatnie sekundy, które czuć w dłoni. */
const LAST_SECONDS = 3;
/** W tylu ostatnich sekundach postać panikuje. */
const PANIC_SECONDS = 2;

const promptSize = (text: string) => (text.length <= 17 ? "text-[40px]" : text.length <= 24 ? "text-[34px]" : "text-[28px]");

/** Ile pełnych sekund zostało, od czasu z serwera; serwer kończy turę sam. `null`: nic nie odlicza. */
function useSeconds(msLeft: number | null): number | null {
  const full = Math.ceil((msLeft ?? 0) / 1000);
  // Wynik pamięta, z którego odczytu serwera pochodzi, żeby po zmianie fazy nie mignęła stara cyfra.
  const [seen, setSeen] = useState({ msLeft, left: full });
  useEffect(() => {
    // Między turami zapominamy odczyt, bo następna może mieć co do milisekundy ten sam czas.
    if (msLeft === null) return setSeen({ msLeft, left: 0 });
    const end = performance.now() + msLeft;
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - performance.now()) / 1000));
      setSeen((s) => (s.msLeft === msLeft && s.left === left ? s : { msLeft, left }));
    };
    tick();
    const timer = setInterval(tick, 50);
    return () => clearInterval(timer);
  }, [msLeft]);
  if (msLeft === null) return null;
  return seen.msLeft === msLeft ? seen.left : full;
}

/** Cyfra obok wieżyczki, czytelna ze stołu. */
function Digit({ left }: { left: number }) {
  useEffect(() => {
    if (left >= 1 && left <= LAST_SECONDS) navigator.vibrate?.(VIBRATE.count);
  }, [left]);
  return (
    <div role="timer" aria-label={`Zostało ${left} s`} className="w-24 text-center">
      <span key={left} className={`block font-mono text-[112px] leading-none font-bold tracking-[-0.06em] tabular-nums ${left <= LAST_SECONDS ? "animate-[mafia-tick_0.3s_ease-out]" : ""}`}>
        {left}
      </span>
    </div>
  );
}

export function PiecSekund({ view: v, me, color, nick, onMove, canMove, msLeft }: TableProps & { view: PiecSekundView; msLeft: number | null }) {
  const { phase, round, players, speaker, judge, queue } = v;
  const key = `${round}:${phase}`;
  // Animacje i drgania dotyczą tylko zmian widzianych na żywo; po odświeżeniu wszystko już stoi.
  const [first] = useState(key);
  const live = key !== first;
  useAwake(phase !== "over");
  const left = useSeconds(phase === "play" ? msLeft : null);

  const seen = useRef(key);
  useEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    if (phase === "play") navigator.vibrate?.(VIBRATE.go);
    if (phase === "check" && speaker === me) navigator.vibrate?.(VIBRATE.buzzer);
    if (phase !== "ready" || v.previous !== me || v.last === null) return;
    if (v.last) navigator.vibrate?.(VIBRATE.guessed);
    else navigator.vibrate?.(VIBRATE.passed);
  }, [key]);

  // Kto właśnie ocenił, nie zaczyna przypadkiem swojej tury drugim dotknięciem.
  const [guarded, setGuarded] = useState<string | null>(null);
  const guard = guarded !== null && phase === "ready" && guarded !== key;
  useEffect(() => {
    if (!guard) return;
    const timer = setTimeout(() => setGuarded(null), GUARD_MS);
    return () => clearTimeout(timer);
  }, [guard]);

  const paint = (id: string) => color(id) ?? "var(--color-fg-muted)";
  const figure = (id: string, className: string, talk = false) => <Spy shape={players.indexOf(id)} side="majority" talk={talk} color={paint(id)} className={className} />;
  const ink = paint(speaker);
  const mine = speaker === me;
  /** Mówiący z wieżyczką; na jego świecącym telefonie postać jest ciemniejsza od tła. */
  const holder = (lit: boolean, extra: { msLeft?: number | null; flip?: boolean; talk?: boolean; panic?: boolean } = {}) => (
    <Holder key={round} shape={players.indexOf(speaker)} color={lit ? `color-mix(in srgb, ${ink} 55%, var(--color-bg))` : ink} cap={lit ? "var(--color-raised)" : ink} className="h-full" {...extra} />
  );
  const turn = `Kolejka ${Math.ceil(round / players.length)} z ${PIEC_SEKUND_ROTATIONS}`;
  const judging = judge === me ? "ty" : nick(judge);
  // Sędzia zwykle odpowiada jako następny, ale nie w ostatniej turze ani wtedy, gdy ktoś przed nim właśnie wrócił.
  const role = queue[0] === judge ? "Ocenia i mówi potem" : "Ocenia";
  const mark = (ok: boolean) => {
    setGuarded(key);
    onMove({ type: "mark", round, ok });
  };

  if (phase === "over") {
    return (
      <section className="tile my-auto flex items-center gap-3 p-4" role="status">
        {figure(speaker, "size-16 shrink-0")}
        <div className="min-w-0">
          <p className="truncate text-sm text-fg-muted">Ostatnia tura · {nick(speaker)}</p>
          <p className="text-balance text-lg font-bold leading-tight">{v.prompt ?? "Tura pominięta"}</p>
          {v.prompt && <p className="text-sm font-semibold">{v.last ? "Zaliczone · +1 pkt" : "Bez punktu"}</p>}
        </div>
      </section>
    );
  }

  /** Werdykt poprzedniej tury: gest na postaci tej osoby. */
  const verdict = v.previous && v.last !== null && (
    <p role="status" key={`werdykt-${round}`} className={`flex items-center gap-2 overflow-hidden rounded-tile bg-surface px-3 pt-2 ${live ? "animate-[row-in_0.22s_var(--ease-settle)]" : ""}`}>
      <span className={`origin-bottom ${live ? (v.last ? "animate-[rz-hop_0.45s_var(--ease-settle)_0.2s_both]" : "animate-[ps-droop_0.9s_ease-in-out_0.2s]") : ""}`}>{figure(v.previous, "size-12")}</span>
      <span className="min-w-0 flex-1 truncate pb-2 font-semibold">{v.previous === me ? "Twoja odpowiedź" : nick(v.previous)}</span>
      <b className={`flex shrink-0 items-center gap-1 pb-2 ${v.last ? "" : "text-fg-muted"}`}>
        {v.last && <Check size={20} weight="bold" className="text-success" aria-hidden />}
        {v.last ? "+1 pkt" : "bez punktu"}
      </b>
    </p>
  );

  const later = [...new Set(queue)].filter((id) => id !== judge && id !== speaker);
  let body;
  if (phase === "ready" && mine) {
    body = (
      <section role="status" className="flex flex-1 flex-col text-bg">
        <p className="text-sm font-semibold">{turn}</p>
        <h2 className="text-[60px] leading-none font-extrabold tracking-[-0.04em] whitespace-nowrap">Twoja kolej</h2>
        <p className="mt-2 text-lg font-semibold leading-snug">Wymień 3 przykłady w {PIEC_SEKUND_SECONDS.play} sekund. Zadanie pokaże się po starcie.</p>
        <div className={`relative mt-3 mb-1 min-h-40 flex-1 ${live ? "animate-[card-in_0.35s_ease-out]" : ""}`}>
          <div className="absolute inset-0 flex justify-center">{holder(true)}</div>
        </div>
        <p className="-mb-1 truncate text-center text-lg font-bold">Ocenia {nick(judge)}</p>
      </section>
    );
  } else if (phase === "ready") {
    body = (
      <section className="flex flex-1 flex-col gap-2 [@media(min-height:760px)]:gap-4">
        {verdict}
        <div key={round} role="status" className={`relative rounded-tile px-4 pt-3 pb-4 text-bg ${live ? "animate-[card-in_0.35s_ease-out]" : ""}`} style={{ backgroundColor: ink }}>
          <p className="text-sm font-semibold">{turn} · Teraz mówi</p>
          <h2 className={`font-extrabold leading-none tracking-[-0.03em] wrap-anywhere ${nameSize(nick(speaker))}`}>{nick(speaker)}</h2>
          <svg viewBox="0 0 24 16" className="absolute top-full left-14 -mt-px h-4 w-6" style={{ fill: ink }} aria-hidden><path d="M0 0 H24 L2 16 Z" /></svg>
        </div>
        <div className="flex items-end gap-3">
          <div className="-mb-3 h-34 shrink-0 [@media(min-height:760px)]:h-60">{holder(false)}</div>
          <div className={`mb-1 min-w-0 flex-1 rounded-tile px-3 pt-2.5 leading-tight ${judge === me ? "text-bg" : "bg-surface"}`} style={judge === me ? { backgroundColor: paint(me) } : undefined}>
            <span className={`block text-sm ${judge === me ? "font-semibold" : "text-fg-muted"}`}>{role}</span>
            <b className={`line-clamp-2 font-extrabold tracking-[-0.02em] wrap-anywhere ${judge === me ? "text-[28px]" : judging.length > 9 ? "text-base" : "text-[22px]"}`}>{judging}</b>
            {figure(judge, "mx-auto size-14 [@media(min-height:760px)]:size-28")}
          </div>
        </div>
        {later.length > 0 && (
          <ol className="flex justify-center gap-2 border-t-2 pt-3" style={{ borderColor: ink }} aria-label="Dalsza kolejność">
            {later.map((id) => (
              <li key={id} className="flex min-w-0 max-w-20 flex-1 flex-col items-center">
                {figure(id, "size-10 [@media(min-height:760px)]:size-16")}
                <span className="w-full truncate text-center text-sm font-semibold">{id === me ? "ty" : nick(id)}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    );
  } else {
    const play = phase === "play";
    const read = phase === "read";
    const lit = (read || play) && mine;
    body = (
      <section className={`flex flex-1 flex-col gap-3 ${lit ? "text-bg" : ""}`}>
        <div role="status" className={lit ? "" : "rounded-tile px-4 pt-3 pb-4 text-bg"} style={lit ? undefined : { backgroundColor: ink }}>
          <p className="truncate text-sm font-semibold">{mine ? (play || read ? "Wymień trzy" : "Twoje zadanie") : play ? `${nick(speaker)} wymienia trzy` : `${nick(speaker)} · trzy przykłady`}</p>
          <h2 className={`font-extrabold leading-[1.02] tracking-[-0.03em] text-balance ${promptSize(v.prompt ?? "")}`}>{v.prompt}</h2>
        </div>
        <div className="relative min-h-44 flex-1">
          <div className="absolute inset-0 my-auto flex max-h-80 items-center justify-center gap-3">
            {holder(lit, play ? { msLeft, flip: live, talk: true, panic: left !== null && left <= PANIC_SECONDS } : {})}
            {play ? (
              <Digit left={left ?? 0} />
            ) : read ? (
              <p className="w-24 text-center text-[30px] font-extrabold leading-none tracking-[-0.03em]">Czytaj</p>
            ) : (
              <div className="min-w-0 max-w-36 flex-1">
                <p className={`text-[30px] font-extrabold leading-none tracking-[-0.03em] ${live ? "animate-[row-in_0.22s_var(--ease-settle)]" : ""}`}>Koniec czasu</p>
                <p className="mt-2 text-lg font-semibold leading-snug wrap-anywhere">{judge === me ? "Padły trzy różne odpowiedzi?" : `Ocenia ${nick(judge)}`}</p>
              </div>
            )}
          </div>
        </div>
        {/* Reszta stołu zagląda od dołu i patrzy na mówiącego. */}
        <div className="-mb-3 flex justify-center gap-1" aria-hidden>
          {players.filter((id) => id !== speaker && !v.absent.includes(id)).map((id) => (
            <Spy key={id} shape={players.indexOf(id)} side="majority" color={lit ? `color-mix(in srgb, ${ink} 55%, var(--color-bg))` : paint(id)} className="size-14" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <>
      {/* Tło w kolorze mówiącego na każdym telefonie, a jego własny świeci cały, dopóki ma mówić. */}
      <div className="bf-flood transition-colors duration-300" style={{ backgroundColor: `color-mix(in srgb, ${ink} 20%, var(--color-bg))` }} aria-hidden />
      {mine && phase !== "check" && <div className={`bf-flood ${live ? "bf-flood-in" : ""}`} style={{ backgroundColor: ink }} aria-hidden />}
      {body}
      <StickyBar className="mt-auto">
        {phase === "ready" && mine ? (
          <button type="button" className="btn btn-player w-full" style={{ backgroundColor: ink }} disabled={!canMove || guard} onClick={() => onMove({ type: "start", round })}>
            Start
          </button>
        ) : phase === "check" && judge === me ? (
          <div className="grid w-full grid-cols-2 gap-4">
            <button type="button" className="btn min-h-18 bg-raised text-[17px]" disabled={!canMove} onClick={() => mark(false)}>
              <X size={24} weight="bold" aria-hidden /> Nie
            </button>
            <button type="button" className="btn btn-player min-h-18" style={{ backgroundColor: paint(me) }} disabled={!canMove} onClick={() => mark(true)}>
              <Check size={24} weight="bold" aria-hidden /> Zalicz
            </button>
          </div>
        ) : (
          <TrayNote>
            {phase === "read" ? (mine ? "Zaraz rusza zegar" : judge === me ? <><b>Ty oceniasz.</b> Zaraz rusza zegar</> : "Zaraz rusza zegar")
              : phase === "play" ? (mine ? "Mów na głos" : judge === me ? <><b>Ty oceniasz.</b> Licz odpowiedzi</> : "Słuchaj odpowiedzi")
              : phase === "ready" ? (judge === me ? <><b>Ty oceniasz.</b> Zaraz start</> : "Zaraz start")
              : mine ? "Czekasz na ocenę" : "Czekamy na ocenę"}
          </TrayNote>
        )}
      </StickyBar>
    </>
  );
}
