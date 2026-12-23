import { RYBY_SPECIES, type RybyAlbumEntry, type RybyGear, type RybyRecordsView, type RybySpeciesId, type RybyWater } from "@kwadrans/games";
import { ArrowLeft } from "@phosphor-icons/react";
import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { VIBRATE } from "../vibrate.ts";
import { freshIn, readSeen, writeSeen } from "./rybyAlbum.ts";
import { AlbumWoda } from "./RybyAlbumWoda.tsx";
import { reducedMotion } from "./rybyFx.ts";
import { RybyPodglad } from "./RybyPodglad.tsx";

export type AlbumProps = {
  mine: ReadonlyMap<RybySpeciesId, RybyAlbumEntry>;
  /** Nowe od ostatniej wizyty, które jeszcze się nie pokazały: wyglądają jak nieznane, aż gracz do nich dojedzie. */
  hidden: ReadonlySet<RybySpeciesId>;
  gear: RybyGear;
  header: ReactNode;
  onLit: (id: RybySpeciesId) => void;
  onOpen: (id: RybySpeciesId) => void;
  onSail: (water: RybyWater) => void;
  onShop: () => void;
};

type Props = Pick<AlbumProps, "gear" | "onSail" | "onShop"> & { album: readonly RybyAlbumEntry[]; records: RybyRecordsView["records"]; onBack: () => void };

/** 24 gatunki według łowisk. Brakujące mają tylko cień i miejsce; jak je złowić, gracz odkrywa sam. */
export function RybyAlbum({ album, records, gear, onBack, onSail, onShop }: Props) {
  const [fresh] = useState(() => freshIn(album, readSeen()));
  useEffect(() => writeSeen(album), [album]);
  const [hidden, setHidden] = useState<ReadonlySet<RybySpeciesId>>(() => new Set(reducedMotion ? [] : fresh));
  const [open, setOpen] = useState<RybySpeciesId | null>(null);
  const mine = useMemo(() => new Map(album.map((entry) => [entry.species, entry])), [album]);
  const onLit = useCallback((id: RybySpeciesId) => {
    navigator.vibrate?.(VIBRATE.album);
    setHidden((all) => new Set([...all].filter((other) => other !== id)));
  }, []);
  // Album otwiera się na pierwszej nowej rybie, w kolejności stron.
  useEffect(() => {
    if (reducedMotion) return;
    const first = RYBY_SPECIES.find((s) => fresh.includes(s.id));
    if (!first) return;
    const timer = setTimeout(() => document.querySelector(`[data-fish="${first.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 350);
    return () => clearTimeout(timer);
  }, [fresh]);
  const shown = mine.size - hidden.size;
  return (
    <>
      <AlbumWoda
        mine={mine}
        hidden={hidden}
        gear={gear}
        onLit={onLit}
        onOpen={setOpen}
        onSail={onSail}
        onShop={onShop}
        header={
          <>
            <button type="button" className="-ml-2 flex min-h-12 items-center gap-1.5 self-start px-2 text-sm" onClick={onBack}>
              <ArrowLeft size={16} weight="bold" aria-hidden />
              Wróć
            </button>
            <div className="flex items-baseline justify-between">
              <h1 className="screen-title">Album</h1>
              <p className="font-mono text-lg font-bold tabular-nums" aria-label={`Gatunki: ${mine.size} z ${RYBY_SPECIES.length}`}>
                <span key={shown} className={`inline-block ${fresh.length && !hidden.has(fresh[0]) ? "animate-[stone-pop_0.35s_ease-out]" : ""}`}>
                  {shown}
                </span>
                /{RYBY_SPECIES.length}
              </p>
            </div>
          </>
        }
      />
      {open && <RybyPodglad id={open} mine={mine} record={records.find(({ species }) => species === open)} gear={gear} onGo={setOpen} onClose={() => setOpen(null)} onSail={onSail} onShop={onShop} />}
    </>
  );
}
