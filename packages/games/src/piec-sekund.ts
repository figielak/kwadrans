import { z } from "zod";
import { type GameDefinition, ranked, shuffle } from "./core.ts";

export const ROTATIONS = 3;
export const SECONDS = { ready: 15, read: 2, play: 5, check: 12, over: 0 };
const MODES = [
  { id: "normalne", name: "Normalne", hint: "codzienne rzeczy, miejsca i skojarzenia", default: true },
  { id: "dorosli", name: "18+", hint: "ostro: seks, randki, alkohol, tylko dla dorosłych" },
];
/** Na przeczytanie są dwie sekundy, więc zadanie jest krótkie i ma dużo oczywistych odpowiedzi. */
const NORMAL = [
  "owoce z pestką",
  "rzeczy na literę K",
  "powody spóźnienia",
  "rzeczy, które brzęczą",
  "miasta nad morzem",
  "rzeczy z kieszeni",
  "dania z ziemniaków",
  "zwierzęta w paski",
  "rzeczy, które topnieją",
  "zawody z mundurem",
  "polskie rzeki",
  "rzeczy na weselu",
  "gatunki drzew",
  "rzeczy, które mają koła",
  "postacie z bajek",
  "smaki lodów",
  "rzeczy w lodówce",
  "sporty bez piłki",
  "sposoby na nudę",
  "europejskie stolice",
  "rzeczy, które można zgubić",
  "rodzaje makaronu",
  "imiona na M",
  "rzeczy pod łóżkiem",
  "instrumenty strunowe",
  "dodatki do pizzy",
  "rzeczy w apteczce",
  "zwierzęta z ogonem",
  "rzeczy, które świecą",
  "powody do świętowania",
  "rzeczy na plaży",
  "marki samochodów",
  "rzeczy z drewna",
  "nocne zwierzęta",
  "rzeczy, które pływają",
  "składniki sałatki",
  "rzeczy w plecaku",
  "rzeczy, które parzą",
  "sposoby podróżowania",
  "słowa na literę S",
  "rzeczy z guzikami",
  "rodzaje pieczywa",
  "gry na podwórku",
  "rzeczy na kempingu",
  "rzeczy, które pachną",
  "zwierzęta z rogami",
  "rzeczy z ekranem",
  "powody do śmiechu",
];
const ADULT = [
  "pozycje seksualne",
  "gadżety erotyczne",
  "miejsca na szybki numerek",
  "wymówki, żeby nie uprawiać seksu",
  "powody, żeby zerwać",
  "rzeczy z sex shopu",
  "słowa na penisa",
  "słowa na cycki",
  "słowa na seks",
  "określenia na masturbację",
  "rodzaje alkoholu",
  "drinki z wódką",
  "sposoby na kaca",
  "rzeczy, które robi się po pijaku",
  "powody, żeby się napić",
  "teksty na podryw",
  "imprezowe gry z piciem",
  "teksty, które psują nastrój",
  "rzeczy, które podniecają",
  "rzeczy, które zabijają ochotę",
  "części ciała do całowania",
  "strefy erogenne",
  "fetysze",
  "kategorie porno",
  "metody antykoncepcji",
  "smaki prezerwatyw",
  "rzeczy w szufladzie przy łóżku",
  "rzeczy do zabawy w łóżku",
  "jedzenie, które pasuje do seksu",
  "kształty jak penis",
  "odgłosy z sypialni",
  "słowa krzyczane w łóżku",
  "rzeczy, które mówi się po seksie",
  "przebrania do łóżka",
  "rodzaje bielizny",
  "zawody, które podniecają",
  "powody zdrady",
  "miejsca, gdzie ukryć kochanka",
  "kłamstwa na pierwszej randce",
  "wpadki na pierwszej randce",
  "powody, żeby uciec z randki",
  "sygnały, że ktoś chce seksu",
  "sposoby na udany flirt",
  "aplikacje i strony randkowe",
  "wpadki w trakcie seksu",
  "powody, żeby przerwać seks",
  "rzeczy, które robi się nago",
  "miejsca, gdzie głupio być nago",
  "rzeczy z wieczoru kawalerskiego",
  "zadania do rozbieranej butelki",
  "przekleństwa",
  "wyzwiska dla byłych",
  "powody, żeby napisać do byłych",
  "powody, żeby nie pisać do byłych",
  "miejsca, w których się rzyga",
  "powody wizyty na komendzie",
  "tatuaże, których się żałuje",
  "rzeczy ukrywane przed rodzicami",
  "seksowni aktorzy i aktorki",
  "rzeczy, których żałuje się rano",
];
const round = z
  .number()
  .int()
  .min(1)
  .max(6 * ROTATIONS);
const moveSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("start"), round }),
  z.object({ type: z.literal("go"), round }),
  z.object({ type: z.literal("stop"), round }),
  z.object({ type: z.literal("mark"), round, ok: z.boolean() }),
]);
type Move = z.infer<typeof moveSchema>;
type State = {
  players: string[];
  scores: Record<string, number>;
  round: number;
  phase: keyof typeof SECONDS;
  prompts: string[];
  absent: string[];
  /** Kto oceni bieżącą turę. Od startu ta sama osoba, bo to ona słucha; zmienia ją tylko jej wyjście. */
  judge: string;
  previous: string | null;
  last: boolean | null;
};
/** `queue`: kto jeszcze odpowie po tej turze, po kolei; w ostatniej turze pusta. */
export type View = Omit<State, "prompts"> & { speaker: string; queue: string[]; prompt: string | null };
const speaker = (s: State) => s.players[(s.round - 1) % s.players.length];
/** Oceny pilnuje najbliższa obecna osoba po mówiącym. */
function withJudge(s: State): State {
  const offset = s.round % s.players.length;
  const judge = [...s.players.slice(offset), ...s.players.slice(0, offset)].find((id) => !s.absent.includes(id)) ?? s.judge;
  return { ...s, judge };
}
const queue = (s: State) =>
  s.prompts.flatMap((_, i) => {
    const id = s.players[i % s.players.length];
    return i < s.round || s.absent.includes(id) ? [] : [id];
  });

function advance(s: State, last: boolean | null): State {
  let round = s.round + 1;
  while (round <= s.prompts.length && s.absent.includes(s.players[(round - 1) % s.players.length])) round++;
  const done = round > s.prompts.length;
  return withJudge({ ...s, previous: speaker(s), last, phase: done ? "over" : "ready", round: done ? s.round : round });
}
const ranking = ranked(
  (s: State) => s.scores,
  (a, b) => b - a,
);
export const piecSekund: GameDefinition<State, Move> = {
  id: "piec-sekund",
  name: "5 sekund",
  minPlayers: 2,
  maxPlayers: 6,
  modes: MODES,
  moveSchema,
  setup(seats, rng, mode) {
    const players = shuffle(seats, rng);
    return {
      players,
      judge: players[1],
      scores: Object.fromEntries(seats.map((p) => [p, 0])),
      round: 1,
      phase: "ready",
      prompts: shuffle(mode === "dorosli" ? ADULT : NORMAL, rng).slice(0, seats.length * ROTATIONS),
      absent: [],
      previous: null,
      last: null,
    };
  },
  waitingFor: (s) => (s.phase === "over" ? [] : [s.phase === "check" ? s.judge : speaker(s)]),
  turn: (s) => ({ key: `${s.round}:${s.phase}:${s.phase === "check" ? s.judge : ""}`, seconds: SECONDS[s.phase] }),
  validateMove(s, id, m, ctx) {
    if (m.round !== s.round) return false;
    switch (m.type) {
      case "start":
        return id === speaker(s) && s.phase === "ready";
      case "go":
        return id === speaker(s) && s.phase === "read" && ctx?.source === "timeout";
      case "stop":
        return id === speaker(s) && s.phase === "play" && ctx?.source === "timeout";
      case "mark":
        return id === s.judge && s.phase === "check" && typeof m.ok === "boolean";
    }
  },
  timeoutMove({ phase, round }) {
    if (phase === "ready") return { type: "start", round };
    if (phase === "read") return { type: "go", round };
    if (phase === "play") return { type: "stop", round };
    return { type: "mark", round, ok: false };
  },
  applyMove(s, _, m) {
    if (m.type === "start") return { ...s, phase: "read" };
    if (m.type === "go") return { ...s, phase: "play" };
    if (m.type === "stop") return { ...s, phase: "check" };
    const id = speaker(s);
    const scores = { ...s.scores, [id]: s.scores[id] + Number(m.ok) };
    return advance({ ...s, scores }, m.ok);
  },
  leave(s, id) {
    const next = { ...s, absent: [...s.absent, id] };
    if (speaker(s) === id) return advance(next, null);
    return s.judge === id ? withJudge(next) : next;
  },
  rejoin(s, id) {
    const next = { ...s, absent: s.absent.filter((p) => p !== id) };
    // Po starcie ocenia ten, kto słucha, a nie ten, kto właśnie wrócił.
    return s.phase === "ready" ? withJudge(next) : next;
  },
  playerView(s): View {
    const { prompts, ...rest } = s;
    return {
      ...rest,
      speaker: speaker(s),
      queue: queue(s),
      prompt: s.phase === "ready" || (s.phase === "over" && s.last === null) ? null : prompts[s.round - 1],
    };
  },
  isOver: (s) => (s.phase === "over" ? { ...ranking.isOver(s), places: ranking.places(s) } : null),
  places: ranking.places,
};
