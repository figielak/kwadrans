import { useEffect, useState } from "react";

// Token pierwszej ramki ma postać "KOD:sesja", więc z niego reszta bierze kod pokoju.
const roomCode = () => localStorage.getItem("mg.token1")?.split(":")[0] ?? "";
// Na imprezie wspólny jest jej kod, nie stołu.
const partyCode = () => (JSON.parse(localStorage.getItem("mg.impreza1") ?? "[]") as { code: string }[])[0]?.code ?? "";

/** Tryb testowy (tylko `pnpm dev`): kilka telefonów obok siebie w jednym pokoju. `/dev?n=4` zmienia liczbę graczy, a `/dev?n=4&impreza` sadza ich na wspólnej imprezie. */
export function Dev() {
  const query = new URLSearchParams(location.search);
  const players = Number(query.get("n")) || 2;
  const party = query.has("impreza");
  const shared = party ? partyCode : roomCode;
  const [code, setCode] = useState(shared);

  useEffect(() => {
    const onStorage = () => setCode(shared());
    addEventListener("storage", onStorage);
    return () => removeEventListener("storage", onStorage);
  }, []);

  return (
    <main className="flex flex-wrap gap-4 p-4">
      {Array.from({ length: players }, (_, i) =>
        i === 0 || code ? (
          <iframe
            key={i}
            title={`Gracz ${i + 1}`}
            src={`/?dev=${i + 1}${party ? "&impreza" : ""}${i === 0 ? "" : `&kod=${code}`}`}
            className="h-[780px] w-[390px] rounded-2xl border border-line-2"
          />
        ) : null,
      )}
    </main>
  );
}
