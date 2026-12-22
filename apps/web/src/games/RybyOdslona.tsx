import { type RybyCatch, type RybyGear, rybySpecies } from "@kwadrans/games";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useShow } from "../screens/motion.ts";
import { VIBRATE } from "../vibrate.ts";
import { RYBY_LOOKS } from "./colors.ts";
import { CAUGHT_LENGTH, drawGlow, placeFish } from "./rybyDraw.ts";
import { Backdrop, type Shoot } from "./RybyFilm.tsx";
import { easeOut, reducedMotion } from "./rybyFx.ts";
import { createCamera, sceneTime } from "./rybyKamera.ts";
import { drawShore } from "./rybySprzet.ts";
import { Water } from "./RybyHol.tsx";

/** Jak długo ryba jest sama na ekranie, zanim wejdą nazwa i liczby. Pierwsze dotknięcie kończy pokaz. */
const SHOW_MS = { common: 0, uncommon: 0, rare: 1400, legendary: 2900 } as const;
/** Chwila, w której legendarny cień nabiera kolorów, i rzadka ryba rozbłyska. */
const FLASH_MS = { common: 0, uncommon: 0, rare: 500, legendary: 1500 } as const;
const FLASH_FADE_MS = 500;
const SPIN_MS = 900;
const SPINS = { common: 0, uncommon: 0, rare: 1, legendary: 2 } as const;
const RARITY_NAME = { common: null, uncommon: "Niepospolita", rare: "Rzadka", legendary: "Legendarna" } as const;
const RAYS = 10;

/** Promienie za rybą, gasną ku brzegom. */
function drawRays(c: CanvasRenderingContext2D, color: string, x: number, y: number, r: number, time: number, power: number) {
  const light = c.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, `${color}00`);
  c.save();
  c.globalAlpha = 0.3 * power;
  c.fillStyle = light;
  c.beginPath();
  for (let i = 0; i < RAYS; i++) {
    const a = (i / RAYS) * Math.PI * 2 + time * 0.25;
    c.moveTo(x, y);
    c.arc(x, y, r, a, a + Math.PI / RAYS);
    c.closePath();
  }
  c.fill();
  c.restore();
}

/** Wyciągnięta ryba: pokaz zależny od rzadkości, a potem `children` pod rybą. */
export function Odslona({ fish: { species }, gear, children }: { fish: RybyCatch; gear: RybyGear; children: ReactNode }) {
  const { rarity, size, name, water } = rybySpecies(species);
  const [done, setDone] = useState(reducedMotion || !SHOW_MS[rarity]);
  const ended = useRef(done);
  const spot = useRef<HTMLDivElement | null>(null);
  const seat = useRef<number | null>(null);
  const { start, finish } = useShow();

  useEffect(() => {
    if (SHOW_MS[rarity] && reducedMotion) navigator.vibrate?.(VIBRATE.reveal);
    if (ended.current) return;
    const flash = setTimeout(() => navigator.vibrate?.(VIBRATE.reveal), FLASH_MS[rarity]);
    const end = setTimeout(finish, SHOW_MS[rarity]);
    start(
      () => {
        ended.current = true;
        setDone(true);
      },
      () => {
        clearTimeout(flash);
        clearTimeout(end);
      },
    );
    // Pokaz rusza raz, na wejściu; `start` i `finish` trzymają stan w refie.
  }, [rarity]);

  const camera = useMemo(() => createCamera("haul"), []);
  const draw = useCallback<Shoot>(
    (c, view) => {
      const { width, height, above, below, shift, time, dt, ink } = view;
      const cover = () => c.fillRect(-20, -above, width + 40, height + above + below);
      const now = ended.current ? Infinity : time * 1000;
      const since = now - FLASH_MS[rarity];
      const target = spot.current ? spot.current.offsetTop + spot.current.offsetHeight / 2 - shift : height / 2;
      // Hol skończył lot na tej wysokości; ryba dojeżdża stąd na swoje miejsce.
      const y = reducedMotion ? target : (seat.current ??= height * 0.42) + (target - (seat.current ?? 0)) * Math.min(1, dt / 90);
      seat.current = y;
      const x = width / 2;
      const { side } = RYBY_LOOKS[species];
      const dark = since < 0 && rarity === "legendary";
      const length = CAUGHT_LENGTH[size] * (dark ? 0.86 + 0.14 * easeOut(now / FLASH_MS.legendary) : 1);
      drawShore(c, water, gear, view, ink);
      // Ciemniejszy dół: na nim stoją nazwa i liczby.
      const shade = c.createLinearGradient(0, height * 0.3, 0, height * 0.6);
      shade.addColorStop(0, `${ink.bg}00`);
      shade.addColorStop(1, `${ink.bg}a6`);
      c.fillStyle = shade;
      c.globalAlpha = reducedMotion ? 1 : Math.min(1, time / 0.3);
      cover();
      c.globalAlpha = 1;
      const rare = rarity === "rare" || rarity === "legendary";
      if (rare) {
        c.globalAlpha = 0.45 * Math.min(1, ended.current ? 1 : now / 300);
        c.fillStyle = ink.bg;
        cover();
        c.globalAlpha = 1;
        const power = since < 0 ? (dark ? 0.7 * (now / FLASH_MS.legendary) : 0) : 1;
        drawRays(c, side, x, y, height * 0.6, time, power);
        drawGlow(c, species, x, y, length * 0.8, time, power, since < 0 ? 0 : rarity === "legendary" ? 1 : 0.6);
      }
      const p = Math.min(1, Math.max(0, since / SPIN_MS));
      const turn = Math.cos(easeOut(p) * SPINS[rarity] * Math.PI * 2);
      placeFish(
        c, species, x + (dark ? Math.sin(time * 40) * 1.6 : 0), y + Math.sin(time * 1.8) * 3, length, Math.sin(time * 1.3) * 0.03,
        // W połowie obrotu ryba jest wąska, ale nie znika.
        Math.abs(turn) < 0.08 ? 0.08 : turn,
        { phase: time * 3.2, amp: 0.55, flap: Math.sin(time * 2.6) * 0.7, gape: 0.35 + 0.35 * Math.sin(time * 3) },
        dark ? ink.bg : undefined,
      );
      if (rare && since >= 0 && since < FLASH_FADE_MS) {
        c.globalAlpha = (rarity === "legendary" ? 0.75 : 0.3) * (1 - since / FLASH_FADE_MS);
        c.fillStyle = RYBY_LOOKS.light;
        cover();
        c.globalAlpha = 1;
      }
    },
    [species, rarity, size, water, camera, gear],
  );

  return (
    <Water>
      <Backdrop camera={camera} draw={draw} label={done ? name : "Wyciągnięta ryba"} />
      <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center" role="status" data-shown={done}>
        <div ref={spot} className="shrink-0" style={{ height: CAUGHT_LENGTH[size] * 0.56 }} aria-hidden />
        {done && (
          <>
            <p className="mt-1 text-2xl font-extrabold">{name}</p>
            {RARITY_NAME[rarity] && <p className="font-semibold">{RARITY_NAME[rarity]}</p>}
            {children}
          </>
        )}
      </div>
    </Water>
  );
}
