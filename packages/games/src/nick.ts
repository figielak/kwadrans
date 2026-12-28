import { normalize } from "./core.ts";

/**
 * Rdzenie wulgaryzmów i obelg na tekście bez polskich znaków. `^` i `$` stoją tam, gdzie rdzeń bywa częścią zwykłego słowa albo nazwiska
 * („Cipiński”, „MaciejEbert”, „Pedałek”). Nowe słowo dopisz razem z niewinnym nickiem w `nick.test.ts`.
 */
const RUDE = [
  /kurw/, /^kurv/, /^korw[ay]$/, /chuj(?!m)/, /^huj(a|e|u|em|owy)?$/, /pierdol|pierdal/, /^(za|po|wy|z|u|od|na|roz|prze|do|s)?jeb(?!ed|el)/, /pizd/, /kutas/,
  /^cip(a|y|ka|ki|ko|e)$/, /dziwk/, /cwel/, /^pedal(y|e|em)?$/, /^ciot[ay]$/, /fuck/, /^cunts?$/, /^nigg(er|a)/, /^bitch/, /^whore/, /hitler/,
  /czarnuch/, /^ciapa(t|k)/, /pedofil/, /gwalciciel/, /^nazi(st.*)?$/, /^faggot/,
];
/** Słowa rozbite spacją w środku („kur wa”): tylko takie, które nie powstają z dwóch zwykłych nicków. */
const SPLIT = /kurw[ay]|pierdol|skurwy|jebac|dziwka|fuck/;
const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s" };

/** Czy nick zawiera wulgaryzm albo obelgę, także z polskimi znakami, cyframi zamiast liter, powtórzeniami i odstępami. */
export function rudeNick(nick: string): boolean {
  const text = normalize(nick);
  // Cyfra bywa literą („kurw4”) albo dopiskiem („kurwa123”), więc sprawdzamy oba odczyty.
  return [text.replace(/[013457@$]/g, (c) => LEET[c]), text.replace(/\d/g, "")].some((read) => {
    const words = read.split(/[^a-z]+/).filter(Boolean);
    // Ciąg bardzo krótkich kawałków to jedno rozstrzelone słowo: „k u r w a”, „ch uj”.
    const spaced = words.map((w) => (w.length <= 2 ? w : " ")).join("").split(" ");
    const joined = words.join("");
    return [...words, ...spaced].some((w) => [w, squeeze(w)].some((form) => RUDE.some((r) => r.test(form)))) || SPLIT.test(joined) || SPLIT.test(squeeze(joined));
  });
}

const squeeze = (word: string) => word.replace(/(.)\1+/g, "$1");
