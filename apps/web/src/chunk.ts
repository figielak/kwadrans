import { type ComponentType, lazy } from "react";

const RETRY_MS = 3000;
const wait = () => new Promise((done) => setTimeout(done, RETRY_MS));

/**
 * Ekran w osobnym pliku. Po wdrożeniu stary plik znika z serwera, a otwarta strona dalej o niego prosi:
 * po nieudanych próbach czekamy na serwer i ładujemy stronę od nowa, zamiast zostawić pusty ekran.
 */
export const lazyScreen = <P,>(load: () => Promise<ComponentType<P>>) =>
  lazy(async () => {
    for (let tries = 0; tries < 2; tries++) {
      try {
        return { default: await load() };
      } catch {
        await wait();
      }
    }
    while (!(await fetch("/health").then((r) => r.ok, () => false))) await wait();
    location.reload();
    return new Promise<never>(() => {});
  });
