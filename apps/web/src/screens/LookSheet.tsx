import { LOOK_PARTS, type LookPart, readLook, withPart } from "@kwadrans/games";
import { ArrowCounterClockwise, Check, DiceFive } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Bust } from "./Bust.tsx";
import { calm } from "./motion.ts";
import { onRadioKeys } from "./radios.ts";
import { VIBRATE } from "../vibrate.ts";
import { Sheet } from "./ui.tsx";

/** Zbliżenie na część postaci w układzie 120×120: na całej sylwetce brwi i usta miały po kilka pikseli. Proporcje jak kafel, 76×56. */
const CLOSE: Record<LookPart, string> = {
  hair: "0 0 120 88",
  eyes: "31 34 58 43",
  brows: "31 20 58 43",
  mouth: "36 57 48 35",
  beard: "8 40 104 77",
  marks: "31 41 58 43",
  hat: "0 0 120 88",
  glasses: "22 24 80 59",
  outfit: "4 38 112 82",
};
/** Co zasłania daną część i dlatego znika z jej kafli: pod czapką nie widać fryzury, a pod brodą piegów. W lustrze zostaje wszystko. */
const OVER: Partial<Record<LookPart, LookPart[]>> = {
  hair: ["hat", "glasses"],
  eyes: ["hat", "glasses"],
  brows: ["hat", "glasses"],
  mouth: ["beard", "marks"],
  marks: ["hat", "glasses", "beard"],
  glasses: ["hat"],
  outfit: ["beard"],
};
const bared = (look: string, part: LookPart) => (OVER[part] ?? []).reduce((next, over) => withPart(next, over, 0), look);
/** Okulary, za którymi nie widać oczu: przeciwsłoneczne i gwiazdy. */
const OPAQUE = [3, 6];
/** Części, bez których postać jest zwyczajna: losowanie co drugi raz je pomija, żeby nie każdy wychodził w pełnym przebraniu. */
const EXTRAS: LookPart[] = ["beard", "marks", "hat", "glasses"];

const randomLook = (look: string) =>
  LOOK_PARTS.reduce((next, { id, options }) => withPart(next, id, EXTRAS.includes(id) && Math.random() < 0.5 ? 0 : Math.floor(Math.random() * options.length)), look);

const BULBS = [22, 54, 86, 118].flatMap((y) => [{ x: 63, y }, { x: 265, y }]);

/** Lustro w garderobie: żarówki po bokach, a w nim cała postać. Szkło jest jaśniejsze od okna, żeby szara postać się od niego odcinała. */
function Mirror({ look, color, children }: { look: string; color: string; children: ReactNode }) {
  return (
    <div className="relative aspect-[328/148]">
      <svg viewBox="0 0 328 148" className="absolute inset-0 size-full" aria-hidden>
        <rect x="50" y="1" width="228" height="170" rx="24" className="fill-raised" />
        <rect x="76" y="9" width="176" height="160" rx="16" style={{ fill: `color-mix(in srgb, ${color} 22%, var(--color-bg))` }} />
        <path d="M84 100 V34 q0 -17 17 -17 h34 Z" className="fill-fg" opacity="0.07" />
        {BULBS.map(({ x, y }) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r="11" className="fill-accent" opacity="0.2" />
            <circle cx={x} cy={y} r="5.5" className="fill-fg" />
          </g>
        ))}
      </svg>
      {/* Nowy klucz przy każdej zmianie: postać podskakuje, więc widać, że wybór trafił. */}
      <span key={look} className="absolute inset-x-0 bottom-0 mx-auto block h-[91%] w-fit animate-[dot-hop_0.35s_ease-out]">
        <Bust look={look} color={color} className="h-full w-auto" />
      </span>
      {children}
    </div>
  );
}

/** Edytor postaci: lustro z całą postacią, pasek części, a pod nim warianty jednej części w zbliżeniu. */
export function LookEditor({ look, color, onChange, onDone }: { look: string; color: string; onChange: (look: string) => void; onDone: () => void }) {
  const [tab, setTab] = useState<LookPart>("hair");
  /** Wyglądy sprzed losowań, żeby jedno dotknięcie nie zabrało ułożonej postaci. */
  const [before, setBefore] = useState<string[]>([]);
  const list = useRef<HTMLDivElement>(null);
  const own = readLook(look);
  const { name, options } = LOOK_PARTS.find((p) => p.id === tab)!;
  const hidden = tab === "eyes" && OPAQUE.includes(own.glasses);
  // Wybrany wariant z dalszego rzędu ma być widoczny od razu po otwarciu części.
  useLayoutEffect(() => {
    const picked = list.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (picked) list.current!.scrollTop = picked.offsetTop - picked.offsetHeight;
  }, [tab]);
  const change = (next: string) => {
    navigator.vibrate?.(VIBRATE.hop);
    onChange(next);
  };
  const round = "absolute bottom-1 grid size-12 place-items-center rounded-full border-[1.5px] border-line-2 bg-surface press";
  return (
    <div className="flex flex-col gap-2.5">
      <h2 className="sr-only">Twoja postać</h2>
      <Mirror look={look} color={color}>
        {before.length > 0 && (
          <button type="button" className={`${round} left-0`} aria-label="Cofnij losowanie" onClick={() => { change(before.at(-1)!); setBefore(before.slice(0, -1)); }}>
            <ArrowCounterClockwise size={22} aria-hidden />
          </button>
        )}
        <button type="button" className={`${round} right-0`} aria-label="Losuj postać" onClick={() => { setBefore([...before, look]); change(randomLook(look)); }}>
          <DiceFive size={24} aria-hidden />
        </button>
      </Mirror>
      {/* Kafel części pokazuje, co mam teraz; ucięty brzeg paska mówi, że jest dalej. */}
      <div className="-mx-4 flex gap-1.5 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none]" role="radiogroup" aria-label="Część postaci" onKeyDown={onRadioKeys}>
        {LOOK_PARTS.map((part) => {
          const on = part.id === tab;
          return (
            <button key={part.id} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} className={`flex w-15 shrink-0 flex-col items-center gap-0.5 rounded-chip p-1 press ${on ? "bg-fg text-bg" : "text-fg-muted"}`}
              onClick={(e) => { setTab(part.id); e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: calm() ? "auto" : "smooth" }); }}>
              <span className="block h-9 w-full overflow-hidden rounded-icon bg-bg">
                <Bust look={bared(look, part.id)} color={color} crop={CLOSE[part.id]} className="size-full" />
              </span>
              <span className="text-[11px] leading-tight font-semibold">{part.name}</span>
            </button>
          );
        })}
      </div>
      <p className="flex items-baseline justify-between gap-3 px-0.5">
        <span className="min-w-0 truncate text-[17px] leading-tight font-bold">{options[own[tab]]}</span>
        <span className="shrink-0 text-xs text-fg-muted">{hidden ? "zasłaniają je okulary" : `${options.length} do wyboru`}</span>
      </p>
      {/* Stała wysokość: lustro i przycisk zostają na miejscu, a przewijają się same warianty. */}
      <div key={tab} ref={list} className="relative -mx-1 -mt-1 h-[min(16rem,calc(85dvh-22.5rem))] overflow-y-auto overscroll-contain p-1">
        <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label={name} onKeyDown={onRadioKeys}>
          {options.map((option, i) => {
            const on = own[tab] === i;
            return (
              <button key={option} type="button" role="radio" aria-checked={on} aria-label={option} title={option} tabIndex={on ? 0 : -1} className={`relative h-14 overflow-hidden rounded-icon bg-bg press ${on ? "outline-3 -outline-offset-3 outline-fg" : ""}`} onClick={() => !on && change(withPart(look, tab, i))}>
                <Bust look={withPart(bared(look, tab), tab, i)} color={color} crop={CLOSE[tab]} className="size-full" />
                {on && (
                  <span className="absolute top-0 right-0 grid size-5 place-items-center rounded-bl-md bg-fg text-bg">
                    <Check size={13} weight="bold" aria-hidden />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <button type="button" className="btn btn-primary w-full" onClick={onDone}>Gotowe</button>
    </div>
  );
}

/** Okno edytora i jego otwarcie. Zapisuje się przy każdym zamknięciu, także dotknięciem tła: wybór postaci niczego nie psuje. */
export function useLookEditor(look: string, color: string, onSave: (look: string) => void): [ReactNode, () => void] {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const open = draft !== null;
  const close = useRef(() => {});
  close.current = () => {
    if (draft !== null && draft !== look) onSave(draft);
    setDraft(null);
  };
  useEffect(() => {
    if (!open) return;
    const node = dialog.current!;
    const closed = () => close.current();
    node.addEventListener("close", closed);
    node.showModal();
    return () => node.removeEventListener("close", closed);
  }, [open]);
  const element = open && (
    <Sheet dialogRef={dialog} label="Twoja postać">
      <LookEditor look={draft} color={color} onChange={setDraft} onDone={() => dialog.current?.close()} />
    </Sheet>
  );
  return [element, () => setDraft(look)];
}
