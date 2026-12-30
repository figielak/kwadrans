import { useEffect } from "react";

/** Ekran nie gaśnie, gdy przeglądarka to umie; blokada przepada po ukryciu strony, więc bierzemy ją od nowa. */
export function useAwake(on = true) {
  useEffect(() => {
    if (!on) return;
    let lock: WakeLockSentinel | undefined;
    let gone = false;
    const take = () => {
      if (document.visibilityState !== "visible") return;
      navigator.wakeLock?.request("screen").then((l) => (gone ? void l.release() : (lock = l)), () => {});
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", take);
      void lock?.release();
    };
  }, [on]);
}
