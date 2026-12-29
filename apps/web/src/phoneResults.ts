import type { LocalRow } from "@kwadrans/games";
import { useEffect, useRef, useState } from "react";
import { type LocalOut, localResults, queueLocal, sendLocal } from "./net.ts";
import type { SavedParty } from "./party.ts";

const RETRY_MS = 5000;

/** Wyniki i przerwania z jednego telefonu: wysyła czekające od razu, po powrocie internetu i co 5 s. Serwer liczy każdy raz, więc powtórka jest bezpieczna. */
export function usePhoneResults(party: SavedParty, onSent: () => void) {
  const [results, setResults] = useState<Record<string, LocalRow[] | "refused">>({});
  const busy = useRef(false);
  const flush = async () => {
    if (busy.current) return;
    busy.current = true;
    for (const result of localResults(party)) {
      const answer = await sendLocal(party, result);
      if (!answer) break;
      if (answer !== "stopped") setResults((all) => ({ ...all, [result.id]: answer }));
      onSent();
    }
    busy.current = false;
  };
  const latest = useRef(flush);
  latest.current = flush;
  useEffect(() => {
    const go = () => void latest.current();
    go();
    const timer = setInterval(go, RETRY_MS);
    addEventListener("online", go);
    return () => {
      clearInterval(timer);
      removeEventListener("online", go);
    };
  }, []);
  return {
    results,
    post(result: LocalOut) {
      queueLocal(result);
      void flush();
    },
  };
}
