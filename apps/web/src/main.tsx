import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { Dev } from "./Dev.tsx";
import { Statystyki } from "./screens/Statystyki.tsx";
import "./index.css";

// Wzornik gatunków (27-09), tylko w `pnpm dev`.
const Gatunki = import.meta.env.DEV && location.pathname.replace(/\/$/, "") === "/dev/ryby/gatunki" ? lazy(() => import("./games/RybyGatunki.tsx").then((m) => ({ default: m.RybyGatunki }))) : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* /statystyki: ukryty raport gier, bez linku z aplikacji. */}
    {Gatunki ? <Suspense><Gatunki /></Suspense> : import.meta.env.DEV && location.pathname === "/dev" ? <Dev /> : location.pathname === "/statystyki" ? <Statystyki /> : <App />}
  </StrictMode>,
);
