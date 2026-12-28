import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { nickKey } from "@kwadrans/games";
import { openHidden } from "./hidden.ts";

// Polecenie właściciela, obok działającego serwera: zmiana jest widoczna od razu, bez restartu. Użycie w README.
const USAGE = 'Użycie: node apps/server/src/nicki.ts lista | ukryj "Nick" | pokaz "Nick"';
const path = process.env.DB_PATH ?? "data/games.db";
const [action, ...rest] = process.argv.slice(2);
const nick = rest.join(" ");

function fail(text: string): never {
  console.error(text);
  process.exit(1);
}
if (!["lista", "ukryj", "pokaz"].includes(action) || (action !== "lista" && !nickKey(nick))) fail(USAGE);
// SQLite założyłby pustą bazę pod złą ścieżką i polecenie wyglądałoby na udane.
if (!existsSync(path)) fail(`Nie ma bazy: ${path}. Ustaw DB_PATH albo uruchom z katalogu serwera.`);

const db = new DatabaseSync(path, { timeout: 5000 });
const hidden = openHidden(db);
if (action === "lista") console.log(hidden.list().join("\n") || "Brak ukrytych nicków.");
else {
  const key = nickKey(nick);
  const done = action === "ukryj" ? hidden.hide(nick) : hidden.show(nick);
  console.log(`${key}: ${action === "ukryj" ? (done ? "ukryty" : "był już ukryty") : done ? "znowu widoczny" : "nie był ukryty"}`);
}
db.close();
