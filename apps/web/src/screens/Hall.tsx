import type { PartyRoom, PartyView } from "@kwadrans/games";
import { GAMES } from "@kwadrans/games";
import { Plus, SignOut } from "@phosphor-icons/react";
import { useState } from "react";
import { Screen, StickyBar, Toast, useToast } from "./ui.tsx";

/** Sala imprezy: kod, stoły i osoby. Podstawowa wersja z 35-07; pełny ekran to 35-09. */
export function Hall({ code, view, silent, notice, onTable, onLeave }: {
  code: string;
  view: PartyView | null;
  silent: boolean;
  notice?: string;
  /** Siada przy stole, a bez kodu zakłada nowy; odrzuca z komunikatem dla gracza. */
  onTable: (code?: string) => Promise<void>;
  onLeave: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [toast, showToast] = useToast();
  const sit = async (table?: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await onTable(table);
    } catch (error) {
      showToast((error as Error).message);
    }
    setBusy(false);
  };
  return (
    <Screen name="hall" dropped={silent}>
      <Toast text={toast} />
      <header className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold wrap-anywhere">{view?.name || "Impreza"}</h1>
          <p className="text-sm text-fg-muted">
            Kod imprezy <b className="font-mono text-fg tabular-nums">{code}</b>
          </p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={onLeave}>
          <SignOut size={18} weight="bold" aria-hidden />
          Wyjdź z imprezy
        </button>
      </header>
      {notice && <p role="status" className="rounded-chip bg-raised px-4 py-3 text-sm">{notice}</p>}

      <section className="flex flex-col gap-2" aria-label="Stoły">
        <h2 className="label">Stoły</h2>
        {view?.tables.length === 0 && <p className="text-sm text-fg-muted">Nikt jeszcze nie gra. Otwórz pierwszy stół.</p>}
        {view?.tables.map((table) => <TableRow key={table.code} table={table} disabled={busy} onSit={() => sit(table.code)} />)}
      </section>

      <section className="flex flex-col gap-2" aria-label="Osoby">
        <h2 className="label">Osoby</h2>
        <ol className="flex flex-col divide-y divide-line rounded-tile bg-surface px-3.5">
          {view?.standings.map((row) => (
            <li key={row.id} className="flex min-h-12 items-center gap-3 text-sm">
              <span className={`min-w-0 flex-1 truncate ${row.id === view.me ? "font-bold" : ""}`}>{row.nick}</span>
              <span className="font-mono font-bold tabular-nums">{row.points}</span>
            </li>
          ))}
        </ol>
      </section>

      <StickyBar className="mt-auto">
        <button type="button" className="btn btn-primary flex-1" disabled={busy || !view} onClick={() => sit()}>
          <Plus size={18} weight="bold" aria-hidden />
          Nowy stół
        </button>
      </StickyBar>
    </Screen>
  );
}

function TableRow({ table, disabled, onSit }: { table: PartyRoom; disabled: boolean; onSit: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-tile bg-surface px-3.5 py-3">
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-bold">{table.gameId ? GAMES[table.gameId]?.name : "Wybierają grę"}</p>
        <p className="truncate text-fg-muted">{table.players.map((p) => p.nick).join(", ")}</p>
      </div>
      <button type="button" className="btn btn-ghost" disabled={disabled || table.free === 0} onClick={onSit}>
        {table.free === 0 ? "Pełny" : table.phase === "playing" ? "Oglądaj" : "Dosiądź się"}
      </button>
    </div>
  );
}
