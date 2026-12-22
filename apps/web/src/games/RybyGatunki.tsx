import { RYBY_SPECIES, RYBY_WATERS, rybySpecies, type RybySpeciesId, type RybyTemperament, type RybyWater } from "@kwadrans/games";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { RYBY_LOOKS } from "./colors.ts";
import { drawFish, drawFx, drawWater, FISH_WIDTH, type RybyInk, rybyInk } from "./rybyDraw.ts";
import { createFx, easeOut, reducedMotion } from "./rybyFx.ts";
import { FISH_BOX, type FishPose, LOOKS, paintFish } from "./rybyLook.ts";
import { Ryba } from "./RybyRyba.tsx";
import { swim } from "./rybySwim.ts";
import { fitCanvas } from "./sloikDraw.ts";

// Wzornik 24 gatunków (27-09): /dev/ryby/gatunki, tylko w `pnpm dev`. Rysuje tym samym kodem co gra, więc to, co tu widać, trafi do holu i albumu.

const WATER_NAME: Record<RybyWater, string> = { staw: "Staw", jezioro: "Jezioro", glebina: "Głębina" };
const RARITY_NAME = { common: "pospolita", uncommon: "niepospolita", rare: "rzadka", legendary: "legendarna" } as const;
const SWIM: Record<RybyTemperament, string> = { calm: "spokojna", jerky: "nerwowa", diver: "nurkująca", stubborn: "uparta" };
/** Uderzenia ogonem w radianach na sekundę. */
const BEAT: Record<RybyTemperament, number> = { calm: 5, jerky: 9, diver: 6, stubborn: 3.6 };

const MODES = [
  { id: "swim", name: "Pływa" },
  { id: "fight", name: "Szarpie" },
  { id: "leap", name: "Wyskok" },
  { id: "caught", name: "Złowiona" },
] as const;
type Mode = (typeof MODES)[number]["id"];

type Frame = (c: CanvasRenderingContext2D, view: { width: number; height: number; time: number; dt: number; ink: RybyInk }) => void;

/** Canvas z własną pętlą; `still` rysuje jedną klatkę w chwili `at`. */
function Film({ draw, still = false, at = 0, className, label }: { draw: Frame; still?: boolean; at?: number; className: string; label?: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    const ink = rybyInk(canvas);
    const start = performance.now();
    let last = start;
    const paint = (now: number, time: number) => {
      const width = canvas.clientWidth;
      if (!canvas.width || !canvas.height) return;
      const ratio = canvas.width / width;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.clearRect(0, 0, width, canvas.clientHeight);
      draw(c, { width, height: canvas.clientHeight, time, dt: Math.min(100, Math.max(0, now - last)), ink });
      last = now;
    };
    const resize = new ResizeObserver(() => {
      fitCanvas(canvas);
      if (still) paint(last, at);
    });
    resize.observe(canvas);
    fitCanvas(canvas);
    let raf = 0;
    if (still) paint(start, at);
    else
      raf = requestAnimationFrame(function frame(now) {
        paint(now, Math.max(0, now - start) / 1000);
        raf = requestAnimationFrame(frame);
      });
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
    };
  }, [draw, still, at]);
  return <canvas ref={ref} className={className} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} />;
}

/** Ryba ze środkiem w (x, y); `turn` ujemne obraca ją w lewo. */
function place(c: CanvasRenderingContext2D, id: RybySpeciesId, x: number, y: number, length: number, angle: number, turn: number, pose: FishPose, silhouette?: string) {
  c.save();
  c.translate(x, y);
  c.scale(turn, 1);
  c.rotate(angle);
  c.scale(length / 100, length / 100);
  c.translate(-50, 0);
  paintFish(c, id, pose, silhouette);
  c.restore();
}

/** Poświata i iskry legendarnej ryby. */
function glow(c: CanvasRenderingContext2D, id: RybySpeciesId, x: number, y: number, r: number, time: number, power: number) {
  const { side } = RYBY_LOOKS[id];
  const light = c.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, side);
  light.addColorStop(1, `${side}00`);
  c.save();
  c.globalAlpha *= (0.34 + 0.07 * Math.sin(time * 2.2)) * power;
  c.fillStyle = light;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
  c.save();
  c.fillStyle = RYBY_LOOKS.light;
  for (let i = 0; i < 9; i++) {
    const life = (time * 0.45 + i * 0.37) % 1;
    const a = i * 2.4;
    const size = Math.sin(life * Math.PI) * 4.5;
    const [sx, sy] = [x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.36 - life * 16];
    c.globalAlpha = power * Math.sin(life * Math.PI);
    c.beginPath();
    c.moveTo(sx, sy - size);
    c.quadraticCurveTo(sx, sy, sx + size, sy);
    c.quadraticCurveTo(sx, sy, sx, sy + size);
    c.quadraticCurveTo(sx, sy, sx - size, sy);
    c.quadraticCurveTo(sx, sy, sx, sy - size);
    c.fill();
  }
  c.restore();
}

const FIGHT_S = 0.9;
const LEAP_S = 0.85;

/** Scena jednego gatunku. Wyskok to ujęcie z holu: cień, plusk, lot i ryba w kolorze. */
function scene(id: RybySpeciesId, mode: Mode): Frame {
  const { size, temperament, rarity } = rybySpecies(id);
  const fx = createFx();
  let phase = 0;
  let splashed = false;
  return (c, { width, height, time, dt, ink }) => {
    const [x, y] = [width / 2, height / 2];
    const big = Math.min(width * 0.72, 300);
    fx.advance(dt);
    const shake = fx.shake(time * 1000);
    c.save();
    c.translate(shake.x, shake.y);
    drawWater(c, { width, height, time }, ink);
    c.strokeStyle = ink.text;
    c.lineWidth = 2;
    for (const r of fx.ripples) {
      c.globalAlpha = r.life * 0.5;
      c.beginPath();
      c.ellipse(r.x, r.y, r.r * (1.4 - r.life), r.r * (1.4 - r.life) * 0.45, 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.globalAlpha = 1;
    const beat = (speed: number) => (phase += (speed * dt) / 1000);

    if (mode === "swim") {
      const s = swim(temperament, time, 1);
      const length = big * 0.72;
      beat(BEAT[temperament]);
      const [fx0, fy0] = [length / 2 + s.x * (width - length), height * 0.3 + s.y * height * 0.4];
      if (LOOKS[id].glow) glow(c, id, fx0, fy0, length * 0.75, time, s.depth);
      c.globalAlpha = 0.35 + 0.65 * s.depth;
      // Przy zawracaniu ryba zwęża się, ale nigdy nie znika.
      const turn = Math.sign(s.turn || 1) * Math.max(0.12, Math.abs(s.turn));
      place(c, id, fx0, fy0, length * (0.8 + 0.2 * s.depth), s.tilt, turn, { phase, amp: 1, flap: Math.sin(time * 3), gape: 0.12 + 0.12 * Math.sin(time * 4) });
    } else if (mode === "fight") {
      const wild = (time % 2.2) / 2.2 < 0.45 ? 1 : 0.3;
      beat(8 + wild * 22);
      place(c, id, x + Math.sin(time * 16) * wild * 9, y + Math.cos(time * 13) * wild * 6, big * 0.8, -0.18 + Math.sin(time * 18) * wild * 0.16, 1, { phase, amp: 1 + wild * 0.7, flap: Math.sin(time * 22) * wild, gape: 0.5 + 0.5 * wild });
    } else if (mode === "caught") {
      beat(3.2);
      if (LOOKS[id].glow) glow(c, id, x, y, big * 0.75, time, 1);
      place(c, id, x, y + Math.sin(time * 1.8) * 4, big, Math.sin(time * 1.3) * 0.03, 1, { phase, amp: 0.55, flap: Math.sin(time * 2.6) * 0.7, gape: 0.35 + 0.35 * Math.sin(time * 3) });
    } else {
      const low = { x: x - width * 0.1, y: height * 0.74 };
      if (time < FIGHT_S) {
        drawFish(c, { x: low.x + Math.sin(time * 16) * 8, y: low.y + Math.cos(time * 13) * 4, angle: -0.3 + Math.sin(time * 18) * 0.25, scale: 1, wag: Math.sin(time * 42) * 0.7, alpha: 0.85, size, lit: null }, ink);
      } else {
        if (!splashed) {
          splashed = true;
          fx.burst("large", low.x, low.y);
        }
        const p = Math.min(1, (time - FIGHT_S) / LEAP_S);
        const settled = Math.max(0, time - FIGHT_S - LEAP_S);
        const spin = rarity === "legendary" ? 2 : rarity === "rare" ? 1 : 0;
        const length = FISH_WIDTH[size] + (big - FISH_WIDTH[size]) * easeOut(p);
        const at = { x: low.x + (x - low.x) * easeOut(p), y: low.y + (y - low.y) * easeOut(p) - Math.sin(Math.PI * p) * height * 0.2 };
        beat(30 * (1 - p) + 3.2);
        if (LOOKS[id].glow && settled) glow(c, id, at.x, at.y, big * 0.75, settled, Math.min(1, settled * 2));
        // Rzadkie obracają się w locie: raz, a legendarne dwa razy.
        place(c, id, at.x, at.y, length, -0.9 * (1 - easeOut(p)) + Math.sin(p * Math.PI * 3) * 0.3 * (1 - p), Math.cos(easeOut(p) * spin * Math.PI * 2) || 0.01, {
          phase, amp: 0.55 + 1.3 * (1 - p), flap: Math.sin(time * (26 * (1 - p) + 2.6)), gape: 0.35 + 0.65 * (1 - p),
        });
      }
    }
    drawFx(c, fx, ink);
    c.restore();
  };
}

/** Karta wzornika: ryba ma dokładnie 92 px długości. */
const CARD = 92;
const cardPose = (temperament: RybyTemperament, time: number): FishPose => ({ phase: time * BEAT[temperament], amp: 0.8, flap: Math.sin(time * 3), gape: 0.15 });

function Card({ id, moving, silhouette, chosen, onChoose }: { id: RybySpeciesId; moving: boolean; silhouette: boolean; chosen: boolean; onChoose: () => void }) {
  const { name, rarity, temperament } = rybySpecies(id);
  const draw = useCallback<Frame>((c, { width, height, time }) => place(c, id, width / 2 + 1, height / 2, CARD, 0, 1, cardPose(temperament, time)), [id, temperament]);
  const box = { width: (CARD * FISH_BOX.width) / 100, height: (CARD * FISH_BOX.height) / 100 };
  return (
    <li>
      <button type="button" aria-pressed={chosen} onClick={onChoose} className={`tile press grid w-full justify-items-center border-2 px-1 pt-1 pb-3 ${chosen ? "border-accent" : "border-transparent"}`}>
        <span className="grid place-items-center" style={box}>
          {moving && !silhouette ? <Film draw={draw} className="size-full" /> : <Ryba id={id} length={CARD} silhouette={silhouette ? "var(--color-line-2)" : undefined} />}
        </span>
        <span className="font-bold">{name}</span>
        <span className="text-sm text-fg-muted">{RARITY_NAME[rarity]}</span>
      </button>
    </li>
  );
}

const Toggle = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-pressed={on} onClick={onClick} className={`min-h-12 rounded-btn px-4 font-bold ${on ? "bg-fg text-bg" : "bg-raised"}`}>
    {children}
  </button>
);

function Stage({ id, mode, onMode }: { id: RybySpeciesId; mode: Mode; onMode: (mode: Mode) => void }) {
  const { name, rarity, temperament, mm } = rybySpecies(id);
  const [take, setTake] = useState(0);
  const [film, setFilm] = useState({ key: "", draw: scene(id, mode) });
  const key = `${id} ${mode} ${take}`;
  // Nowa scena przy każdym ujęciu, bo trzyma własne krople i fazę ruchu.
  if (film.key !== key) setFilm({ key, draw: scene(id, mode) });
  return (
    <section className="grid gap-3" aria-label="Podgląd">
      <div className="relative h-60 overflow-hidden rounded-tile bg-water lg:h-80">
        <Film key={film.key} draw={film.draw} still={reducedMotion} at={FIGHT_S + LEAP_S + 1} className="absolute inset-0 size-full" label={`${name}, ${MODES.find((m) => m.id === mode)?.name}`} />
      </div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-2xl font-extrabold">{name}</h2>
        <p className="text-fg-muted">
          {RARITY_NAME[rarity]}, {SWIM[temperament]}, {mm[0] / 10}-{mm[1] / 10} cm
        </p>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={mode === m.id}
            onClick={() => {
              onMode(m.id);
              setTake((n) => n + 1);
            }}
            className={`min-h-12 rounded-btn text-sm font-bold ${mode === m.id ? "bg-fg text-bg" : "bg-raised"}`}
          >
            {m.name}
          </button>
        ))}
      </div>
    </section>
  );
}

export function RybyGatunki() {
  const [id, setId] = useState<RybySpeciesId>("szczupak");
  const [mode, setMode] = useState<Mode>("swim");
  const [moving, setMoving] = useState(!reducedMotion);
  const [grey, setGrey] = useState(false);
  const [silhouette, setSilhouette] = useState(false);
  const stage = useRef<HTMLDivElement | null>(null);
  const choose = (next: RybySpeciesId) => {
    setId(next);
    // Na telefonie podgląd jest nad listą, więc wracamy do niego; na laptopie stoi obok i nic się nie rusza.
    stage.current?.scrollIntoView({ block: "nearest" });
  };
  return (
    <main className={`mx-auto grid max-w-6xl gap-x-8 gap-y-5 p-4 lg:grid-cols-[minmax(0,26rem)_1fr] ${grey ? "grayscale" : ""}`}>
      <div ref={stage} className="grid content-start gap-4 lg:sticky lg:top-4 lg:self-start">
        <h1 className="screen-title">Gatunki ryb</h1>
        <Stage id={id} mode={mode} onMode={setMode} />
        <div className="tile grid gap-2 p-4">
          <p className="label">Wielkości: 52, 92 i 148 px oraz brak w albumie</p>
          <div className="flex flex-wrap items-center justify-around">
            {([52, 92, 148] as const).map((length) => (
              <Ryba key={length} id={id} length={length} />
            ))}
            <Ryba id={id} length={92} silhouette="var(--color-line-2)" />
          </div>
        </div>
      </div>
      <div className="grid content-start gap-5">
        <div className="flex flex-wrap gap-2">
          <Toggle on={moving} onClick={() => setMoving(!moving)}>Ruch</Toggle>
          <Toggle on={grey} onClick={() => setGrey(!grey)}>Bez barw</Toggle>
          <Toggle on={silhouette} onClick={() => setSilhouette(!silhouette)}>Sylwetki</Toggle>
        </div>
        {RYBY_WATERS.map((water) => (
          <section key={water} className="grid gap-2.5">
            <h2 className="section-title">{WATER_NAME[water]}</h2>
            <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {RYBY_SPECIES.filter((s) => s.water === water).map((s) => (
                <Card key={s.id} id={s.id} moving={moving} silhouette={silhouette} chosen={s.id === id} onChoose={() => choose(s.id)} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
