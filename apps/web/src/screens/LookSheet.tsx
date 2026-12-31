import { LOOK_PARTS, type LookPart, readLook, withPart } from "@kwadrans/games";
import { DiceFive } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Bust } from "./Bust.tsx";
import { onRadioKeys } from "./radios.ts";
import { Sheet } from "./ui.tsx";

const TABS: { name: string; parts: LookPart[] }[] = [
  { name: "Włosy", parts: ["hair"] },
  { name: "Twarz", parts: ["eyes", "brows", "mouth"] },
  { name: "Zarost", parts: ["beard", "marks"] },
  { name: "Dodatki", parts: ["hat", "glasses"] },
  { name: "Ubranie", parts: ["outfit"] },
];
/** Części, bez których postać jest zwyczajna: losowanie co drugi raz je pomija, żeby nie każdy wychodził w pełnym przebraniu. */
const EXTRAS: LookPart[] = ["beard", "marks", "hat", "glasses"];

const randomLook = (look: string) =>
  LOOK_PARTS.reduce((next, { id, options }) => withPart(next, id, EXTRAS.includes(id) && Math.random() < 0.5 ? 0 : Math.floor(Math.random() * options.length)), look);

/** Edytor postaci: na górze cała postać, niżej warianty narysowane od razu na niej. */
export function LookEditor({ look, color, onChange, onDone }: { look: string; color: string; onChange: (look: string) => void; onDone: () => void }) {
  const [tab, setTab] = useState(0);
  const own = readLook(look);
  const back = { backgroundColor: `color-mix(in srgb, ${color} 18%, var(--color-bg))` };
  return (
    <div className="flex flex-col gap-3">
      <h2 className="sr-only">Twoja postać</h2>
      <div className="grid place-items-center overflow-hidden rounded-tile pt-2" style={back}>
        <Bust look={look} color={color} className="size-32" />
      </div>
      <div className="grid grid-cols-5 gap-1" role="radiogroup" aria-label="Część postaci" onKeyDown={onRadioKeys}>
        {TABS.map(({ name }, i) => (
          <button key={name} type="button" role="radio" aria-checked={i === tab} tabIndex={i === tab ? 0 : -1} className={`min-h-12 rounded-chip px-0.5 text-[13px] font-semibold press ${i === tab ? "bg-raised" : "text-fg-muted"}`} onClick={() => setTab(i)}>
            {name}
          </button>
        ))}
      </div>
      {/* Stała wysokość: postać i przyciski zostają na miejscu, a przewijają się same warianty. Niepełny rząd na dole mówi, że jest ich więcej. */}
      <div key={tab} className="-mx-1 flex h-[min(23rem,calc(85dvh-19.5rem))] flex-col gap-2 overflow-y-auto overscroll-contain p-1">
        {TABS[tab].parts.map((id) => {
          const { name, options } = LOOK_PARTS.find((p) => p.id === id)!;
          return (
            <div key={id} className="grid shrink-0 grid-cols-5 gap-1.5" role="radiogroup" aria-label={name} onKeyDown={onRadioKeys}>
              {options.map((option, i) => (
                <button key={option} type="button" role="radio" aria-checked={own[id] === i} aria-label={option} tabIndex={own[id] === i ? 0 : -1} className={`flex h-14 items-end justify-center overflow-hidden rounded-icon press ${own[id] === i ? "outline-2 -outline-offset-2 outline-fg" : ""}`} style={back} onClick={() => onChange(withPart(look, id, i))}>
                  <Bust look={withPart(look, id, i)} color={color} className="size-13" />
                </button>
              ))}
            </div>
          );
        })}
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn btn-ghost flex-1" onClick={() => onChange(randomLook(look))}>
          <DiceFive size={20} aria-hidden />
          Losuj
        </button>
        <button type="button" className="btn btn-primary flex-1" onClick={onDone}>Gotowe</button>
      </div>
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
