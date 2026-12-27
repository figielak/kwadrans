import { RYBY_WATERS, type RybyAlbumEntry, rybyMedal, type RybySize, type RybySpeciesId, type RybyWater } from "@kwadrans/games";
import { useCallback, useEffect, useRef } from "react";
import { plural } from "../screens/format.ts";
import type { AlbumProps } from "./RybyAlbum.tsx";
import { speciesIn } from "./rybyAlbum.ts";
import { GoFishing, NextMedal } from "./RybyAlbumStopka.tsx";
import { RYBY_SCENES } from "./colors.ts";
import { drawGlow, placeFish } from "./rybyDraw.ts";
import { Film, type Frame } from "./RybyFilm.tsx";
import { easeOut, reducedMotion } from "./rybyFx.ts";
import { drawDepths } from "./rybyGlebia.ts";
import { RybyMedal } from "./RybyMedal.tsx";
import { cm, WATER_NAME } from "./rybyShow.ts";
import { cssPx } from "../screens/ui.tsx";

/** Wysokość rzędu i przesunięcie prawej kolumny: ryby pływają na różnych głębokościach, a nie w kratce. */
const ROW = 142;
const STAGGER = 62;
const SKY = 150;
/** Pierwsze łowisko ma nad sobą jeszcze nagłówek ekranu. */
const FIRST_SKY = 236;
const FOOT = 190;
const LENGTH: Record<RybySize, number> = { small: 88, medium: 112, big: 142 };
/** Nowa ryba: chwila cienia po wejściu na ekran, błysk, a między kolejnymi odstęp. */
const WAIT_S = 0.5;
const GAP_S = 0.55;
const FLASH_S = 0.9;

const spot = (i: number) => ({ u: (i % 2 ? 0.74 : 0.26) + [0, -0.02, 0.03, 0.01, -0.02, 0.02, 0.01, -0.01][i], y: Math.floor(i / 2) * ROW + (i % 2) * STAGGER + 66 });

function Fishery({ water, first, ...props }: AlbumProps & { water: RybyWater; first: boolean }) {
  const { mine, hidden, gear, header, onLit, onOpen, onSail, onShop } = props;
  const species = speciesIn(water);
  const entries = species.flatMap((s): RybyAlbumEntry[] => (mine.has(s.id) && !hidden.has(s.id) ? [mine.get(s.id)!] : []));
  // Nagłówek zaczyna się pod paskiem stanu, więc niebo pierwszego łowiska rośnie razem z nim.
  const horizon = first ? FIRST_SKY + Math.max(0, cssPx("--top") - 24) : SKY;
  const height = horizon + 4 * ROW + STAGGER + FOOT;
  const now = useRef({ mine, hidden });
  useEffect(() => {
    now.current = { mine, hidden };
  });
  /** Chwila, w której każda nowa ryba nabiera koloru. */
  const lit = useRef(new Map<RybySpeciesId, number>());
  const share = useRef(entries.length / species.length);

  const draw = useCallback<Frame>(
    (c, { width, time, dt }) => {
      const s = now.current;
      const { top } = c.canvas.getBoundingClientRect();
      const list = speciesIn(water);
      const caught = list.filter(({ id }) => s.mine.has(id) && !s.hidden.has(id)).length / list.length;
      // Woda jaśnieje płynnie, gdy dochodzi gatunek.
      share.current = reducedMotion || Math.abs(caught - share.current) < 0.002 ? caught : share.current + (caught - share.current) * Math.min(1, dt / 500);
      drawDepths(c, { water, width, height, horizon, time, share: share.current, above: first ? 0 : 50 });

      list.forEach(({ id, size }, i) => {
        const { u, y: down } = spot(i);
        const beat = time * (0.42 + (i % 3) * 0.07) + i * 1.9;
        const x = width * u + Math.sin(beat) * 12;
        const y = horizon + down + Math.sin(time * 0.9 + i * 1.3) * 4;
        // Ryba patrzy tam, dokąd płynie, i zawraca na końcu.
        const way = Math.max(-1, Math.min(1, Math.cos(beat) * 5));
        const turn = reducedMotion ? (i % 2 ? -1 : 1) : Math.abs(way) < 0.14 ? 0.14 : way;
        const length = LENGTH[size] * Math.min(1.15, width / 360);
        const pose = { phase: time * 4 + i, amp: 0.7, flap: Math.sin(time * 2.4 + i) * 0.6 };
        const entry = s.mine.get(id);

        if (entry && s.hidden.has(id) && !lit.current.has(id) && top + y > 60 && top + y < innerHeight - 90) lit.current.set(id, Math.max(time + WAIT_S, ...[...lit.current.values()].map((at) => at + GAP_S)));
        const at = lit.current.get(id);
        const since = at === undefined ? Infinity : time - at;
        if (at !== undefined && since >= 0 && s.hidden.has(id)) onLit(id);
        if (!entry || since < 0 || (at === undefined && s.hidden.has(id))) {
          const shiver = entry && since > -WAIT_S && since < 0 ? Math.sin(time * 46) * 2.2 : 0;
          c.globalAlpha = 0.62;
          placeFish(c, id, x + shiver, y, length, 0, turn, pose, RYBY_SCENES.veil);
          c.globalAlpha = 1;
          return;
        }
        const fresh = Math.max(0, 1 - since / FLASH_S);
        const star = rybyMedal(id, entry.mm) === "gold" ? 0.8 : 0;
        if (fresh || star) drawGlow(c, id, x, y, length * 0.75, time, Math.max(star, fresh * 2), Math.max(star, fresh));
        if (fresh) {
          const grow = easeOut(1 - fresh);
          c.save();
          c.strokeStyle = RYBY_SCENES[water].light;
          c.globalAlpha = fresh;
          c.lineWidth = 3 * fresh + 0.5;
          c.beginPath();
          c.ellipse(x, y, length * (0.3 + grow * 0.75), length * (0.2 + grow * 0.5), 0, 0, Math.PI * 2);
          c.stroke();
          for (let b = 0; b < 12; b++) {
            const a = b * 2.4;
            c.beginPath();
            c.arc(x + Math.cos(a) * length * grow * 0.7, y + Math.sin(a) * length * grow * 0.4 - grow * 30, 2 + (b % 3) * 1.5, 0, Math.PI * 2);
            c.stroke();
          }
          c.restore();
        }
        placeFish(c, id, x, y, length * (1 + 0.32 * fresh ** 2), 0, turn, fresh ? { ...pose, phase: time * 18, amp: 1 } : pose);
      });
    },
    [water, height, horizon, first, onLit],
  );

  const missing = species.length - entries.length;
  return (
    <section className={`relative -mx-4 ${first ? "-mt-[var(--top)]" : "-mt-3.5"}`} style={{ height }} aria-label={WATER_NAME[water]}>
      <Film draw={draw} still={reducedMotion} at={4} className="absolute inset-0 size-full" />
      {first && <div className="relative flex flex-col gap-1 px-4 pt-[var(--top)]">{header}</div>}
      <div className="absolute left-4 flex items-baseline gap-2.5 rounded-chip bg-bg/80 px-3 py-1.5" style={{ top: horizon - 58 }}>
        <h2 className="text-xl font-extrabold">{WATER_NAME[water]}</h2>
        <p className="font-mono text-sm font-bold tabular-nums" aria-label={`Gatunki: ${entries.length} z ${species.length}`}>
          {entries.length}/{species.length}
        </p>
      </div>
      <ul>
        {species.map(({ id, name }, i) => {
          const entry = hidden.has(id) ? undefined : mine.get(id);
          const { u, y } = spot(i);
          return (
            <li key={id} className="absolute w-[46%] -translate-x-1/2" style={{ left: `${u * 100}%`, top: horizon + y - 52, height: ROW - 6 }}>
              <button type="button" data-fish={id} className="press relative flex size-full flex-col items-center justify-end pb-1" aria-label={entry ? undefined : "Nieznana ryba"} onClick={() => onOpen(id)}>
                {entry ? (
                  <span key="mine" className="grid animate-[stone-pop_0.35s_ease-out] justify-items-center rounded-chip bg-bg/75 px-2.5 py-1 leading-tight">
                    <span className="text-sm font-bold">{name}</span>
                    <span className="flex items-center gap-1 font-mono text-[13px] whitespace-nowrap tabular-nums">
                      {cm(entry.mm)}
                      <RybyMedal species={id} mm={entry.mm} short />
                    </span>
                  </span>
                ) : (
                  <span className="grid size-8 place-items-center rounded-full bg-bg/60 font-bold">?</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="absolute inset-x-4 bottom-12 grid justify-items-center gap-2 text-center">
        <div className="rounded-chip bg-bg/80 px-3 py-1.5">
          <p className="font-bold">{missing ? `Brakuje: ${plural(missing, "gatunek", "gatunki", "gatunków")}` : "Komplet!"}</p>
          <NextMedal entries={entries} />
        </div>
        <GoFishing water={water} gear={gear} className="btn-ghost bg-bg px-6" onSail={onSail} onShop={onShop} />
      </div>
    </section>
  );
}

/** Album jako trzy łowiska jedno pod drugim: nurkuje się od stawu do głębiny, a woda jaśnieje z każdym gatunkiem. */
export function AlbumWoda(props: AlbumProps) {
  return RYBY_WATERS.map((water, i) => <Fishery key={water} water={water} first={i === 0} {...props} />);
}
