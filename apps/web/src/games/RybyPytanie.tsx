import type { RybyPlayerState } from "@kwadrans/games";
import { ChatCircle, Copy, DeviceMobile, Key, LockKey, UserMinus } from "@phosphor-icons/react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { plural } from "../screens/format.ts";
import type { useShare } from "../screens/share.tsx";
import { Sheet } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { Bebny } from "./RybyKarta.tsx";
import { rybyNet } from "./rybyNet.ts";
import { money } from "./rybySklep.ts";

type CopyFn = ReturnType<typeof useShare>["copy"];

/** Co zostaje na karcie: „75 000 monet i 3 gatunki”. */
export const worth = ({ save, album }: RybyPlayerState) =>
  `${plural(save.coins, "moneta", "monety", "monet").replace(/^\S+/, money(save.coins))} i ${plural(album.length, "gatunek", "gatunki", "gatunków")}`;

/** Pytanie w oknie: bezpieczna odpowiedź jest wypełniona. */
export function Question({ title, stay, go, busy, onStay, onGo, children }: { title: string; stay: string; go: string; busy: boolean; onStay: () => void; onGo: () => void; children: ReactNode }) {
  return (
    <>
      <h2 className="text-xl font-extrabold">{title}</h2>
      {children}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={onGo}>
          {go}
        </button>
        <button type="button" className="btn btn-primary" onClick={onStay}>
          {stay}
        </button>
      </div>
    </>
  );
}

/** Kod, pod którym zostaje karta, z kopiowaniem. */
export function KeepCode({ code, onCopy }: { code: string | null; onCopy: CopyFn }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!code || (await onCopy(code, "Skopiowano kod")) !== "copied") return;
    navigator.vibrate?.(VIBRATE.stamp);
    setCopied(true);
  };
  return (
    <>
      <Bebny code={code} />
      <button type="button" className="btn btn-ghost" disabled={!code} onClick={() => void copy()}>
        <Copy size={18} weight="bold" aria-hidden />
        {copied ? "Skopiowano" : "Kopiuj kod"}
      </button>
    </>
  );
}

type Props = {
  state: RybyPlayerState;
  title: string;
  go: string;
  onCopy: CopyFn;
  onClose: () => void;
  /** Urządzenie nie ma już karty; ona sama zostaje pod kodem. */
  onLeft: () => void;
  onError: (error: unknown) => void;
};

/** Rozstanie z kartą: nic się nie kasuje, a gracz najpierw widzi świeży kod, pod którym ona zostaje. */
export function Odejscie({ state, title, go, onCopy, onClose, onLeft, onError }: Props) {
  const sheet = useRef<HTMLDialogElement | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const dialog = sheet.current;
    dialog?.showModal();
    dialog?.addEventListener("close", onClose);
    let alive = true;
    rybyNet.code(() => alive && setSlow(true)).then(
      (fresh) => {
        if (!alive) return;
        setCode(fresh);
        setSlow(false);
      },
      (error) => alive && onError(error),
    );
    return () => {
      alive = false;
      dialog?.removeEventListener("close", onClose);
    };
    // Okno otwiera się raz, razem z komponentem.
  }, []);
  const leave = async () => {
    setBusy(true);
    try {
      await rybyNet.unlink(() => setSlow(true));
      onLeft();
    } catch (error) {
      onError(error);
    }
  };
  return (
    <Sheet dialogRef={sheet} label={title}>
      <div className="grid gap-3 text-center">
        <Question title={title} stay="Zostań" go={go} busy={busy || !code} onStay={() => sheet.current?.close()} onGo={() => void leave()}>
          <p className="text-pretty">
            Twoja karta ({worth(state)}) nie przepadnie, ale wrócisz do niej tylko tym kodem. <b>Zapisz go teraz</b>:
          </p>
          <KeepCode code={code} onCopy={onCopy} />
        </Question>
        {slow && (
          <p className="text-sm font-semibold" role="status">
            Brak połączenia, próbuję dalej…
          </p>
        )}
      </div>
    </Sheet>
  );
}

const FACTS = [
  { Icon: UserMinus, title: "Nie ma tu kont", text: "Postęp należy do tego urządzenia i tej przeglądarki, a nie do nicku." },
  { Icon: DeviceMobile, title: "Kod łączy urządzenia", text: "Wpisz go na drugim urządzeniu, a będziesz tam grać tą samą kartą." },
  { Icon: Key, title: "Kod ratuje postęp", text: "Zapisz go. Odda ci kartę na nowym telefonie i po wyczyszczeniu danych." },
  { Icon: LockKey, title: "Kod działa jak hasło", text: "Kto go zna, gra twoim postępem. Gdy ktoś go podejrzy, zmień go przyciskiem „Nowy kod”." },
  { Icon: ChatCircle, title: "Kod zginął?", text: "Napisz do autora gry i podaj swój nick. Pomoże odnaleźć kartę." },
];

/** Po co są kody: dla kogoś, kto szuka tu konta i logowania. */
export const PoCoKod = () => (
  <ul className="grid gap-3 text-left">
    {FACTS.map(({ Icon, title, text }) => (
      <li key={title} className="flex gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-chip bg-raised text-accent">
          <Icon size={22} weight="bold" aria-hidden />
        </span>
        <p className="text-sm leading-snug">
          <b className="block text-base">{title}</b>
          <span className="text-fg-muted">{text}</span>
        </p>
      </li>
    ))}
  </ul>
);
