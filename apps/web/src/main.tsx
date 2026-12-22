import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { Dev } from "./Dev.tsx";
import { Statystyki } from "./screens/Statystyki.tsx";
import "./index.css";

// Próba Wyścigu kurczaków (faza 29): w produkcji warunek jest fałszywy, więc pliku nie ma w paczce.
const Kurczaki = import.meta.env.DEV && location.pathname === "/dev/kurczaki" ? lazy(() => import("./games/WyscigKurczakow.tsx").then((m) => ({ default: m.WyscigKurczakow }))) : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* /statystyki: ukryty raport gier, bez linku z aplikacji. */}
    {Kurczaki ? <Suspense><Kurczaki /></Suspense> : import.meta.env.DEV && location.pathname === "/dev" ? <Dev /> : location.pathname === "/statystyki" ? <Statystyki /> : <App />}
  </StrictMode>,
);
