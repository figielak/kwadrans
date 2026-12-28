import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { gry } from "./vite.gry.ts";

export default defineConfig({
  plugins: [react(), tailwindcss(), gry()],
  // „Na ryby” rozpoznaje gracza po ciasteczku, więc w dev API musi być pod tym samym adresem co strona.
  // Impreza wysyła klucz we własnym nagłówku, którego inny adres by nie przyjął.
  server: { proxy: Object.fromEntries(["/api/ryby", "/api/impreza"].map((path) => [path, `http://localhost:${process.env.VITE_SERVER_PORT ?? 2567}`])) },
});
