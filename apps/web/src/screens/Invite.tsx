import type { MemberId, PartyView } from "@kwadrans/games";
import { Check, ShareNetwork } from "@phosphor-icons/react";
import { type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { HALL_MS } from "../party.ts";
import { type PartyTable, PartyTableContext } from "../partyTable.ts";
import { personStatus } from "./hall.ts";
import { partyLink, roomLink, useShare } from "./share.tsx";
import { Sheet } from "./ui.tsx";

/** Zapraszanie do pokoju: zwykły pokój udostępnia link, stół imprezy otwiera listę osób z sali. `element` wstawia ekran. */
export function useInvite(code: string): { element: ReactNode; invite: () => void } {
  const { element, share } = useShare();
  const table = useContext(PartyTableContext);
  const sheet = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  if (!table) return { element, invite: () => void share(roomLink(code), "Skopiowano link do pokoju") };
  return {
    invite: () => {
      setOpen(true);
      sheet.current?.showModal();
    },
    element: (
      <>
        {element}
        <Sheet dialogRef={sheet} label="Zaproś do stołu">
          {open && (
            <InviteList
              table={table}
              here={code}
              onClosed={() => setOpen(false)}
              onClose={() => sheet.current?.close()}
              onShare={() => {
                sheet.current?.close();
                void share(partyLink(table.code), "Skopiowano link do imprezy");
              }}
            />
          )}
        </Sheet>
      </>
    ),
  };
}

function InviteList({ table, here, onClose, onClosed, onShare }: { table: PartyTable; here: string; onClose: () => void; onClosed: () => void; onShare: () => void }) {
  const [view, setView] = useState<PartyView | null>(null);
  const [silent, setSilent] = useState(false);
  const [invited, setInvited] = useState<MemberId[]>([]);
  const [error, setError] = useState("");
  const list = useRef<HTMLDivElement>(null);
  // Lista żyje tylko przy otwartym oknie; Esc i tło zamykają je bez naszego przycisku.
  useEffect(() => {
    const dialog = list.current?.closest("dialog");
    dialog?.addEventListener("close", onClosed);
    let timer: ReturnType<typeof setTimeout>;
    let live = true;
    const ask = async () => {
      const answer = await table.ask();
      if (!live) return;
      if (typeof answer === "object") setView(answer.view);
      setSilent(answer === "silent");
      timer = setTimeout(ask, HALL_MS);
    };
    void ask();
    return () => {
      live = false;
      clearTimeout(timer);
      dialog?.removeEventListener("close", onClosed);
    };
  }, []);
  const invite = async (member: MemberId) => {
    setError("");
    try {
      await table.invite(member);
      setInvited((all) => [...all, member]);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const people = (view?.people ?? []).filter((p) => p.id !== view?.me && p.table !== here);
  return (
    <div ref={list} className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">Zaproś do stołu</h2>
      {!view && <p role="status" className="text-sm text-fg-muted">{silent ? "Łączenie ponownie…" : "Wczytywanie…"}</p>}
      {view && people.length === 0 && <p className="text-sm text-fg-muted">Nie ma nikogo poza tym stołem. Udostępnij link do imprezy.</p>}
      {error && <p role="alert" className="text-sm text-warning-text">{error}</p>}
      <ul className="flex max-h-[45dvh] flex-col divide-y divide-line overflow-y-auto empty:hidden">
        {people.map((p) => (
          <li key={p.id} className="flex min-h-14 items-center gap-3">
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <span className="truncate font-semibold">{p.nick}</span>
              <span className="truncate text-xs text-fg-muted">{personStatus(p, view!.tables)}</span>
            </span>
            {invited.includes(p.id) && p.status === "hall" ? (
              <span role="status" className="flex items-center gap-1 px-2 text-sm text-fg-muted">
                <Check size={16} weight="bold" className="animate-[stone-pop_0.35s_ease-out]" aria-hidden />
                Zaproszono
              </span>
            ) : (
              // Kto gra albo wyszedł, nie dostanie zaproszenia; powód stoi pod nickiem.
              <button type="button" className="btn btn-ghost min-h-12 shrink-0" disabled={p.status !== "hall"} aria-label={`Zaproś: ${p.nick}`} onClick={() => invite(p.id)}>
                Zaproś
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <button type="button" className="btn btn-ghost" onClick={onShare}>
          <ShareNetwork size={18} weight="bold" aria-hidden />
          Link
        </button>
        <button type="button" className="btn btn-primary flex-1" onClick={onClose}>
          Zamknij
        </button>
      </div>
    </div>
  );
}
