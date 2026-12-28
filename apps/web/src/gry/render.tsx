import { renderToStaticMarkup } from "react-dom/server";
import { GamePage } from "./GamePage.tsx";
import { PAGES } from "./pages.ts";

const ORIGIN = "https://games.figielak.dev";
const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Adresy publicznych stron, ścieżka → id gry. */
export const PATHS = Object.fromEntries(Object.keys(PAGES).map((id) => [`/gry/${id}`, id]));

/** Cały dokument: głowa ze strony głównej (`index.html`, po buildzie z arkuszem stylów) z podmienionym opisem, bez skryptów. */
export function renderPage(id: string, template: string): string {
  const { title, description } = PAGES[id];
  let html = template;
  const swap = (what: string, pattern: RegExp, value: string) => {
    if (!pattern.test(html)) throw new Error(`index.html: brak ${what}, strona gry miałaby opis strony głównej`);
    html = html.replace(pattern, () => value);
  };
  swap("title", /<title>.*?<\/title>/, `<title>${escape(title)}</title>`);
  swap("canonical", /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${ORIGIN}/gry/${id}" />`);
  for (const [name, value] of [["description", description], ["og:title", title], ["og:description", description]]) {
    swap(name, new RegExp(`<meta (name|property)="${name}"[^>]*>`), `<meta ${name.startsWith("og:") ? "property" : "name"}="${name}" content="${escape(value)}" />`);
  }
  swap("root", /<div id="root"><\/div>/, `<div id="root">${renderToStaticMarkup(<GamePage id={id} />)}</div>`);
  return html.replace(/\s*<!--.*?-->/gs, "").replace(/\s*<script.*?<\/script>/gs, "").replace(/\s*<link rel="modulepreload"[^>]*>/g, "");
}
