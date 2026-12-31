import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { lazyScreen } from "./chunk.ts";
import { Dev } from "./Dev.tsx";
import { demoGame } from "./gry/demo.ts";
import { Statystyki } from "./screens/Statystyki.tsx";
import { tvCode } from "./screens/tv.ts";
import "./index.css";

// Wzornik gatunków (27-09), tylko w `pnpm dev`.
const Gatunki = import.meta.env.DEV && location.pathname.replace(/\/$/, "") === "/dev/ryby/gatunki" ? lazy(() => import("./games/RybyGatunki.tsx").then((m) => ({ default: m.RybyGatunki }))) : null;
// Demo gry ze strony `/gry/<id>`: partia z botami w samej przeglądarce, osobny plik.
const demo = demoGame(location.pathname);
const Demo = lazyScreen(() => import("./gry/Demo.tsx").then((m) => m.Demo));

// Kadry gier do zrzutów na strony `/gry`, tylko w `pnpm dev`.
const Kadr = import.meta.env.DEV && location.pathname === "/dev/kadr" ? lazy(() => import("./gry/Kadr.tsx").then((m) => ({ default: m.Kadr }))) : null;

// Ekran imprezy na telewizor, osobny plik.
const tv = tvCode(location.pathname);
const ImprezaTv = lazyScreen(() => import("./screens/ImprezaTv.tsx").then((m) => m.ImprezaTv));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* /statystyki: ukryty raport gier, bez linku z aplikacji. */}
    {Gatunki ? <Suspense><Gatunki /></Suspense> : Kadr ? <Suspense><Kadr /></Suspense> : import.meta.env.DEV && location.pathname === "/dev" ? <Dev /> : location.pathname === "/statystyki" ? <Statystyki /> : demo ? <Suspense><Demo id={demo} /></Suspense> : tv ? <Suspense><ImprezaTv code={tv} /></Suspense> : <App />}
  </StrictMode>,
);
