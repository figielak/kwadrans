import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { lazyScreen } from "./chunk.ts";
import { Dev } from "./Dev.tsx";
import { Statystyki } from "./screens/Statystyki.tsx";
import { tvCode } from "./screens/tv.ts";
import "./index.css";

// Wzornik gatunków (27-09), tylko w `pnpm dev`.
const Gatunki = import.meta.env.DEV && location.pathname.replace(/\/$/, "") === "/dev/ryby/gatunki" ? lazy(() => import("./games/RybyGatunki.tsx").then((m) => ({ default: m.RybyGatunki }))) : null;

// Ekran imprezy na telewizor, osobny plik.
const tv = tvCode(location.pathname);
const ImprezaTv = lazyScreen(() => import("./screens/ImprezaTv.tsx").then((m) => m.ImprezaTv));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* /statystyki: ukryty raport gier, bez linku z aplikacji. */}
    {Gatunki ? <Suspense><Gatunki /></Suspense> : import.meta.env.DEV && location.pathname === "/dev" ? <Dev /> : location.pathname === "/statystyki" ? <Statystyki /> : tv ? <Suspense><ImprezaTv code={tv} /></Suspense> : <App />}
  </StrictMode>,
);
