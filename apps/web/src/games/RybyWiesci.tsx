import type { RybyRecordNews, RybySpeciesId } from "@kwadrans/games";
import { Bell } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { Sheet } from "../screens/ui.tsx";
import { newsText } from "./rybyRekordy.ts";
import { Ryba } from "./RybyRyba.tsx";

const day = (at: number) => new Date(at).toLocaleDateString("pl", { day: "numeric", month: "short" });

/** Dzwonek w porcie: ostatnie pobite rekordy. Otwarcie listy oznacza je jako przeczytane, ale kropki zostają do jej zamknięcia. */
export function Wiesci({ news, known, onRead }: { news: readonly RybyRecordNews[]; known: ReadonlySet<RybySpeciesId>; onRead: (last: number) => void }) {
  const sheet = useRef<HTMLDialogElement | null>(null);
  const [marked, setMarked] = useState<ReadonlySet<number>>(new Set());
  const unread = news.filter((entry) => entry.unread);
  if (!news.length) return null;
  return (
    <>
      <button
        type="button"
        className="press relative ml-auto grid size-12 shrink-0 place-items-center rounded-icon bg-bg/85"
        aria-label={unread.length ? `Pobite rekordy, nowe: ${unread.length}` : "Pobite rekordy"}
        onClick={() => {
          setMarked(new Set(unread.map(({ id }) => id)));
          sheet.current?.showModal();
          if (unread.length) onRead(news[0].id);
        }}
      >
        <Bell size={24} weight={unread.length ? "fill" : "bold"} aria-hidden />
        {unread.length > 0 && (
          <span className="absolute -top-1 -right-1 grid h-5.5 min-w-5.5 animate-[stone-pop_0.35s_ease-out] place-items-center rounded-full bg-accent px-1 font-mono text-xs font-bold text-bg tabular-nums" aria-hidden>
            {unread.length}
          </span>
        )}
      </button>
      <Sheet dialogRef={sheet} label="Pobite rekordy">
        <div className="grid gap-4">
          <h2 className="text-xl font-extrabold">Pobite rekordy</h2>
          {/* Przewija się sama lista, więc tytuł i „Zamknij” są zawsze widoczne. */}
          <ul className="grid max-h-[55dvh] gap-3 overflow-y-auto overscroll-contain">
            {news.map((entry) => {
              const { title, detail } = newsText(entry, known);
              return (
                <li key={entry.id} className="flex items-center gap-3 text-left">
                  <span className="grid h-10 w-14 shrink-0 place-items-center overflow-hidden rounded-chip bg-raised">
                    <Ryba id={entry.species} length={48} silhouette={known.has(entry.species) ? undefined : "var(--color-line-2)"} />
                  </span>
                  <p className="min-w-0 grow text-sm leading-snug">
                    <b className="block text-base leading-snug [overflow-wrap:anywhere]">{title}</b>
                    <span className="text-fg-muted">
                      {detail} · {day(entry.at)}
                    </span>
                  </p>
                  {marked.has(entry.id) && <span className="size-2.5 shrink-0 rounded-full bg-accent" role="img" aria-label="Nowa" />}
                </li>
              );
            })}
          </ul>
          <button type="button" className="btn btn-primary" onClick={() => sheet.current?.close()}>
            Zamknij
          </button>
        </div>
      </Sheet>
    </>
  );
}
