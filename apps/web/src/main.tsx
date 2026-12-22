import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { Dev } from "./Dev.tsx";
import { Statystyki } from "./screens/Statystyki.tsx";
import "./index.css";

<<<<<<< HEAD
// Próba Wyścigu kurczaków (faza 29): w produkcji warunek jest fałszywy, więc pliku nie ma w paczce.
const Kurczaki = import.meta.env.DEV && location.pathname === "/dev/kurczaki" ? lazy(() => import("./games/WyscigKurczakow.tsx").then((m) => ({ default: m.WyscigKurczakow }))) : null;
=======
// Prototyp „Na ryby” (faza 26): ukryta strona do testów, także w produkcji, bez linku z aplikacji. Osobny plik, pobierany tylko tutaj.
const Ryby = location.pathname.replace(/\/$/, "") === "/dev/ryby" ? lazy(() => import("./games/Ryby.tsx").then((m) => ({ default: m.Ryby }))) : null;
>>>>>>> master

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* /statystyki: ukryty raport gier, bez linku z aplikacji. */}
<<<<<<< HEAD
    {Kurczaki ? <Suspense><Kurczaki /></Suspense> : import.meta.env.DEV && location.pathname === "/dev" ? <Dev /> : location.pathname === "/statystyki" ? <Statystyki /> : <App />}
=======
    {Ryby ? <Suspense><Ryby /></Suspense> : import.meta.env.DEV && location.pathname === "/dev" ? <Dev /> : location.pathname === "/statystyki" ? <Statystyki /> : <App />}
>>>>>>> master
  </StrictMode>,
);
