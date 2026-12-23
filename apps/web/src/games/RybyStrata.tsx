import type { RybyGear, RybySize, RybyWater } from "@kwadrans/games";
import { HandGrabbing, HandPalm, Hourglass, WifiSlash } from "@phosphor-icons/react";
import { type ReactNode, useMemo } from "react";
import { StickyBar } from "../screens/ui.tsx";
import { drawFish, drawFx } from "./rybyDraw.ts";
import { LOST } from "./rybyFight.ts";
import { Backdrop, type Shoot } from "./RybyFilm.tsx";
import { createFx, reducedMotion } from "./rybyFx.ts";
import { Water } from "./RybyHol.tsx";
import { createCamera, PANEL_IN, sceneTime } from "./rybyKamera.ts";
import { drawFloor, drawPlace } from "./rybyKrajobraz.ts";
import { drawFloat, drawMyRod, drawStand } from "./rybySprzet.ts";

export type LostKind = keyof typeof LOST | "reload";

/** Co zrobić inaczej: jedna rada, dopasowana do tego, jak uciekła ryba. */
const TIP: Record<LostKind, { Icon: typeof HandPalm; text: string }> = {
  snapped: { Icon: HandPalm, text: "Puść od razu, gdy ryba szarpie. Pasek napięcia nie może dojść do końca." },
  slack: { Icon: HandGrabbing, text: "Między szarpnięciami trzymaj. Luźna żyłka gubi rybę." },
  timeout: { Icon: Hourglass, text: "Trzymaj dłużej, gdy ryba jest spokojna. Wtedy zwijasz najszybciej." },
  reload: { Icon: WifiSlash, text: "Strona zamknęła się w trakcie holu." },
};
const HEAVY = "Na taką rybę ta wędka jest za słaba. Mocniejsza czeka w sklepie.";

/** Kiedy zerwana ryba pierwszy raz wyskakuje i co ile to powtarza. */
const TEASE_S = 1.3;
const TEASE_EVERY_S = 4.2;
const LEAP_S = 0.95;

/** Woda po stracie, każda inna: zerwana żyłka i ryba, która się popisuje, luźna pętla albo ryba, która po prostu odpływa. */
function Scene({ kind, water, gear, size, label }: { kind: LostKind; water: RybyWater; gear: RybyGear; size: RybySize; label: string }) {
  const camera = useMemo(() => createCamera("haul"), []);
  const draw = useMemo<Shoot>(() => {
    const fx = createFx();
    let leap = -1;
    let out = false;
    return (c, view) => {
      const { width, height, horizon, dt, ink } = view;
      const time = reducedMotion ? 1.75 : view.time;
      fx.advance(dt);
      const deep = height - horizon;
      drawPlace(c, water, view, sceneTime());

      // Wędka odbija po stracie i uspokaja się.
      const kick = reducedMotion ? 0 : Math.exp(-time * 2.6) * Math.cos(time * 19) * (kind === "snapped" ? 26 : 12);
      const tip = { x: width * 0.74 + kick, y: height * 0.72 - Math.abs(kick) * 0.7 };
      const drift = Math.min(1, time / 6);
      const float = { x: width * (kind === "snapped" ? 0.42 - drift * 0.1 : 0.46), y: horizon + deep * 0.3 + Math.sin(time * 2) * 2.5 };

      const fish = (x: number, y: number, angle: number, alpha: number, wag = 9) => drawFish(c, { x, y, angle, scale: 0.85, wag: Math.sin(time * wag) * 0.35, alpha, size, lit: null }, ink);
      if (kind === "snapped") {
        const turn = Math.floor((time - TEASE_S) / TEASE_EVERY_S);
        const p = time < TEASE_S ? 2 : (time - TEASE_S - turn * TEASE_EVERY_S) / LEAP_S;
        const dir = turn % 2 ? -1 : 1;
        const base = horizon + deep * 0.16;
        const x = width * (dir > 0 ? 0.2 : 0.72) + dir * p * width * 0.22;
        if (p < 1) {
          if (leap !== turn) {
            leap = turn;
            out = true;
            if (!reducedMotion) fx.burst("small", x, base);
          }
          c.save();
          c.beginPath();
          c.rect(-20, -view.above, width + 40, base + view.above + 3);
          c.clip();
          fish(x, base - 4 * p * (1 - p) * height * 0.2, Math.atan2(-(1 - 2 * p) * height * 0.8, dir * width * 0.35), 0.95, 30);
          c.restore();
        } else if (out) {
          out = false;
          if (!reducedMotion) fx.burst("medium", width * (dir > 0 ? 0.42 : 0.5), base);
        }
      } else if (kind === "slack") {
        // Okrąża pusty haczyk i odpływa.
        const a = time * 1.5;
        const away = Math.max(0, time - 3.2);
        if (away < 3) fish(float.x + Math.cos(a) * 62 + away * away * width * 0.12, float.y + 34 + Math.sin(a) * 24, a + Math.PI / 2 - Math.min(1, away) * 0.6, 0.6 * (1 - away / 3));
      } else {
        // Odpływa bez pośpiechu, zostawiając kilwater.
        const p = (time * 0.13) % 1.25;
        const [x, y] = [width * (0.62 - p * 0.95), horizon + deep * (0.42 - p * 0.18)];
        c.strokeStyle = ink.text;
        c.lineWidth = 1.5;
        for (let i = 1; i < 4; i++) {
          c.globalAlpha = 0.3 / i;
          c.beginPath();
          c.ellipse(x + 34 + i * 20, y, 7 + i * 5, 2 + i * 1.5, 0, 0, Math.PI * 2);
          c.stroke();
        }
        c.globalAlpha = 1;
        fish(x, y, Math.PI + Math.sin(time * 1.4) * 0.12, 0.7 * (1 - p * 0.6), 5);
      }

      c.strokeStyle = ink.text;
      c.lineWidth = 1.5;
      c.lineCap = "round";
      if (kind === "snapped") {
        // Koniec zerwanej żyłki powiewa przy szczytówce, reszta pływa przy spławiku.
        const wave = Math.sin(time * 3.1);
        c.beginPath();
        c.moveTo(tip.x, tip.y);
        c.bezierCurveTo(tip.x - 16, tip.y - 12 + wave * 5, tip.x - 30, tip.y + 16 - wave * 6, tip.x - 44, tip.y - 3 + wave * 9);
        c.moveTo(float.x, float.y);
        c.bezierCurveTo(float.x + 16, float.y + 7, float.x + 24, float.y - 7 + wave * 2, float.x + 38, float.y + 4);
        c.bezierCurveTo(float.x + 46, float.y + 9, float.x + 54, float.y - 2, float.x + 49, float.y - 5);
        c.stroke();
      } else {
        const slack = kind === "slack" ? 52 : 26;
        c.beginPath();
        c.moveTo(tip.x, tip.y);
        c.bezierCurveTo(tip.x - 20, tip.y + slack, float.x + 50, float.y + slack * 1.2, float.x, float.y);
        c.stroke();
      }
      for (const r of fx.ripples) {
        c.globalAlpha = r.life * 0.55;
        c.beginPath();
        c.ellipse(r.x, r.y, r.r * (1.4 - r.life), r.r * (1.4 - r.life) * 0.34, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.globalAlpha = 1;
      drawFloat(c, gear.float, float.x, float.y, 0.95, time);
      drawFx(c, fx, ink);
      drawStand(c, gear, width, height, sceneTime());
      drawMyRod(c, gear.rod, view, tip, ink);
      drawFloor(c, view, ink.bg);
    };
    // Scena żyje tyle co ekran.
  }, []);
  return <Backdrop camera={camera} draw={draw} label={label} />;
}

type Props = { kind: LostKind; water: RybyWater; gear: RybyGear; size: RybySize; heavy: boolean; children?: ReactNode; again?: string; onAgain: () => void };

/** Stracona ryba: co się stało widać na wodzie, a pod spodem stoi jedna rada na następny raz. */
export function Strata({ kind, water, gear, size, heavy, children, again = "Jeszcze raz", onAgain }: Props) {
  const title = kind === "reload" ? "Ryba uciekła" : LOST[kind];
  const { Icon, text } = TIP[kind];
  return (
    <>
      <Water>
        <Scene kind={kind} water={water} gear={gear} size={size} label={title} />
        <div className="absolute inset-x-4 top-3 grid justify-items-center">{children}</div>
      </Water>
      <div className={`grid gap-2.5 text-center ${PANEL_IN}`} role="status">
        <h2 className="text-3xl leading-tight font-extrabold tracking-tight">{title}</h2>
        <p className="tile flex items-center gap-3 p-3 text-left">
          <span className="grid size-11 shrink-0 place-items-center rounded-chip bg-raised text-accent">
            <Icon size={26} weight="bold" aria-hidden />
          </span>
          <span className="leading-snug text-pretty">{heavy && kind === "snapped" ? HEAVY : text}</span>
        </p>
      </div>
      <StickyBar className="mt-auto">
        <button type="button" className="btn btn-primary w-full" onClick={onAgain}>
          {again}
        </button>
      </StickyBar>
    </>
  );
}

const PLAIN: RybyGear = { rod: 1, float: 1, boat: 1, sonar: 1 };

/** Gra się nie wczytała: ta sama zerwana żyłka, tylko bez winy gracza. */
export const Awaria = ({ onExit }: { onExit: () => void }) => (
  <>
    <Water>
      <Scene kind="snapped" water="staw" gear={PLAIN} size="medium" label="Zerwana żyłka nad stawem" />
    </Water>
    <div className={`grid gap-1.5 text-center ${PANEL_IN}`} role="alert">
      <h1 className="text-3xl leading-tight font-extrabold tracking-tight">Coś się zerwało</h1>
      <p className="text-pretty text-fg-muted">Gra się nie wczytała. Twoja karta wędkarska jest bezpieczna na serwerze.</p>
    </div>
    <StickyBar className="mt-auto">
      <button type="button" className="btn btn-ghost shrink-0" onClick={onExit}>
        Wróć
      </button>
      <button type="button" className="btn btn-primary min-w-0 flex-1" onClick={() => location.reload()}>
        Spróbuj ponownie
      </button>
    </StickyBar>
  </>
);
