import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { Dev } from "./Dev.tsx";
import { Statystyki } from "./screens/Statystyki.tsx";
import "./index.css";

// Prototyp „Na ryby” (faza 26): ukryta strona do testów, także w produkcji, bez linku z aplikacji. Osobny plik, pobierany tylko tutaj.
const Ryby = location.pathname.replace(/\/$/, "") === "/dev/ryby" ? lazy(() => import("./games/Ryby.tsx").then((m) => ({ default: m.Ryby }))) : null;

// Prototyp wybierania gier (31-05): tylko w dev, znika w 31-08.
const Wybor = import.meta.env.DEV && location.pathname.replace(/\/$/, "") === "/dev/wybor" ? lazy(() => import("./screens/Wybor.tsx").then((m) => ({ default: m.Wybor }))) : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* /statystyki: ukryty raport gier, bez linku z aplikacji. */}
    {Ryby ? <Suspense><Ryby /></Suspense> : Wybor ? <Suspense><Wybor /></Suspense> : import.meta.env.DEV && location.pathname === "/dev" ? <Dev /> : location.pathname === "/statystyki" ? <Statystyki /> : <App />}
  </StrictMode>,
);
