import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { Dev } from "./Dev.tsx";
import { Statystyki } from "./screens/Statystyki.tsx";
import "./index.css";

// Próba Klocków (faza 30): w produkcji warunek jest fałszywy, więc pliku nie ma w paczce.
const Klocki = import.meta.env.DEV && location.pathname === "/dev/klocki" ? lazy(() => import("./games/KlockiDev.tsx").then((m) => ({ default: m.KlockiDev }))) : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* /statystyki: ukryty raport gier, bez linku z aplikacji. */}
    {Klocki ? <Suspense><Klocki /></Suspense> : import.meta.env.DEV && location.pathname === "/dev" ? <Dev /> : location.pathname === "/statystyki" ? <Statystyki /> : <App />}
  </StrictMode>,
);
