import { ROOM_CODE_ALPHABET, RYBY_SPECIES, type RybyGear, type RybyPlayerState } from "@kwadrans/games";
import { type ReactNode, useEffect, useState } from "react";
import { savedNick } from "../net.ts";
import { RYBY_CARD } from "./colors.ts";
import { pride } from "./rybyAlbum.ts";
import { reducedMotion } from "./rybyFx.ts";
import { CountUp } from "./RybyLicznik.tsx";
import { Ryba } from "./RybyRyba.tsx";
import { GEAR_ITEMS, LEVELS, money } from "./rybySklep.ts";
import { GearIcon } from "./RybyTowar.tsx";

/** Długość kodu z serwera (`CODE_LENGTH` w apps/server/src/ryby.ts). */
export const CODE_LENGTH = 6;
const START: RybyGear = { rod: 1, float: 1, boat: 1, sonar: 1 };
const C = RYBY_CARD;

/** Bęben kręci się co najmniej tyle, a każdy następny staje chwilę później. */
const REEL_MS = 260;
const REEL_STEP_MS = 90;
const TICK_MS = 55;

/** Kod na bębnach: kręcą się, dopóki kodu nie ma, a nowy zatrzymuje je po kolei. */
export function Bebny({ code }: { code: string | null }) {
  const [shown, setShown] = useState<string>(reducedMotion && code ? code : "······");
  useEffect(() => {
    if (reducedMotion) return setShown(code ?? "······");
    const start = performance.now();
    const spin = () => {
      const stopped = code ? Math.floor((performance.now() - start - REEL_MS) / REEL_STEP_MS) + 1 : 0;
      setShown(Array.from({ length: CODE_LENGTH }, (_, i) => (code && i < stopped ? code[i] : ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)])).join(""));
      if (stopped >= CODE_LENGTH) clearInterval(timer);
    };
    const timer = setInterval(spin, TICK_MS);
    return () => clearInterval(timer);
  }, [code]);
  const done = !!code && shown === code;
  return (
    <p className="flex justify-center gap-1 font-mono text-[28px] font-bold tabular-nums select-all" data-code>
      <span className="sr-only">{code ?? "Wczytuję kod"}</span>
      {[...shown].map((char, i) => (
        <span key={i} className={`grid h-13 w-10 place-items-center rounded-card select-none ${done || (code && char === code[i]) ? "" : "opacity-55"}`} style={{ background: C.ink, color: C.paper }} aria-hidden>
          {char}
        </span>
      ))}
    </p>
  );
}

const Band = ({ children }: { children: ReactNode }) => (
  <div className="flex items-center justify-between gap-3 px-3.5 py-1.5 text-sm font-bold" style={{ background: C.band, color: C.bandInk }}>
    <span className="whitespace-nowrap">Karta wędkarska</span>
    {children}
  </div>
);
const FACE = "absolute inset-0 flex flex-col overflow-hidden rounded-tile border-2 backface-hidden";
const PAPER = { background: C.paper, borderColor: C.edge, color: C.ink };

/** Karta, zanim przyjdą dane: samo miejsce na nie. */
export const PustaKarta = () => (
  <div className="relative h-48 w-full" aria-hidden>
    <div className={FACE} style={PAPER}>
      <Band>{null}</Band>
      <div className="flex min-h-0 grow items-center gap-3 px-3.5">
        <span className="h-22 w-31 shrink-0 -rotate-2 rounded-card border-4" style={{ background: C.photo, borderColor: C.frame }} />
        <span className="grid grow gap-3">
          <span className="h-5 w-24 rounded-pip" style={{ background: C.edge }} />
          <span className="h-5 w-16 rounded-pip" style={{ background: C.edge }} />
        </span>
      </div>
    </div>
  </div>
);

type Props = {
  /** Null: karta dla nowego gracza. */
  state: RybyPlayerState | null;
  /** Strona z kodem; bez niej karta się nie odwraca. */
  back?: { code: string | null; stamp: number; shown: boolean };
  /** Liczby dobiegają od zera, gdy karta dopiero przyszła. */
  arriving?: boolean;
};

/** Mój postęp jako karta wędkarska: z przodu dorobek ze zdjęciem najlepszej ryby, z tyłu kod. */
export function Karta({ state, back, arriving = false }: Props) {
  const album = state?.album ?? [];
  const gear = state?.save.gear ?? START;
  const best = pride(album);
  const nick = state?.nick ?? (savedNick() || "Nowy wędkarz");
  const flipped = !!back?.shown;
  return (
    <div className="relative h-48 w-full perspective-[1100px]">
      <div className={`relative size-full transition-transform duration-500 ease-settle transform-3d ${flipped ? "rotate-y-180" : ""}`}>
        <div className={FACE} style={PAPER} aria-hidden={flipped}>
          <Band>
            <span className="min-w-0 truncate">{nick}</span>
          </Band>
          <div className="flex min-h-0 grow items-center gap-3 px-3.5">
            <span className="grid h-22 w-31 shrink-0 -rotate-2 place-items-center overflow-hidden rounded-card border-4" style={{ background: C.photo, borderColor: C.frame }}>
              <Ryba id={best?.species ?? "karp"} length={96} silhouette={best ? undefined : C.band} />
            </span>
            <dl className="grid min-w-0 grow gap-1">
              <div>
                <dt className="text-xs font-semibold" style={{ color: C.soft }}>
                  Monety
                </dt>
                <dd className="font-mono text-xl leading-tight font-bold whitespace-nowrap tabular-nums [word-spacing:-0.35em]">
                  <CountUp from={arriving ? 0 : (state?.save.coins ?? 0)} to={state?.save.coins ?? 0} show={money} />
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold" style={{ color: C.soft }}>
                  Gatunki
                </dt>
                <dd className="font-mono text-xl leading-tight font-bold tabular-nums">
                  <CountUp from={arriving ? 0 : album.length} to={album.length} />/{RYBY_SPECIES.length}
                </dd>
              </div>
            </dl>
          </div>
          <div className="flex gap-1.5 px-3.5 pb-2.5" role="img" aria-label={`Sprzęt: ${GEAR_ITEMS.map((item) => LEVELS[item][gear[item] - 1].name).join(", ")}`}>
            {GEAR_ITEMS.map((item) => (
              <GearIcon key={`${item}${gear[item]}`} item={item} level={gear[item]} size={36} />
            ))}
          </div>
        </div>
        {back && (
          <div className={`${FACE} rotate-y-180`} style={PAPER} aria-hidden={!flipped}>
            <Band>
              <span>Kod postępu</span>
            </Band>
            <div className="relative grid min-h-0 grow content-start gap-2 px-3 pt-4">
              <Bebny code={back.code} />
              <p className="text-center text-xs leading-snug font-semibold text-pretty" style={{ color: C.soft }}>
                Postęp jest na tym urządzeniu, a nie na koncie. Kod przeniesie go na inne.
              </p>
              {back.stamp > 0 && (
                <span
                  key={back.stamp}
                  className="absolute right-4 bottom-2.5 -rotate-9 animate-[ryby-stamp_0.3s_ease-in] rounded-pip border-3 px-2 text-base font-extrabold"
                  style={{ borderColor: C.stamp, color: C.stamp, background: C.paper }}
                  aria-hidden
                >
                  Skopiowano
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Sześć pól na kod; niewidoczne pole tekstowe leży na nich, więc wklejanie i klawiatura telefonu działają zwyczajnie. */
export function PoleKodu({ id, value, error, misses, onChange }: { id: string; value: string; error: boolean; misses: number; onChange: (text: string) => void }) {
  return (
    <div className="relative">
      <input
        id={id}
        className="peer absolute inset-0 z-10 size-full cursor-text text-base opacity-0"
        value={value}
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
        aria-invalid={error}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => onChange(e.target.value)}
        // Wklejony kod zastępuje to, co było.
        onPaste={(e) => {
          e.preventDefault();
          onChange(e.clipboardData.getData("text"));
        }}
        // Znaki dopisują się na końcu, więc kursor nie może zostać w środku.
        onSelect={(e) => e.currentTarget.selectionStart === e.currentTarget.selectionEnd && e.currentTarget.setSelectionRange(value.length, value.length)}
      />
      {/* Klucz powtarza potrząśnięcie po każdej odmowie, a pole nad nim zostaje, więc klawiatura się nie chowa. */}
      <div key={misses} className={`grid grid-cols-6 gap-1.5 rounded-btn ${misses && error ? "animate-[shake_0.3s_ease-out]" : ""} peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-accent`} aria-hidden>
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <span key={i} className={`grid h-14 place-items-center rounded-chip border-[1.5px] bg-bg font-mono text-2xl font-bold tabular-nums ${error ? "border-warning" : i === value.length ? "border-accent" : "border-fg-subtle"}`}>
            {value[i] && (
              <span key={value[i]} className="animate-[stone-pop_0.35s_ease-out]">
                {value[i]}
              </span>
            )}
          </span>
        ))}
      </div>
    </div>
  );
}
