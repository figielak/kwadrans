import { averageMs, byHitsThenAverage, type GameDefinition, type PlayerId, ranked, shuffle } from "./core.ts";
import { QUESTIONS, type QuizMove, quizMoveSchema, type QuizResult, validQuiz } from "./quiz.ts";

/** Największy bok siatki: przy 360 px szerokości kafel ma wtedy jeszcze 48 px. */
export const MAX_SIDE = 6;
/** Numer planszy, od którego różnica już nie maleje. */
export const HARD = 16;
/** Różnica obrotu w stopniach, kontrastu odcieni i rozmiaru w punktach %: od MAX na planszy 0 do MIN na planszy HARD. */
export const ANGLE_MAX = 40;
export const ANGLE_MIN = 8;
/** Kontrast (jak w WCAG) innego symbolu do reszty. Stała różnica jasności HSL dawała przy jednych barwach 1,24, a przy innych ledwie widoczne 1,05. */
export const CONTRAST_MAX = 1.8;
export const CONTRAST_MIN = 1.13;
/** Każda figura odcina się od pola siatki (token `raised`, #33271f) co najmniej tyle razy. */
const VISIBLE = 3;
export const TILE_LUMINANCE = 0.0225;
const LIGHT_TOP = 85;
export const SIZE_MAX = 20;
export const SIZE_MIN = 10;
/** Kształt jest losowany tylko dopóki siatka rośnie: inna liczba boków rzuca się w oczy nawet na 6×6. */
export const SHAPE_BOARDS = 8;
const SIZE = 80;
const SIDES_MAX = 8;
/** Oddech: od planszy `BREATH_FROM` co `BREATH_EVERY` mała siatka z innym kształtem, żeby po męczącym szukaniu przyszło szybkie trafienie. */
const BREATH_FROM = 9;
const BREATH_EVERY = 5;
const BREATH_SIDE = 3;
export const isBreath = (i: number) => i >= BREATH_FROM && (i - BREATH_FROM) % BREATH_EVERY === 0;

export type Move = QuizMove;

/** Wielokąt foremny: liczba boków, obrót w stopniach, barwa i jasność HSL (nasycenie zawsze 70%), rozmiar w % pola symbolu. */
export type Symbol = { sides: number; angle: number; hue: number; light: number; size: number };

export interface State {
  players: PlayerId[];
  /** Plansza nr i (= liczba trafień): wszędzie `base`, na polu `odd` symbol `other`. */
  trials: { cols: number; rows: number; odd: number; base: Symbol; other: Symbol }[];
  results: Record<PlayerId, QuizResult>;
}

export type View = State;

const fade = (i: number, max: number, min: number) => Math.round(max - ((max - min) * Math.min(i, HARD)) / HARD);

/** Luminancja względna koloru hsl(hue 70% light%), wzór WCAG. */
export function luminance({ hue, light }: Pick<Symbol, "hue" | "light">): number {
  const l = light / 100;
  const a = 0.7 * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4);
}

export const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

const visible = (hue: number, light: number) => contrast(luminance({ hue, light }), TILE_LUMINANCE) >= VISIBLE;

/** Jasność (co 0,1) o kontraście `want` do bazy; w stronę `sign`, a gdy tam zabrakłoby miejsca albo figura zlałaby się z polem, w drugą. */
function shade(base: Symbol, want: number, sign: number): number {
  const from = luminance(base);
  const search = (dir: number) => {
    for (let step = 1; ; step++) {
      const light = Math.round(base.light * 10 + dir * step) / 10;
      if (light > LIGHT_TOP || !visible(base.hue, light)) return null;
      if (contrast(from, luminance({ hue: base.hue, light })) >= want) return light;
    }
  };
  return search(sign) ?? search(-sign) ?? base.light;
}

// ponytail: wynik liczy klient jak w Kolorze liter, serwer odrzuca tylko nierealne wartości;
// lista dotknięć z czasami liczona na serwerze, gdyby ktoś zaczął oszukiwać.
export const inny: GameDefinition<State, Move> = {
  id: "inny",
  name: "Inny element",
  minPlayers: 1,
  maxPlayers: 6,
  live: { kind: "score" },
  // 30 s rundy + zapas na przeczytanie zasad i Start, jak w Kolorze liter.
  turnSeconds: 90,
  moveSchema: quizMoveSchema,

  setup: (players, rng) => {
    // 0 obrót, 1 odcień, 2 rozmiar, 3 kształt. Rodzaje różnią się trudnością, więc idą potasowanymi kompletami:
    // każda partia ma ich po równo, niezależnie od losowania.
    const kinds: number[] = [];
    while (kinds.length < QUESTIONS) kinds.push(...shuffle(kinds.length < SHAPE_BOARDS ? [0, 1, 2, 3] : [0, 1, 2], rng));
    let hard = 0;
    const int = (n: number) => Math.floor(rng() * n);
    return {
      players,
      trials: Array.from({ length: QUESTIONS }, (_, i) => {
        const breath = isBreath(i);
        const cols = breath ? BREATH_SIDE : Math.min(2 + Math.ceil(i / 2), MAX_SIDE);
        const rows = breath ? BREATH_SIDE : Math.min(2 + Math.floor(i / 2), MAX_SIDE);
        // Oddech nie zużywa rodzaju z kompletu, więc trudne plansze dalej mają ich po równo.
        const kind = breath ? 3 : kinds[hard++];
        const sign = rng() < 0.5 ? -1 : 1;
        // Obrót zawsze na trójkącie: im więcej boków, tym mniej widać, że figura jest obrócona.
        const sides = kind === 0 ? 3 : breath ? 4 + int(2) : kind === 3 ? 3 + Math.floor(i / 3) : 3 + int(SIDES_MAX - 2);
        const hue = int(360);
        let light = 50 + int(11);
        while (!visible(hue, light)) light++;
        const base = { sides, angle: int(120), hue, light, size: SIZE };
        const other =
          kind === 0
            ? { ...base, angle: base.angle + sign * fade(i, ANGLE_MAX, ANGLE_MIN) }
            : kind === 1
              ? { ...base, light: shade(base, CONTRAST_MAX - ((CONTRAST_MAX - CONTRAST_MIN) * Math.min(i, HARD)) / HARD, sign) }
              : kind === 2
                ? { ...base, size: SIZE + sign * fade(i, SIZE_MAX, SIZE_MIN) }
                : { ...base, sides: sides === 3 ? 4 : sides + sign };
        return { cols, rows, odd: int(cols * rows), base, other };
      }),
      results: {},
    };
  },

  validateMove: (state, player, move) => validQuiz(state, player, move),

  applyMove: (state, player, { times, errors }) => ({ ...state, results: { ...state.results, [player]: { times, errors } } }),

  playerView: (state): View => state,

  ...ranked((state: State) => state.results, byHitsThenAverage, { lower: false, score: (r) => r.times.length, tie: { lower: true, score: (r) => averageMs(r.times) } }),

  waitingFor: (state) => state.players.filter((p) => !(p in state.results)),

  timeoutMove: () => ({ type: "result", times: [], errors: 0 }),
};
