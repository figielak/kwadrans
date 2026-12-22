import { RYBY_SPECIES, RYBY_WATERS, type RybyAlbumEntry, rybySpecies, type RybySpeciesId, type RybyWater } from "@kwadrans/games";
import { ArrowLeft } from "@phosphor-icons/react";
import { RybyMedal } from "./RybyMedal.tsx";
import { Ryba } from "./RybyRyba.tsx";
import { cm, WATER_NAME } from "./rybyShow.ts";

const LIVES: Record<RybyWater, string> = { staw: "Żyje w stawie", jezioro: "Żyje w jeziorze", glebina: "Żyje w głębinie" };
/** Tak długa ryba mieści się w karcie na ekranie 360 px. */
const LENGTH = 112;

function Card({ id, entry }: { id: RybySpeciesId; entry: RybyAlbumEntry | undefined }) {
  const { name, water, rarity } = rybySpecies(id);
  return (
    <li className={`tile grid content-start justify-items-center px-2 pb-3 text-center ${entry && rarity === "legendary" ? "ring-2 ring-fg-muted" : ""}`}>
      <Ryba id={id} length={LENGTH} silhouette={entry ? undefined : "var(--color-line-2)"} />
      {entry ? (
        <>
          <h3 className="leading-tight font-bold">{name}</h3>
          <p className="mt-1 flex min-h-6 items-center gap-1.5 font-mono text-sm font-bold whitespace-nowrap tabular-nums">
            {cm(entry.mm)}
            <RybyMedal species={id} mm={entry.mm} short />
          </p>
          <p className="text-sm text-fg-muted">Złowione: {entry.count}</p>
        </>
      ) : (
        <>
          <h3 className="leading-tight font-bold text-fg-muted">Nieznana ryba</h3>
          <p className="mt-1 text-sm text-fg-muted">{LIVES[water]}</p>
        </>
      )}
    </li>
  );
}

/** 24 gatunki według łowisk. Brakujące mają tylko sylwetkę i miejsce; jak je złowić, gracz odkrywa sam. */
export function RybyAlbum({ album, onBack }: { album: readonly RybyAlbumEntry[]; onBack: () => void }) {
  const mine = new Map(album.map((entry) => [entry.species, entry]));
  return (
    <>
      <button type="button" className="-ml-2 flex min-h-12 items-center gap-1.5 self-start px-2 text-sm text-fg-muted" onClick={onBack}>
        <ArrowLeft size={16} weight="bold" aria-hidden />
        Wróć
      </button>
      <div className="flex items-baseline justify-between">
        <h1 className="screen-title">Album</h1>
        <p className="font-mono text-lg font-bold tabular-nums" aria-label={`Gatunki: ${mine.size} z ${RYBY_SPECIES.length}`}>
          {mine.size}/{RYBY_SPECIES.length}
        </p>
      </div>
      {RYBY_WATERS.map((water) => {
        const species = RYBY_SPECIES.filter((s) => s.water === water);
        const caught = species.filter((s) => mine.has(s.id)).length;
        return (
          <section key={water} className="grid gap-2.5" aria-label={WATER_NAME[water]}>
            <div className="mt-2 flex items-baseline justify-between">
              <h2 className="section-title">{WATER_NAME[water]}</h2>
              <p className="font-mono text-sm font-bold text-fg-muted tabular-nums" aria-label={`Gatunki: ${caught} z ${species.length}`}>
                {caught}/{species.length}
              </p>
            </div>
            <ul className="grid grid-cols-2 gap-2.5">
              {species.map(({ id }) => (
                <Card key={id} id={id} entry={mine.get(id)} />
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
