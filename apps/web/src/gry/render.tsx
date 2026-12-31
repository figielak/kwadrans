import { GAMES } from "@kwadrans/games";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GamePage, ListPage } from "./GamePage.tsx";
import { LIST, PAGES } from "./pages.ts";

const ORIGIN = "https://games.figielak.dev";
const escape = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** Adresy publicznych stron. */
export const PATHS = ["/gry", ...Object.keys(PAGES).map((id) => `/gry/${id}`)];

/** Cały dokument: głowa ze strony głównej (`index.html`, po buildzie z arkuszem stylów) z podmienionym opisem, bez skryptów. */
function render(template: string, path: string, head: { title: string; description: string; image?: string; imageAlt?: string }, body: ReactNode): string {
  let html = template;
  const swap = (what: string, pattern: RegExp, value: string) => {
    if (!pattern.test(html)) throw new Error(`index.html: brak ${what}, strona gry miałaby opis strony głównej`);
    html = html.replace(pattern, () => value);
  };
  const meta = (name: string, value: string) => {
    const kind = name.startsWith("og:") ? "property" : "name";
    swap(name, new RegExp(`<meta ${kind}="${name}"[^>]*>`), `<meta ${kind}="${name}" content="${escape(value)}" />`);
  };
  swap("title", /<title>.*?<\/title>/, `<title>${escape(head.title)}</title>`);
  swap("canonical", /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${ORIGIN}${path}" />`);
  meta("description", head.description);
  meta("og:title", head.title);
  meta("og:description", head.description);
  if (head.image) meta("og:image", ORIGIN + head.image);
  if (head.imageAlt) meta("og:image:alt", head.imageAlt);
  swap("root", /<div id="root"><\/div>/, `<div id="root">${renderToStaticMarkup(body)}</div>`);
  return html.replace(/\s*<!--.*?-->/gs, "").replace(/\s*<script.*?<\/script>/gs, "").replace(/\s*<link rel="modulepreload"[^>]*>/g, "");
}

export const renderPage = (id: string, template: string) =>
  render(template, `/gry/${id}`, { ...PAGES[id], image: `/gry/${id}-og.jpg`, imageAlt: `Zrzut z gry ${GAMES[id].name}` }, <GamePage id={id} />);
export const renderList = (template: string) => render(template, "/gry", { ...LIST, image: "/gry/katalog-og.jpg", imageAlt: "Trzy telefony z grami Mafia, Wyścig kurczaków i Kalambury" }, <ListPage />);
/** Strona spod adresu z `PATHS`. */
export const renderPath = (path: string, template: string) => (path === "/gry" ? renderList(template) : renderPage(path.slice("/gry/".length), template));

/** `sitemap.xml`: strona główna i wszystkie strony z `PATHS`. */
export const renderSitemap = () =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["/", ...PATHS].map((path) => `  <url><loc>${ORIGIN}${path}</loc></url>\n`).join("")}</urlset>\n`;
