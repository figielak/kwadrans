import { entryPage } from "@kwadrans/games";
import type { RequestHandler } from "express";

/** Roboty wyszukiwarek, podglądy linków i narzędzia; „Cubot” to marka telefonów. */
const ROBOT = /(?<!cu)bot|crawl|spider|preview|externalhit|inspect|lighthouse|headless/i;

/**
 * Wejścia na strony gier (`/gry`, `/gry/<id>`): strony nie mają JavaScriptu, więc liczy je serwer, gdy naprawdę wysłał stronę.
 * Sam numer strony, bez IP, nicku i ciasteczka; odświeżenie to kolejne wejście.
 */
export const countVisits = (count: (page: string) => void): RequestHandler => (req, res, next) => {
  const page = req.method === "GET" ? entryPage(req.path) : null;
  const agent = req.get("user-agent") ?? "";
  if (page && agent.startsWith("Mozilla/") && !ROBOT.test(agent) && !req.get("sec-purpose")?.includes("prefetch")) {
    res.on("finish", () => (res.statusCode === 200 || res.statusCode === 304) && count(page));
  }
  next();
};
