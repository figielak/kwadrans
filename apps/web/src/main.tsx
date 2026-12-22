import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { Dev } from "./Dev.tsx";
import { Statystyki } from "./screens/Statystyki.tsx";
import "./index.css";

// Prototyp „Na ryby” (faza 26): ukryta strona do testów, także w produkcji, bez linku z aplikacji. Osobny plik, pobierany tylko tutaj.
const Ryby = location.pathname.replace(/\/$/, "") === "/dev/ryby" ? lazy(() => import("./games/Ryby.tsx").then((m) => ({ default: m.Ryby }))) : null;
// Wzornik gatunków (27-09), tylko w `pnpm dev`.
const Gatunki = import.meta.env.DEV && location.pathname.replace(/\/$/, "") === "/dev/ryby/gatunki" ? lazy(() => import("./games/RybyGatunki.tsx").then((m) => ({ default: m.RybyGatunki }))) : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* /statystyki: ukryty raport gier, bez linku z aplikacji. */}
    {Gatunki ? <Suspense><Gatunki /></Suspense> : Ryby ? <Suspense><Ryby /></Suspense> : import.meta.env.DEV && location.pathname === "/dev" ? <Dev /> : location.pathname === "/statystyki" ? <Statystyki /> : <App />}
  </StrictMode>,
);
