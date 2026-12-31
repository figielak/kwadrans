import { CaretDown, Check, Medal, Minus, Plus, Prohibit, X } from "@phosphor-icons/react";
import { GAMES, KAPSLE_SHORT_ROUNDS, LARGE_SEATS, MIN_LENGTH, modesOf, type RoomView, WYSCIG_SHORT_HEATS, ZAWODY_IDS } from "@kwadrans/games";
import { useLayoutEffect, useRef, useState } from "react";
import { BLURBS, LARGE_BLURBS } from "./blurbs.ts";
import { MINI_GAMES, Players, seats, StartBar } from "./Lobby.tsx";
import { useInvite } from "./Invite.tsx";
import { useDuelScores } from "./Duels.tsx";
import { onRadioKeys } from "./radios.ts";
import { RulesButton } from "./HowToPlay.tsx";
import { MiniTile, SECTIONS } from "./MiniGames.tsx";
import { calm, cameUnseen, useFlight } from "./motion.ts";
import { plural } from "./Records.tsx";
import { GameScene } from "./scenes.tsx";
import { Screen, type Send, TopBar, useStuck } from "./ui.tsx";

interface Props {
  view: RoomView;
  me: string;
  dropped: boolean;
  send: Send;
  onLeave: () => void;
}

/** Zaznaczony wybór w kolorze tego, kto wybrał (obrys i tło 12%); sam kolor uzupełnia ikona albo `aria-pressed`. */
const chosenStyle = (color = "var(--color-fg-muted)") => ({ borderColor: color, backgroundColor: `color-mix(in srgb, ${color} 12%, transparent)` });

/** Ekran gry głównej przed partią: opis, tryb, gracze i start. Gospodarz ustawia, goście widzą to samo tylko do odczytu. */
export function Setup({ view, me, dropped, send, onLeave }: Props) {
  const isHost = view.hostId === me;
  const def = GAMES[view.gameId!];
  // Tryb wybiera gospodarz: zaznaczenie w jego kolorze i z ikoną, nie w akcencie i nie samym kolorem.
  const hostColor = view.players.find((p) => p.id === view.hostId)?.color;
  // Bez zapisanego trybu gra rusza w domyślnym, więc ten jest zaznaczony.
  const modes = modesOf(def.id, view.party);
  const mode = view.mode ?? modes?.find((m) => m.default)?.id ?? modes?.[0]?.id;
  const chosenMode = modes?.find((m) => m.id === mode);
  // Bilans pojedynków w tej grze pod awatarami rywali (22-12).
  const duels = useDuelScores(view, me, def.id);
  const large = !!view.party?.large;
  // Gra z jednym trybem przy dużym stole: nie ma czego wybierać, więc tryb wchodzi do nazwy i opisu.
  const only = modes?.length === 1;
  const { element, invite } = useInvite(view.code);
  // Kafel z lobby „otwiera się” w ten ekran: jego scenka leci na swoje miejsce w karcie.
  const scene = useRef<HTMLDivElement>(null);
  const flight = useFlight();
  // Gość niczego nie dotknął, więc gdy kafla nie widział, karta gry wskakuje sama.
  const [dealt, setDealt] = useState(false);
  useLayoutEffect(() => {
    if (cameUnseen(def.id)) setDealt(true);
    return flight.arrive(scene.current, def.id);
  }, []);
  return (
    <Screen name="setup" dropped={dropped}>
      <TopBar code={view.code} onBack={isHost ? () => send("pickGame", { gameId: null }) : undefined} onLeave={onLeave}>
        {large && view.players.length < LARGE_SEATS && <button type="button" className="min-h-12 px-2 text-sm font-bold text-accent" onClick={invite}>Zaproś</button>}
      </TopBar>
      {large && element}

      {/* Karta gry: scenka mówi, w co zaraz gramy; „Jak grać” to przycisk, bo rozwijany wiersz spychał tryby pod tacę (L-19). */}
      <section className={`tile flex flex-col gap-2 p-3 ${dealt ? "animate-[card-in_0.35s_ease-out]" : ""}`}>
        <div className="flex items-center gap-3">
          <div ref={scene} className="w-24 shrink-0">
            <GameScene id={def.id} />
          </div>
          <div className="min-w-0">
            <h1 className="screen-title">{def.name}</h1>
            <p className="font-mono text-xs text-fg-muted tabular-nums">{only && `${modes[0].name} · `}{seats(def, large ? def.maxPlayers : undefined)}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-sm leading-snug">{only ? LARGE_BLURBS[def.id] : BLURBS[def.id]}</p>
          <RulesButton before gameId={def.id} onOpen={() => send("howTo", { gameId: def.id })} />
        </div>
      </section>

      {/* Gracze nad trybami: przy 6 osobach i trzech trybach lista nie chowa się pod tacą (W09). */}
      <Players view={view} me={me} send={send} duels={duels} />

      {/* Tryby jednym rzędem nazw (przy czterech: dwa na dwa), opis wybranego nad nimi, żeby taca nigdy go nie zasłoniła (L-19). */}
      {modes && modes.length > 1 && (
        <section className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="label shrink-0">{isHost ? "Tryb" : "Tryb wybiera gospodarz"}</h2>
            {chosenMode && (
              <p id="mode-hint" className="text-right text-xs text-fg-muted" aria-live="polite">
                {chosenMode.hint}
              </p>
            )}
          </div>
          <div className="grid gap-2" role="radiogroup" aria-label="Tryb" onKeyDown={onRadioKeys} style={{ gridTemplateColumns: `repeat(${modes.length > 3 ? 2 : modes.length}, minmax(0, 1fr))` }}>
            {modes.map((m) => {
              const on = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  tabIndex={on ? 0 : -1}
                  aria-checked={on}
                  aria-describedby={on ? "mode-hint" : undefined}
                  disabled={!isHost}
                  className={`flex min-h-12 items-center justify-center gap-1.5 rounded-chip border-2 px-2 text-center leading-tight font-semibold press ${
                    on ? "" : "border-transparent bg-surface enabled:hover:border-line disabled:opacity-40"
                  }`}
                  style={on ? chosenStyle(hostColor) : undefined}
                  onClick={() => send("pickMode", { mode: m.id })}
                >
                  {on && <Check size={16} weight="bold" className="shrink-0" aria-hidden />}
                  {m.name}
                </button>
              );
            })}
          </div>
        </section>
      )}

      <StartBar view={view} me={me} send={send} />
    </Screen>
  );
}

/** Co z danej gry wchodzi do Igrzysk. */
const CUP_PARTS: Record<string, string> = { kapsle: `${KAPSLE_SHORT_ROUNDS} rundy`, minigolf: "3 dołki", "wyscig-kurczakow": `${WYSCIG_SHORT_HEATS} gonitwy` };

/** Ekran Igrzysk przed startem: bez ustawień, tylko co będzie grane, gracze i start. */
export function CupSetup({ view, me, dropped, send, onLeave }: Props) {
  const isHost = view.hostId === me;
  return (
    <Screen name="cup" dropped={dropped}>
      <TopBar code={view.code} onBack={isHost ? () => send("pickGame", { gameId: null }) : undefined} onLeave={onLeave} />
      <section className="tile flex flex-col gap-2.5 p-4">
        <div className="flex items-center gap-3">
          <span className="grid size-13 shrink-0 place-items-center rounded-btn bg-accent-soft text-accent" aria-hidden>
            <Medal size={28} />
          </span>
          <div className="min-w-0">
            <h1 className="screen-title">Igrzyska</h1>
            <p className="font-mono text-xs text-fg-muted tabular-nums">2-6 os. · ok. 8 min</p>
          </div>
        </div>
        <p className="text-sm leading-snug">Punkt za każdego pokonanego rywala, a przy remisie na szczycie dogrywka.</p>
        {/* Jedna powierzchnia z kreskami, nie trzy kafle: tu niczego się nie wybiera. */}
        <div>
          <h2 className="label">Gramy we wszystkie · kolejność losowa</h2>
          <ul className="flex flex-col divide-y divide-line">
            {ZAWODY_IDS.map((id) => (
              <li key={id} className="flex items-center gap-3 py-2">
                <GameScene id={id} className="w-14 shrink-0" />
                <span className="flex-1 font-semibold">{GAMES[id].name}</span>
                <span className="text-sm text-fg-muted">{CUP_PARTS[id]}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <Players view={view} me={me} send={send} />
      <StartBar view={view} me={me} send={send} />
    </Screen>
  );
}

/** Gotowe długości turnieju; serwer i tak przytnie liczbę do zaznaczonych i niewykluczonych gier. */
const PRESETS = [
  ["Szybki", 5],
  ["Kwadrans", 10],
  ["Długi", 15],
] as const;
// ponytail: jedna stała na grę (instrukcja + partia + wyniki); liczyć z limitów gier, gdy szacunek zacznie się rozjeżdżać.
const minutes = (games: number) => Math.round(games * 1.5);

/**
 * Ekran turnieju przed startem: gracze, liczba gier (gospodarz) i zwinięty dobór mini-gier, bo zwykle wystarczy losowanie. Przełącznik mówi, co robi dotknięcie gry (na pewno albo wyklucz),
 * resztę losuje serwer. Gry zaznacza każdy w pokoju, lista jest wspólna; przy zaznaczonej grze widać kropkę w kolorze gracza, który to zrobił.
 */
export function TournamentSetup({ view, me, dropped, send, onLeave }: Props) {
  const myColor = view.players.find((p) => p.id === me)?.color;
  const isHost = view.hostId === me;
  const [tool, setTool] = useState<"must" | "skip">("must");
  const bar = useStuck<HTMLDivElement>();
  const { length, must, skip } = view.tournament!.config;
  const available = MINI_GAMES.length - skip.length;
  const random = length - must.length;
  const pick = (config: { length: number }) => send("pickTournament", config);

  const author = (id: string) => view.players.find((p) => p.id === view.markedBy[id]);
  const authorColor = (id: string) => author(id)?.color;
  // Każda zmiana kasuje gotowość gości, więc mówimy o tym, zanim ktoś jej dotknie.
  const someReady = view.players.some((p) => p.id !== view.hostId && p.ready && view.seats.includes(p.id));
  const warning = "Zmiana wymaga ponownej gotowości gości.";
  const skipBlocked = available <= MIN_LENGTH;

  // Dotknięcie włącza stan wybrany przełącznikiem, a kolejne zdejmuje. Wykluczyć się nie da, gdy zostałoby za mało gier.
  function touch(id: string) {
    const on = tool === "must" ? must.includes(id) : skip.includes(id);
    if (!on && tool === "skip" && skipBlocked) return;
    send("markGame", { id, mark: on ? "any" : tool });
  }

  const chosen = plural(must.length, "wybrana", "wybrane", "wybranych");
  const drawn = `${plural(random, "losowa", "losowe", "losowych")} z ${available - must.length}`;
  const summary = must.length === 0 ? `Wylosujemy ${plural(random, "grę", "gry", "gier")}${skip.length > 0 ? ` z ${available}` : ""}` : random === 0 ? `${chosen}, bez losowania` : `${chosen} + ${drawn}`;
  // Liczba gier sama idzie za zaznaczeniami (serwer ją przycina); przy granicy jedno zdanie mówi, czemu dalej się nie da.
  const adjusted =
    random === 0 && must.length > MIN_LENGTH
      ? "Liczba gier rośnie razem z wybranymi, mniej się nie da."
      : length >= available
        ? skip.length > 0
          ? "Więcej gier nie ma: reszta jest wykluczona."
          : "Grane będą wszystkie gry."
        : length <= MIN_LENGTH
          ? `Najmniej ${plural(MIN_LENGTH, "gra", "gry", "gier")} w turnieju.`
          : null;

  return (
    <Screen name="tournament" dropped={dropped}>
      <TopBar code={view.code} onBack={isHost ? () => send("pickGame", { gameId: null }) : undefined} onLeave={onLeave} />

      <div className="flex flex-col gap-1">
        <h1 className="screen-title">Turniej</h1>
        <p className="text-sm text-fg-muted">
          {view.seats.length > 1
            ? "Seria mini-gier. Punkt za każdego pokonanego rywala, wygrywa najwięcej punktów."
            : "Seria mini-gier. Grasz sam, więc liczą się twoje rekordy."}
        </p>
      </div>

      <Players view={view} me={me} send={send} />

      <section className="flex flex-col gap-2">
        <div className="flex min-h-12 items-center justify-between gap-3">
          <h2 className="label" id="tournament-length">
            Liczba gier
          </h2>
          <div className="flex items-center gap-3" role="group" aria-labelledby="tournament-length">
            {isHost && (
              <button
                type="button"
                className="btn btn-ghost size-12 shrink-0 p-0"
                disabled={length <= Math.max(MIN_LENGTH, must.length)}
                onClick={() => pick({ length: length - 1 })}
                aria-label="Mniej gier"
              >
                <Minus size={18} weight="bold" aria-hidden />
              </button>
            )}
            <span className="min-w-8 text-center font-mono text-2xl font-bold tabular-nums" aria-live="polite">
              {length}
            </span>
            {isHost && (
              <button type="button" className="btn btn-ghost size-12 shrink-0 p-0" disabled={length >= available} onClick={() => pick({ length: length + 1 })} aria-label="Więcej gier">
                <Plus size={18} weight="bold" aria-hidden />
              </button>
            )}
          </div>
        </div>
        {(adjusted || (isHost && someReady)) && <p className="-mt-1 text-xs text-fg-muted">{[adjusted, isHost && someReady && warning].filter(Boolean).join(" ")}</p>}
        {isHost && (
          <div className="grid grid-cols-3 gap-2">
            {PRESETS.map(([name, games]) => (
              <button
                key={name}
                type="button"
                aria-pressed={length === games}
                className={`flex min-h-13 flex-col items-center justify-center rounded-chip border-2 text-sm font-semibold press ${
                  length === games ? "" : "border-transparent bg-surface hover:border-line"
                }`}
                // Przyciski długości widzi tylko gospodarz, więc wybór jest w jego (moim) kolorze.
                style={length === games ? chosenStyle(myColor) : undefined}
                onClick={() => pick({ length: games })}
              >
                {name}
                <span className="font-mono text-xs text-fg-muted tabular-nums">{games} gier</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <details
        className="group flex flex-col"
        onToggle={(e) => e.currentTarget.open && e.currentTarget.scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" })}
      >
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-btn bg-surface px-3.5 py-2 press [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="font-bold">Zestaw gier</span>
            <span className="text-sm text-fg-muted">
              {must.length + skip.length === 0
                ? "Wszystkie losowe, dotknij, żeby wybrać"
                : [must.length > 0 && `${must.length} na pewno`, random > 0 && plural(random, "losowa", "losowe", "losowych"), skip.length > 0 && plural(skip.length, "wykluczona", "wykluczone", "wykluczonych")].filter(Boolean).join(" · ")}
            </span>
          </span>
          <CaretDown size={16} weight="bold" className="shrink-0 text-fg-muted transition-transform duration-180 group-open:rotate-180" aria-hidden />
        </summary>
        <div className="mt-3 flex flex-col gap-3.5">
          <p className="text-sm text-fg-muted">
            Zmieniasz zestaw dla wszystkich.{someReady && ` ${warning}`}
          </p>
          {(
            [
              ["Na pewno", must],
              ["Wykluczone", skip],
            ] as const
          ).map(
            ([title, ids]) =>
              ids.length > 0 && (
                <section key={title}>
                  <h2 className="label mb-1">{title}</h2>
                  <ul className="flex flex-col divide-y divide-line rounded-tile bg-surface px-3.5">
                    {ids.map((id) => (
                      <li key={id} className="flex min-h-12 items-center gap-2.5">
                        <span className="size-2.5 shrink-0 rounded-full bg-fg-muted" style={{ backgroundColor: authorColor(id) }} aria-hidden />
                        <span className="min-w-0 flex-1 truncate font-semibold">{GAMES[id].name}</span>
                        {author(id) && <span className="max-w-[40%] truncate text-sm text-fg-muted">{author(id)!.nick}</span>}
                        <button type="button" className="btn-icon -mr-3" aria-label={`${GAMES[id].name}: z powrotem losowo`} onClick={() => send("markGame", { id, mark: "any" })}>
                          <X size={16} weight="bold" aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ),
          )}
      {/* Przyklejony, bo lista jest dłuższa niż ekran, a dotknięcie kafla zależy od tego wyboru. */}
      <div ref={bar} className="top-bar -mx-4 flex items-center gap-2 px-4 pt-2 pb-2">
        <span className="shrink-0 text-sm text-fg-muted">Dotknij, aby:</span>
        {(
          [
            ["must", "Na pewno", Check],
            ["skip", "Wyklucz", Prohibit],
          ] as const
        ).map(([id, label, ToolIcon]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tool === id}
            className={`flex min-h-12 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-btn border-2 text-sm font-semibold press ${
              tool === id ? "" : "border-line-2"
            }`}
            style={tool === id ? chosenStyle(myColor) : undefined}
            onClick={() => setTool(id)}
          >
            <ToolIcon size={16} weight="bold" aria-hidden />
            {label}
          </button>
        ))}
      </div>
      {tool === "skip" && skipBlocked && <p className="-mt-1 text-xs text-fg-muted">Najmniej {plural(MIN_LENGTH, "gra", "gry", "gier")} w turnieju, więcej nie wykluczysz.</p>}

          {SECTIONS.map(([title, ids]) => (
            <section key={title}>
              <h3 className="label mb-2">{title}</h3>
              <div className="grid grid-cols-3 gap-2">
                {ids.map((id) => {
                  const state = must.includes(id) ? "na pewno" : skip.includes(id) ? "bez" : "losowo";
                  const who = state === "losowo" ? undefined : author(id);
                  return (
                    <MiniTile
                      key={id}
                      id={id}
                      place="game"
                      label={`${GAMES[id].name}: ${state}${who ? `, zaznaczył(a) ${who.nick}` : ""}`}
                      picked={state === "na pewno"}
                      color={state === "na pewno" ? who?.color : undefined}
                      dim={state === "bez"}
                      sign={state === "losowo" ? undefined : state === "na pewno" ? <Check size={12} weight="bold" /> : <Prohibit size={12} weight="bold" />}
                      onPick={touch}
                    >
                      {/* Kto zaznaczył, mówi nick, a nie sam kolor (D-14). */}
                      <span className="truncate">{state === "losowo" ? "losowo" : `${state}${who ? ` · ${who.nick}` : ""}`}</span>
                    </MiniTile>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </details>

      {/* Skład i podsumowanie jadą razem z przyciskiem: od razu mówią, co się stanie po starcie. Segment to gra, kolor to ten, kto ją wybrał, obrys to losowanie. */}
      <StartBar
        view={view}
        me={me}
        send={send}
        note={
          <>
            {/* Same losowe gry: puste paski wyglądały jak brakujące wybory. */}
            {must.length > 0 && <div className="flex h-2 gap-0.5" aria-hidden>
              {must.map((id) => (
                <span key={id} className="min-w-0 flex-1 rounded-full bg-fg-muted" style={{ backgroundColor: authorColor(id) }} />
              ))}
              {Array.from({ length: random }, (_, i) => (
                <span key={i} className="min-w-0 flex-1 rounded-full border border-line-2" />
              ))}
            </div>}
            <p className="text-sm" aria-live="polite">
              {summary} <span className="text-fg-muted">· ok. {minutes(length)} min</span>
            </p>
          </>
        }
      />
    </Screen>
  );
}
