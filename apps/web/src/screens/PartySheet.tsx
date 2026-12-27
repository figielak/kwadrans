import { CaretRight, Confetti as Party } from "@phosphor-icons/react";
import { PARTY_NAME_MAX } from "@kwadrans/games";
import { type RefObject, useState } from "react";
import type { SavedParty } from "../party.ts";
import { Sheet } from "./ui.tsx";

/** Okno „Zrób imprezę” na ekranie głównym: nazwa jest dla ludzi, więc można ją pominąć. */
export function PartySheet({ dialogRef, busy, error, onCreate }: { dialogRef: RefObject<HTMLDialogElement | null>; busy: boolean; error: string; onCreate: (name: string) => void }) {
  const [name, setName] = useState("");
  return (
    <Sheet dialogRef={dialogRef} label="Zrób imprezę">
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) onCreate(name.trim());
        }}
      >
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold">Zrób imprezę</h2>
          <p className="text-sm text-fg-muted">Jeden kod dla wszystkich, do 30 osób. Gracie przy kilku stołach naraz i zbieracie punkty do wspólnej tabeli.</p>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="party-name" className="label">
            Nazwa, możesz pominąć
          </label>
          <input id="party-name" className="field" value={name} maxLength={PARTY_NAME_MAX} autoComplete="off" enterKeyHint="go" onChange={(e) => setName(e.target.value)} />
        </div>
        {error && <p role="alert" className="text-sm text-warning-text">{error}</p>}
        <div className="flex gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => dialogRef.current?.close()}>
            Anuluj
          </button>
          {/* Fokus od okna: pole nazwy na starcie otwierałoby klawiaturę komuś, kto nazwy nie chce. */}
          <button type="submit" data-first className="btn btn-primary flex-1" disabled={busy}>
            {busy ? "Tworzenie…" : "Zacznij imprezę"}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** Wiersz powrotu nad kodem: trwająca impreza albo wyniki skończonej. */
export function PartyReturn({ party, ended, disabled, onOpen }: { party: SavedParty; ended: boolean; disabled: boolean; onOpen: () => void }) {
  return (
    <button type="button" className="flex min-h-14 w-full items-center gap-3 rounded-btn bg-raised px-3 py-2 text-left press disabled:opacity-40" disabled={disabled} onClick={onOpen}>
      <Party size={22} className="shrink-0 text-accent" aria-hidden />
      <span className="flex min-w-0 flex-1 flex-col leading-tight">
        <span className="font-bold">{ended ? "Wyniki imprezy" : "Wróć do imprezy"}</span>
        <span className="truncate text-sm text-fg-muted">
          {party.name && `${party.name} · `}
          <span className="font-mono text-[13px] tabular-nums">{party.code}</span>
        </span>
      </span>
      <CaretRight size={14} className="shrink-0 text-fg-muted" aria-hidden />
    </button>
  );
}
