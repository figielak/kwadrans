import { RYBY_SPECIES, type RybyAlbumEntry, type RybyGear, rybyMedal, type RybyRecordsView, rybySpecies, type RybySpeciesId, type RybyWater } from "@kwadrans/games";
import { CaretLeft, CaretRight, Crown, X } from "@phosphor-icons/react";
import { useCallback, useEffect, useRef } from "react";
import { LIVES, medalGoal, medalShares, TO_MEDAL } from "./rybyAlbum.ts";
import { GoFishing } from "./RybyAlbumStopka.tsx";
import { RYBY_MEDALS, RYBY_SCENES } from "./colors.ts";
import { drawGlow, placeFish } from "./rybyDraw.ts";
import { Film, type Frame } from "./RybyFilm.tsx";
import { easeOut, reducedMotion } from "./rybyFx.ts";
import { drawUnder } from "./rybyGlebia.ts";
import { RybyMedal } from "./RybyMedal.tsx";
import { holderText } from "./rybyRekordy.ts";
import { cm } from "./rybyShow.ts";

const RARITY = { common: "Pospolita", uncommon: "Niepospolita", rare: "Rzadka", legendary: "Legendarna" } as const;
/** Tyle px w bok zmienia rybę; mniej to dotknięcie albo powrót na miejsce. */
const SWIPE = 56;
const ENTER_S = 0.45;
const SPIN_S = 0.8;
const day = (at: number) => new Date(at).toLocaleDateString("pl", { day: "numeric", month: "long", year: "numeric" });

/** Gdzie moja najdłuższa stoi między najkrótszą a najdłuższą w gatunku, z progami medali. */
function Scale({ id, mm }: { id: RybySpeciesId; mm: number }) {
  const [min, max] = rybySpecies(id).mm;
  const shares = medalShares(id);
  const goal = medalGoal(id, mm);
  return (
    <div className="grid gap-2">
      <div className="relative mx-2 my-1.5 h-2.5 rounded-full bg-line-2" aria-hidden>
        <div className="h-full min-w-2.5 rounded-full bg-fg" style={{ width: `${((mm - min) / (max - min)) * 100}%` }} />
        {(["bronze", "silver", "gold"] as const).map((medal) => (
          <span key={medal} className="absolute top-1/2 size-5 -translate-1/2 rounded-full border-3 border-surface" style={{ left: `${shares[medal] * 100}%`, background: RYBY_MEDALS[medal] }} />
        ))}
      </div>
      <p className="text-center text-sm">
        {goal ? (
          <>
            Jeszcze <span className="font-mono font-bold tabular-nums">{cm(goal.missing)}</span> do {TO_MEDAL[goal.medal]}
          </>
        ) : (
          "Najwyższy medal w tym gatunku"
        )}
      </p>
    </div>
  );
}

/** Czyj jest rekord gatunku; mój ma koronę. */
const Holder = ({ record }: { record: Props["record"] }) =>
  record && (
    <p className="flex items-center justify-center gap-1.5 text-sm">
      {record.me && <Crown size={18} weight="fill" className="shrink-0 text-gold" aria-hidden />}
      <span className="[overflow-wrap:anywhere]">
        <span className="text-fg-muted">Rekord gatunku:</span> <b className="tabular-nums">{holderText(record)}</b>
      </span>
    </p>
  );

type Props = {
  id: RybySpeciesId;
  mine: ReadonlyMap<RybySpeciesId, RybyAlbumEntry>;
  /** Rekord gatunku wśród wszystkich graczy, gdy ktoś go już złowił. */
  record?: RybyRecordsView["records"][number];
  gear: RybyGear;
  onGo: (id: RybySpeciesId) => void;
  onClose: () => void;
  onSail: (water: RybyWater) => void;
  onShop: () => void;
};

/** Jedna ryba na cały ekran: płynie za palcem, przesunięcie zmienia gatunek, dotknięcie ją płoszy. */
export function RybyPodglad({ id, mine, record, gear, onGo, onClose, onSail, onShop }: Props) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const { name, water, rarity } = rybySpecies(id);
  const entry = mine.get(id);
  const gold = !!entry && rybyMedal(id, entry.mm) === "gold";
  const caught = !!entry;
  const at = RYBY_SPECIES.findIndex((s) => s.id === id);
  /** Z której strony wpływa ryba; 0 przy otwarciu. */
  const from = useRef(0);
  const drag = useRef({ start: null as number | null, dx: 0, spin: false });
  const go = (step: 1 | -1) => {
    from.current = step;
    onGo(RYBY_SPECIES[(at + step + RYBY_SPECIES.length) % RYBY_SPECIES.length].id);
  };
  useEffect(() => {
    dialog.current?.showModal();
    // Lista pod oknem nie przewija się razem z rybą.
    const { overflow } = document.documentElement.style;
    document.documentElement.style.overflow = "hidden";
    return () => void (document.documentElement.style.overflow = overflow);
  }, []);

  const draw = useCallback<Frame>(
    (() => {
      let x = 0;
      let spun = -Infinity;
      return (c, { width, height, time, dt }) => {
        const d = drag.current;
        if (d.spin) {
          d.spin = false;
          spun = time;
        }
        x += (d.dx - x) * Math.min(1, dt / 70);
        drawUnder(c, { water, width, height, time, share: caught ? (gold ? 1 : 0.7) : 0.1 });
        const enter = reducedMotion ? 0 : (1 - easeOut(Math.min(1, time / ENTER_S))) * from.current * width;
        const length = Math.min(width * 0.8, 380);
        const spin = Math.min(1, (time - spun) / SPIN_S);
        const quick = spin < 1;
        const turn = Math.cos(easeOut(spin) * Math.PI * 2);
        const [fx, fy] = [width / 2 + x + enter, height * 0.52 + Math.sin(time * 1.5) * 5 - Math.sin(spin * Math.PI) * 18];
        if (caught && (gold || rarity === "rare" || rarity === "legendary")) drawGlow(c, id, fx, fy, length * 0.62, time, 0.9);
        if (quick) {
          c.save();
          c.strokeStyle = RYBY_SCENES[water].light;
          c.lineWidth = 1.6;
          c.globalAlpha = 1 - spin;
          for (let i = 0; i < 16; i++) {
            c.beginPath();
            c.arc(fx + Math.cos(i * 2.4) * length * (0.2 + spin * 0.4), fy + Math.sin(i * 2.4) * length * 0.25 - spin * 60, 2 + (i % 4) * 1.6, 0, Math.PI * 2);
            c.stroke();
          }
          c.restore();
        }
        if (!caught) c.globalAlpha = 0.75;
        placeFish(
          c, id, fx, fy, length, x * 0.0012 + Math.sin(time * 1.1) * 0.03, Math.abs(turn) < 0.1 ? 0.1 : turn,
          { phase: time * (quick ? 16 : 3.4), amp: quick ? 1 : 0.7, flap: Math.sin(time * 2.6) * 0.7, gape: 0.3 + 0.3 * Math.sin(time * 2.2) },
          caught ? undefined : RYBY_SCENES.veil,
        );
        c.globalAlpha = 1;
      };
    })(),
    [id, water, rarity, caught, gold],
  );

  return (
    <dialog
      ref={dialog}
      aria-label={entry ? name : "Nieznana ryba"}
      className="mx-auto my-0 h-dvh max-h-none w-full max-w-md bg-surface p-0 text-fg outline-none open:flex open:flex-col"
      onClose={onClose}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
    >
      <div
        className="relative min-h-0 grow touch-none overflow-hidden"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current.start = e.clientX;
        }}
        onPointerMove={(e) => {
          if (drag.current.start !== null) drag.current.dx = e.clientX - drag.current.start;
        }}
        onPointerUp={() => {
          const { start, dx } = drag.current;
          drag.current.start = null;
          drag.current.dx = 0;
          if (start === null) return;
          if (Math.abs(dx) >= SWIPE) go(dx < 0 ? 1 : -1);
          else if (Math.abs(dx) < 8 && !reducedMotion) drag.current.spin = true;
        }}
        onPointerCancel={() => {
          drag.current.start = null;
          drag.current.dx = 0;
        }}
      >
        <Film draw={draw} still={reducedMotion} at={4} className="absolute inset-0 size-full" />
      </div>
      <button type="button" className="press absolute top-[calc(var(--top)-0.75rem)] right-3 grid size-12 place-items-center rounded-icon bg-bg/80" aria-label="Zamknij" onClick={() => dialog.current?.close()}>
        <X size={22} weight="bold" aria-hidden />
      </button>
      <div className="grid shrink-0 gap-3 p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        <div key={id} className="grid min-h-44 animate-[row-in_0.22s_ease-out] content-center gap-3" aria-live="polite">
          {entry ? (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl leading-tight font-extrabold">{name}</h2>
                  <p className="text-sm text-fg-muted">{RARITY[rarity]}</p>
                </div>
                <div className="grid justify-items-end">
                  <p className="font-mono text-xl font-bold whitespace-nowrap tabular-nums">{cm(entry.mm)}</p>
                  <RybyMedal species={id} mm={entry.mm} />
                </div>
              </div>
              <Scale id={id} mm={entry.mm} />
              <p className="flex justify-between text-sm text-fg-muted">
                <span>
                  Złowione: <span className="font-mono font-bold text-fg tabular-nums">{entry.count}</span>
                </span>
                <span>Pierwsza: {day(entry.firstAt)}</span>
              </p>
              <Holder record={record} />
            </>
          ) : (
            <div className="grid justify-items-center gap-3 text-center">
              <div>
                <h2 className="text-2xl font-extrabold">Nieznana ryba</h2>
                <p className="text-fg-muted">{LIVES[water]}</p>
              </div>
              <Holder record={record} />
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <button type="button" className="press grid size-13.5 shrink-0 place-items-center rounded-icon bg-raised" aria-label="Poprzednia ryba" onClick={() => go(-1)}>
            <CaretLeft size={22} weight="bold" aria-hidden />
          </button>
          <GoFishing short water={water} gear={gear} className="btn-primary min-w-0 grow px-2" onSail={onSail} onShop={onShop} />
          <button type="button" className="press grid size-13.5 shrink-0 place-items-center rounded-icon bg-raised" aria-label="Następna ryba" onClick={() => go(1)}>
            <CaretRight size={22} weight="bold" aria-hidden />
          </button>
        </div>
      </div>
    </dialog>
  );
}
