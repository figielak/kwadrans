import { type WyznaniaView, type RankingZnajomychView, type PiecSekundView } from "@kwadrans/games";
import { Wyznania } from "../games/Glosowanie.tsx";
import { RankingZnajomych } from "../games/RankingZnajomych.tsx";
import { PiecSekund } from "../games/PiecSekund.tsx";
import type { Room } from "@colyseus/sdk";
import { ArrowCounterClockwise, ArrowLeft, ArrowRight, ArrowUp, Check, House, Play, Shuffle, SignOut, Trophy, UsersThree } from "@phosphor-icons/react";
import { resultWinners, type BezFiltraView, type MafiaView, type PodPrzykrywkaView, type TajniacyView, BALON_BALLOONS, type BalonView, CHINCZYK_TRACK, type ChinczykView, type CzolkoView, GAMES, initials, isDone, KALAMBURY_HALF_SECONDS, type KalamburyView, type KampusTourView, type KapsleView, type KatView, type KropkiIKreskiView, type KropkiView, type LabiryntView, type LicytacjaView, type MemoryView, SOLO_GAME_IDS, type MinigolfView, nickKey, MAX_PLAYERS, type PanstwaMiastaView, type PiecWRzedzieView, type PodrobkaView, type PoprawkaView, QUIZ_DURATION_MS, type RecordRow, type RokView, PARTY_PLAY_POINTS, type PartyMine, type RoomView, ROK_ROUNDS, SCHULTE_SIZE, type SchulteView, type SimonView, standing, standings, type StatkiView, tableRecord, tablePlaces, SUDOKU_BLANKS, type SudokuView, WIEZA_LEVELS, type WiezaView, winner as tournamentWinner, WYSCIG_RUN_TICKS, WYSCIG_TICKS_PER_SECOND, type WyscigView, ZAWODY_IDS } from "@kwadrans/games";
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Chinczyk } from "../games/Chinczyk.tsx";
import { KampusTour } from "../games/KampusTour.tsx";
import { Memory } from "../games/Memory.tsx";
import { MiniGame } from "../games/MiniGame.tsx";
import { Kalambury } from "../games/Kalambury.tsx";
import { PanstwaMiasta } from "../games/PanstwaMiasta.tsx";
import { KropkiIKreski } from "../games/KropkiIKreski.tsx";
import { Labirynt } from "../games/Labirynt.tsx";
import { Mafia, MafiaSummary } from "../games/Mafia.tsx";
import { useMafiaShow } from "../games/mafiaShow.ts";
import { MafiaShow } from "../games/MafiaTown.tsx";
import { Tajniacy, TajniacySummary } from "../games/Tajniacy.tsx";
import { Czolko } from "../games/Czolko.tsx";
import { CzolkoKim } from "../games/CzolkoKim.tsx";
import { PodPrzykrywka, PodPrzykrywkaSummary } from "../games/PodPrzykrywka.tsx";
import { Podrobka } from "../games/Podrobka.tsx";
import { Poprawka } from "../games/Poprawka.tsx";
import { Kapsle } from "../games/Kapsle.tsx";
import { beforeRound } from "../games/kapsleShow.ts";
import { WyscigKurczakow } from "../games/WyscigKurczakow.tsx";
import { Minigolf } from "../games/Minigolf.tsx";
import { beforeHole } from "../games/minigolfShow.ts";
import { beforeVerdict, BezFiltra, BezFiltraVerdict } from "../games/BezFiltra.tsx";
import { Licytacja } from "../games/Licytacja.tsx";
import { PiecWRzedzie } from "../games/PiecWRzedzie.tsx";
import { FleetLeft, Statki } from "../games/Statki.tsx";
import { createLiveStore, liveActive, LiveContext, type LiveValues } from "../live.ts";
import { canReact, createMomentStore, createQuickStore, createReactionStore, funnyFrom, leadChange, leaderOf, leadText, momentFrom, quickFor } from "../moments.ts";
import { fetchRecords, watchLive, watchReact } from "../net.ts";
import { decisionKey, harmedNow, VIBRATE } from "../vibrate.ts";
import { formatBest, formatGap, formatRecord, plural, RecordPanel } from "./Records.tsx";
import { eveningLine, heroResult, kampusByWealth, kampusReason, reducedMotion, resultModel, seriesHero, seriesLine, seriesTitle, shouldReveal, partyLine } from "./results.ts";
import { myPhaseTitle, teamWaitingTitle, turnWords, waitingTitle } from "./header.ts";
import { leaveEffect, leftMoment, peopleOf, type Person, remembered } from "./left.ts";
import { looksOf } from "./Bust.tsx";
import { type GameDot, Glow, HeroSlot, IntroContext, LiveBoard, LiveGameDots, Moment, ReactionLayer, ReactionToggle, EveningTable, ResultDetails, ResultHero, Screen, Sheet, StickyBar, type Send, TimePill, TrayNote, VoteCards } from "./ui.tsx";
import { RulesButton } from "./HowToPlay.tsx";
import { Duels } from "./Duels.tsx";
import { ICONS } from "./Lobby.tsx";
import { showWinner } from "./motion.ts";
import { VoteStage } from "./Vote.tsx";

interface Props {
  room: Room;
  view: RoomView;
  me: string;
  dropped: boolean;
  send: Send;
  onLeave: () => void;
  /** Napis zamiast „Wyjdź” po partii w demie: stamtąd idzie się grać ze znajomymi. */
  leaveLabel?: string;
}

/**
 * Gry główne, których wynik to jedna liczba: bohater po partii pokazuje ją przy graczu z różnicą do osoby wyżej.
 * Od 22-04 to jedyne miejsce wyniku po partii (pigułki znikają), więc wynik ma każda gra z rankingiem i liczbą.
 */
const totals = (view: unknown, id: string) => (view as { totals: Record<string, number> }).totals[id] ?? Number.NaN;
const MAIN_SCORE: Record<string, (view: unknown, id: string) => number> = {
  minigolf: (view, id) => (view as MinigolfView).total[id] ?? Number.NaN,
  kapsle: (view, id) => (view as KapsleView).score[id] ?? Number.NaN,
  "wyscig-kurczakow": (view, id) => (view as WyscigView).total[id] ?? Number.NaN,
  poprawka: (view, id) => (view as PoprawkaView).counts[id] ?? Number.NaN,
  "anonimowe-wyznania": (view, id) => (view as WyznaniaView).scores[id] ?? Number.NaN,
  "ranking-znajomych": (view, id) => (view as RankingZnajomychView).scores[id] ?? Number.NaN,
  "piec-sekund": (view, id) => (view as PiecSekundView).scores[id] ?? Number.NaN,
  "bez-filtra": (view, id) => (view as BezFiltraView).scores[id] ?? Number.NaN,
  licytacja: (view, id) => (view as { score: Record<string, number> }).score[id] ?? Number.NaN,
  memory: (view, id) => (view as MemoryView).owner.filter((o) => o === id).length / 2,
  chinczyk: (view, id) => (view as ChinczykView).pawns[id]?.filter((p) => p >= CHINCZYK_TRACK).length ?? Number.NaN,
  "kropki-i-kreski": (view, id) => {
    const v = view as KropkiIKreskiView;
    const seat = v.players.indexOf(id);
    return seat < 0 ? Number.NaN : v.boxes.filter((b) => b === seat).length;
  },
  // Majątek z końca ostatniej rundy, tylko gdy to on rozstrzyga; po monopolu i bankructwie mówi powód pod tytułem.
  "kampus-tour": (view, id) => {
    const v = view as KampusTourView;
    return kampusByWealth(v) && !v.bankrupt.includes(id) ? (v.stats?.wealth[id]?.at(-1) ?? Number.NaN) : Number.NaN;
  },
  kalambury: totals,
  podrobka: totals,
  czolko: totals,
  "panstwa-miasta": totals,
};

/** Gry, w których wynik w trakcie partii stoi przy kropkach graczy w nagłówku zamiast osobnego rzędu pod nim (22-05, D01). */
const SCORE_ON_DOTS = new Set(["kropki-i-kreski", "licytacja", "kapsle", "minigolf", "wyscig-kurczakow", "poprawka", "czolko", "anonimowe-wyznania", "ranking-znajomych", "piec-sekund", "bez-filtra"]);

export function Game({ room, view, me, dropped, send, onLeave, leaveLabel }: Props) {
  const game = view.game!;
  const teamResult = !!game.result?.winners;
  const def = GAMES[view.gameId!];
  const mafia = def.id === "mafia";
  const undercover = def.id === "pod-przykrywka" ? game.view as PodPrzykrywkaView : null;
  // Do piętnastu osób: stoją na planszy gry, więc nagłówek nie ma kropek ani pigułek.
  const crowd = mafia || !!undercover;
  // „Kim jestem?” przy dużym stole: kilkanaście kółek nie mieści się w rzędzie, a lista pod hasłem ma osoby i punkty.
  const longList = def.id === "czolko" && view.phase === "playing" && view.seats.length > MAX_PLAYERS;
  // Mafia: świt i werdykt mają odsłonę na cały ekran; do imienia milczą też wibracje, bo zdradzałyby, kto odpadł.
  const mafiaShow = useMafiaShow(mafia ? game.view as MafiaView : null);
  // Kto wyszedł, dalej jest w grze: nicki i kolory na każdej planszy biorą się stąd, nie z listy pokoju.
  const [seen] = useState(() => new Map<string, Person>());
  const people = useMemo(() => remembered(peopleOf(view), seen), [view]);
  const person = (id: string | undefined) => people.find((p) => p.id === id);
  const hush = !!mafiaShow && !mafiaShow.named;
  const talk = view.phase === "playing" && ((mafia && (game.view as MafiaView).phase === "day") || undercover?.phase === "talk" || (def.id === "piec-sekund" && ["read", "play"].includes((game.view as PiecSekundView).phase)));
  const bezFiltra = def.id === "bez-filtra" ? game.view as BezFiltraView : null;
  const nick = (id: string | undefined) => person(id)?.nick ?? "Gracz";
  const seated = view.seats.includes(me);
  const myTurn = view.phase === "playing" && game.waitingFor.includes(me);
  // Mini-gra przed oddaniem wyniku i telefon przy czole w Czółku: emotka zasłoniłaby pole gry albo hasło.
  const forehead = def.id === "czolko" && (game.view as CzolkoView).phase === "play" && !(game.view as CzolkoView).kim;
  const measuring = (def.minPlayers === 1 || forehead) && view.phase === "playing" && seated && myTurn;
  // Wartości na żywo: magazyn poza stanem Reacta, kropki czytają go same.
  const [liveStore] = useState(createLiveStore);
  useEffect(() => watchLive(room, (m) => liveStore.set(m.id, m.value)), [room, liveStore]);
  useEffect(() => liveStore.sync(game.live, game.intro), [game, liveStore]);
  const liveOn = liveActive(def, view.seats, me);
  const liveChannel = useMemo(
    () => (liveOn ? { send: (value: number) => room.send("live", { value }), report: (value: number) => liveStore.report(me, value) } : null),
    [liveOn, room, me, liveStore],
  );
  // Chwile: poprzedni widok w refie, po zmianie gry w turnieju nie ma z czym porównać. Kampus Tour porównuje sam, po dojściu pionka.
  const [momentStore] = useState(createMomentStore);
  // Po ważnej chwili przycisk reakcji sam podsuwa trzy emotki. Kampus Tour, Kapsle i Minigolf zgłaszają ją same, po swoim pokazie.
  const [quickStore] = useState(createQuickStore);
  const suggest = () => quickStore.show(quickFor(def.id));
  const [kapsleReplay, setKapsleReplay] = useState(false);
  const [golfRolling, setGolfRolling] = useState(false);
  // Kapsle do końca powtórki i Minigolf, póki toczą się piłki: kropki trzymają punkty sprzed rundy, żeby nie zdradzały wyniku.
  const scoreView = def.id === "kapsle" && kapsleReplay ? beforeRound(game.view as KapsleView) : def.id === "minigolf" && golfRolling ? beforeHole(game.view as MinigolfView) : game.view;
  // Bez filtra: kropki nie zdradzają autora, zanim zejdzie z niego cenzura.
  const [verdictSecret, setVerdictSecret] = useState(false);
  const dotView = bezFiltra && verdictSecret ? beforeVerdict(bezFiltra) : scoreView;
  const seenView = useRef<{ id: string; view: unknown } | null>(null);
  useEffect(() => {
    const prev = seenView.current?.id === def.id ? seenView.current.view : null;
    seenView.current = { id: def.id, view: game.view };
    if (view.phase !== "playing" || def.id === "kampus-tour") return;
    const moment = momentFrom(def.id, prev, game.view, me, nick);
    if (moment) momentStore.show(moment);
    // Mafia: kart w rozmowie bywa kilka pod rząd, a podsunięte emotki zasłaniałyby czas.
    if ((moment && !mafia) || funnyFrom(def.id, prev, game.view)) suggest();
  }, [game.view, def.id]);
  // Wyjście i powrót innych. Kto właśnie mierzy w ciszy albo ma telefon przy czole, zobaczy to po kropkach.
  const seenRoom = useRef<RoomView | null>(null);
  useEffect(() => {
    const moment = leftMoment(seenRoom.current, view);
    seenRoom.current = view;
    if (moment && !(measuring && !def.live)) momentStore.show(moment);
  }, [view]);
  // Zmiana prowadzenia: odniesieniem jest ostatni stan z liderem, żeby remis po drodze nie gubił zmiany. Bez stanu Reacta, więc gra się nie renderuje.
  const leadBase = useRef<LiveValues>({});
  useEffect(() => {
    if (def.live?.kind !== "score" || view.phase !== "playing") return;
    return liveStore.subscribe(() => {
      const live = liveStore.get();
      const who = leadChange(leadBase.current, live);
      if (leaderOf(live) || !Object.keys(live).length) leadBase.current = live;
      if (who) momentStore.show({ text: leadText(who, me, nick), playerId: who });
    });
  }, [def.live?.kind, view.phase, view.players, me, liveStore, momentStore]);
  // Reakcje: u grającego w mini-grze czekają do końca pomiaru, więc nic nie rusza się w trakcie.
  const [reactionStore] = useState(createReactionStore);
  useEffect(() => watchReact(room, (m) => reactionStore.showReaction(m)), [room, reactionStore]);
  useEffect(() => reactionStore.setHeld(measuring), [measuring, reactionStore]);
  const reactable = canReact({ mini: def.minPlayers === 1, phase: view.phase, seated, waiting: myTurn, people: view.players.length });
  const react = (index: number) => send("react", { index });
  const waitingNicks = game.waitingFor.filter((id) => id !== me).map(nick).join(" i ");

  // Tryb cichy: krótka wibracja zamiast dźwięku, gdy czeka na mnie nowa decyzja (tura albo nowa faza).
  const decision = view.phase === "playing" && !hush ? decisionKey(def.id, game.view, me, game.waitingFor) : null;
  useEffect(() => {
    // Szkoda, która przyszła razem z turą (Kolokwium), jest ważniejsza niż sama tura.
    if (decision !== null && !harmedNow()) navigator.vibrate?.(VIBRATE.turn);
  }, [decision]);

  // Kalambury: serwer ma dwa limity po 40 s (po pierwszym odsłania literę), a gracz widzi jeden pasek na całe rysowanie.
  // W pierwszej połowie do czasu dochodzi cała druga; memo po wiadomości, żeby termin nie przesuwał się przy każdym renderze.
  const drawTime = useMemo(() => {
    const k = def.id === "kalambury" ? (game.view as KalamburyView) : null;
    if (k?.phase !== "draw" || game.msLeft === null) return null;
    return { msLeft: game.msLeft + (k.half === 0 ? KALAMBURY_HALF_SECONDS * 1000 : 0), total: 2 * KALAMBURY_HALF_SECONDS };
  }, [game, def.id]);

  // Quizy (Kolor liter, Liczenie, Inny element, Dziesiątki): w rundzie pasek w nagłówku pokazuje jej 30 s zamiast limitu platformy.
  const [round, setRound] = useState<{ msLeft: number } | null>(null);
  const onRound = (msLeft: number | null) => setRound(msLeft === null ? null : { msLeft });
  // Dotknięcie kropek rozwija pełne dane graczy; nowa gra i koniec partii zwijają nagłówek.
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [view.phase, view.gameId]);
  // Poświata tła w kolorze gracza, na którego czekamy; poza turą jednej osoby zostaje akcent.
  // Kalambury: zawsze kolor rysującego, bo czekamy na zgadujących, a uwaga jest na rysunku.
  // Państwa-miasta: wszyscy działają naraz, więc u każdego, na kogo czekamy, jego własny kolor (pasek limitu i poświata).
  const simultaneous = isSimultaneous(def.id, game.view);
  const focus =
    bezFiltra
      ? (myTurn ? me : undefined)
      : def.id === "kalambury"
      ? (game.view as KalamburyView).drawer
      : def.id === "anonimowe-wyznania" || def.id === "ranking-znajomych" || def.id === "panstwa-miasta" || def.id === "podrobka" || def.id === "tajniacy" || mafia || ((undercover || def.id === "licytacja" || def.id === "statki" || ZAWODY_IDS.includes(def.id)) && simultaneous)
        ? game.waitingFor.includes(me)
          ? me
          : undefined
        : game.waitingFor.length === 1
          ? game.waitingFor[0]
          : undefined;
  const turnColor = view.phase === "playing" && focus ? person(focus)?.color : undefined;
  // Czekamy na mnie: ramka ekranu w moim kolorze, tylko przy co najmniej dwóch grających (sam gracz czeka zawsze na siebie).
  const myFrame = !!turnColor && focus === me && view.seats.length > 1;

  // Rekordy mini-gry: stan sprzed partii (cel na ekranie instrukcji, porównanie po partii) i po niej, gdy serwer zapisał wyniki.
  // Rekordy pamiętają, której są gry: po głosowaniu ten sam ekran dostaje nową grę, zanim efekt niżej je wyczyści,
  // a gra główna nie ma jak czytać cudzych rekordów (31-10, ekran się wywalał).
  const [stored, setRecords] = useState<{ gameId: string; before: RecordRow[] | null; after: RecordRow[] | null }>({ gameId: def.id, before: null, after: null });
  const records = stored.gameId === def.id ? stored : { before: null, after: null };
  const scored = !!def.record && (view.phase === "playing" || !!game.result?.ranking);
  useEffect(() => {
    if (!scored) return;
    let stale = false;
    const over = view.phase === "over";
    if (!over) setRecords({ gameId: def.id, before: null, after: null });
    fetchRecords().then((all) => {
      // Bez odpowiedzi serwera panelu nie ma: pusta lista udawałaby pierwszy wynik.
      if (stale || !all) return;
      const rows = all[def.id] ?? [];
      setRecords((r) => (over ? { gameId: def.id, before: r.gameId === def.id ? r.before : null, after: rows } : { gameId: def.id, before: rows, after: null }));
    });
    return () => {
      stale = true;
    };
  }, [def.id, view.phase, scored]);

  // Turniej: w nagłówku numer gry; po ostatniej grze bohaterem jest tabela całej serii, a ta gra schodzi do szczegółów (L-36).
  const t = view.tournament;
  const tournamentOver = !!t && view.phase === "over" && isDone(t);
  const champion = t && tournamentOver ? tournamentWinner(t, view.seats) : undefined;
  const final = tournamentOver && view.seats.length > 1;
  // Bohater wyników: nie czeka na rekordy.
  const colorOf = (id: string) => person(id)?.color;
  const { record } = def;
  const gameHero =
    view.phase === "over" && !(tournamentOver && !final)
      ? heroResult({
          result: game.result,
          places: game.places,
          seats: view.seats,
          scoreOf: record
            ? (id) => ({ best: record.score(game.view, id), tie: finite(record.tie?.score(game.view, id)) })
            : MAIN_SCORE[def.id] && ((id) => ({ best: MAIN_SCORE[def.id](game.view, id), tie: null })),
          format: (best) => formatBest(def.id, best),
          gap: (gap) => formatGap(def.id, gap),
          me,
          nick,
        })
      : null;
  const hero = final ? seriesHero(t, view.seats, me, nick) : gameHero;
  // Chwila nagrody (nowy rekord, awans): ten sam model co panel rekordów, raz na partię, bo rekordy po partii przychodzą raz.
  // Odświeżenie nie ma rekordów sprzed partii, więc nie nagradza drugi raz.
  // W przerwie serii siedzi już także ktoś, kto wrócił i w tę grę nie grał: gra nie ma jego wyniku.
  const ranked = !!game.result?.ranking?.includes(me);
  const myRecord = view.phase === "over" && ranked && record ? { best: record.score(game.view, me), tie: finite(record.tie?.score(game.view, me)) } : undefined;
  const model =
    view.phase === "over" && record && game.result?.ranking && records.after && myRecord && Number.isFinite(myRecord.best)
      ? resultModel({ before: records.before, after: records.after, nick: nick(me), order: record, score: myRecord, format: (s) => formatRecord(def.id, s), gap: (g) => formatGap(def.id, g) })
      : null;
  // Decyzja przed gałęzią Kampus Tour (hooki). Poprzednia faza zapisana w efekcie: podwójny render StrictMode widzi to samo.
  // `revealing` trzyma pokaz, gdy kolejne wiadomości (np. prośba o rewanż) przyjdą już po zmianie fazy.
  const prevPhase = useRef<RoomView["phase"] | null>(null);
  // Kampus Tour pokazuje miejsca od razu w podsumowaniu (bez odsłony), więc wibracja wygranej nie czeka na jej koniec.
  // Tajniacy mają własną odsłonę w `TajniacySummary`; do jej końca reszta wyniku czeka tak samo.
  const revealStarts = teamResult ? prevPhase.current === "playing" && view.phase === "over" && !reducedMotion : def.id !== "kampus-tour" && shouldReveal(prevPhase.current, view.phase, hero?.rows.length ?? 0) && !reducedMotion;
  const [revealing, setRevealing] = useState(false);
  // Wygrana gry głównej albo całej serii na moich oczach: wibracja nagrody raz, po odsłonie (22-04). Odświeżenie w `over` jej nie powtarza.
  const winPop = final ? champion === me : def.minPlayers > 1 && seated && game.result?.winner === me;
  const teamWin = teamResult && seated && resultWinners(game.result).includes(me);
  const [wonHere, setWonHere] = useState(false);
  // Koniec serii na moich oczach: konfetti widzą wszyscy, także pokonani. Odświeżenie go nie powtarza.
  const [finale, setFinale] = useState(false);
  useEffect(() => {
    setWonHere(prevPhase.current === "playing" && view.phase === "over" && (winPop || teamWin));
    setFinale(prevPhase.current === "playing" && final);
    prevPhase.current = view.phase;
    setRevealing(revealStarts);
  }, [view.phase]);
  const reveal = revealStarts || revealing;
  useEffect(() => {
    if (!wonHere || reveal) return;
    navigator.vibrate?.(VIBRATE.record);
    setWonHere(false);
  }, [wonHere, reveal]);
  // Rekord też czeka na koniec odsłony. Mistrz serii ma już swoją nagrodę, więc druga wibracja by ją zagłuszyła.
  const celebrate = !!model?.celebrate && !reveal;
  const recordBuzz = celebrate && !(final && winPop);
  useEffect(() => {
    if (recordBuzz) navigator.vibrate?.(VIBRATE.record);
  }, [recordBuzz]);
  // Miejsce na linię najlepszej rundy: stoi w bohaterze, a pisze do niego tabela rund spod „Szczegółów”.
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  // Głosowanie rozstrzygnięte: zwycięska karta przechodzi nad ekran nowej gry, która już biegnie.
  const voting = !!view.vote;
  const voted = useRef(false);
  useLayoutEffect(() => {
    const won = voted.current && !voting && view.phase === "playing";
    voted.current = voting;
    if (won) return showWinner(def.id);
  }, [voting]);

  // Gra solo ma własne „Wyjdź” nad nagłówkiem.
  // Demo z botami: jeden gracz, ale kilka miejsc przy stole. Wyjście to ikona jak w pokoju, bez pytania, bo nikt nie zostaje sam.
  const withBots = view.solo && view.seats.length > 1;
  const canExit = view.phase === "playing" && (!view.solo || withBots);
  const exit = (landscape = false) =>
    withBots ? (
      <button type="button" className="btn-icon" aria-label="Wyjdź z dema" onClick={onLeave}>
        <SignOut size={24} aria-hidden />
      </button>
    ) : (
      <ExitButton view={view} me={me} send={send} onLeave={onLeave} landscape={landscape} />
    );
  const exitButton = canExit && exit();

  if (voting && def.id !== "kampus-tour") {
    return (
      <Screen name="game" dropped={dropped}>
        <ReactionLayer store={reactionStore} nick={nick} color={colorOf} />
        <VoteStage view={view} me={me} send={send} reactions={reactable && <div className="flex py-3"><ReactionToggle onReact={react} quick={quickStore} /></div>} />
      </Screen>
    );
  }

  // Kampus Tour ma własny, poziomy układ na cały ekran: gracze w rogach, licznik i rewanż w środku planszy.
  if (def.id === "kampus-tour") {
    return (
      <>
      <Glow color={turnColor} frame={myFrame} />
      <ReactionLayer store={reactionStore} nick={nick} color={colorOf} landscape />
      <div className="landscape pointer-events-none z-50"><Moment store={momentStore} color={colorOf} /></div>
      {canExit && (
        <div className="landscape pointer-events-none z-50">
          <div className="pointer-events-auto absolute top-1 left-1/2 -translate-x-1/2">
            <div className="flex items-center">
              {/* Karta „Jak grać” jak w innych grach (W11), obrócona razem z planszą. */}
              <RulesButton gameId={def.id} landscape onOpen={() => send("howTo", { gameId: def.id })} />
              {exit(true)}
              {reactable && (
                <div className="flex py-3">
                  <ReactionToggle onReact={react} quick={quickStore} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {/* Po partii reakcje zwinięte jak w innych grach (T03): wynik pierwszy. Prawa krawędź między kaflami graczy, bo górę zajmuje tytuł podsumowania. */}
      {reactable && view.phase === "over" && (
        <div className="landscape pointer-events-none z-50">
          <div className="pointer-events-auto absolute top-1/2 right-1 flex -translate-y-1/2 rounded-full border border-line bg-surface px-1 py-4">
            <ReactionToggle onReact={react} quick={quickStore} />
          </div>
        </div>
      )}
      <KampusTour
        view={game.view as KampusTourView}
        me={me}
        players={people}
        dropped={dropped}
        seated={seated}
        canMove={myTurn}
        result={game.result}
        onMove={(move) => send("move", move)}
        onMoment={suggest}
        timer={view.phase === "playing" && <Countdown game={game} total={def.turnSeconds} color={turnColor} />}
        actions={view.phase === "over" && <div className="flex w-full flex-wrap gap-2"><OverActions view={view} me={me} send={send} onLeave={onLeave} leaveLabel={leaveLabel} stacked /></div>}
        voting={voting}
        reason={kampusReason(game.view as KampusTourView, !game.result?.winner)}
        hero={hero && <ResultHero hero={hero} me={me} nick={nick} color={colorOf} rowsOnly pop={winPop} />}
        evening={seated ? eveningLine(view.evening, nickKey(nick(me))) : null}
        pop={winPop}
      />
      </>
    );
  }

  // Labirynt: przy wygranych liczba ścian, które graczowi zostały.
  const maze = def.id === "labirynt" ? (game.view as LabiryntView) : null;
  // Wspólny nagłówek: wyraźne „Twój ruch” w kolorze gracza i pasek czasu. Chińczyk zamiast punktów pokazuje pionki w domu.
  const ludo = def.id === "chinczyk" ? (game.view as ChinczykView) : null;
  // Memory zamiast punktów pokazuje zebrane pary.
  const memory = def.id === "memory" ? (game.view as MemoryView) : null;
  // Statki w trakcie partii zamiast punktów pokazują flotę (w bitwie: pozostałą).
  const fleet = def.id === "statki" && view.phase === "playing" ? (game.view as StatkiView) : null;
  // Tabela Schultego w trakcie partii zamiast punktów pokazuje postęp każdego gracza.
  const schulte = def.id === "schulte" && view.phase === "playing" ? (game.view as SchulteView) : null;
  // Policz kropki i Kąt tak samo: numer rundy każdego gracza.
  const kropki = (def.id === "kropki" || def.id === "kat") && view.phase === "playing" ? (game.view as KropkiView | KatView) : null;
  // Wieża: wysokość wieży każdego gracza (po oddaniu wyniku ta z wyniku).
  const wieza = def.id === "wieza" && view.phase === "playing" ? (game.view as WiezaView) : null;
  // Balon: numer balonu każdego gracza (bez punktów, zdradzałyby wytrzymałość).
  const balon = def.id === "balon" && view.phase === "playing" ? (game.view as BalonView) : null;
  // Który rok? też.
  // Sudoku: ile pól gracz już wypełnił.
  const sudoku = def.id === "sudoku" && view.phase === "playing" ? (game.view as SudokuView) : null;
  const rok = def.id === "rok" && view.phase === "playing" ? (game.view as RokView) : null;
  const simon = def.id === "simon" && view.phase === "playing" ? (game.view as SimonView) : null;
  /** Postęp gracza w mini-grze z ruchem `progress`; po oddaniu wyniku komplet (w Wieży wysokość z wyniku). */
  const progressOf = (id: string): { done: number; total: number } | null =>
    simon
      ? { done: id in simon.results ? simon.sequence.length : (simon.progress?.[id] ?? 0), total: simon.sequence.length }
      : schulte
      ? { done: id in schulte.results ? SCHULTE_LAST : (schulte.progress[id] ?? 0), total: SCHULTE_LAST }
      : kropki
        ? { done: id in kropki.results ? kropki.rounds.length : (kropki.progress[id] ?? 0), total: kropki.rounds.length }
        : wieza
          ? { done: wieza.results[id]?.height ?? wieza.progress[id] ?? 0, total: WIEZA_LEVELS }
          : balon
            ? { done: id in balon.results ? BALON_BALLOONS : (balon.progress[id] ?? 0), total: BALON_BALLOONS }
            : rok
              ? { done: id in rok.results ? ROK_ROUNDS : (rok.progress[id] ?? 0), total: ROK_ROUNDS }
              : sudoku
                ? { done: id in sudoku.results ? SUDOKU_BLANKS : (sudoku.progress[id] ?? 0), total: SUDOKU_BLANKS }
                : null;
  const myColor = person(me)?.color;
  // W trakcie odsłony nagłówek nie zdradza zwycięzcy.
  const winner = view.phase === "over" && !reveal ? game.result?.winner : undefined;
  const table = t ? standings(t, view.seats) : null;
  const headline = tournamentOver ? champion : winner;
  const winnerColor = person(headline)?.color;
  // W trakcie gry `index` to gry już rozegrane, po grze obejmuje też tę na ekranie.
  const gameNo = t ? t.index + (view.phase === "playing" ? 1 : 0) : 0;

  // W aktywnej partii kropki zamiast pigułek; ja pierwszy, pozostali w kolejności miejsc.
  // Gra solo nie ma kogo pokazywać, a po partii wyniki, wieczór i turniej mówią to samo wierszami.
  const eveningPoints = new Map(view.evening.table.map((r) => [r.key, r.points]));
  // Kto wyszedł, stoi na końcu, przygaszony; po powrocie wraca na swoje miejsce.
  const gone = people.filter((p) => p.left).map((p) => p.id);
  const onDots = [...view.seats, ...gone];
  const labels = initials(onDots.map(nick));
  const dots: GameDot[] | null =
    // Piętnaście kropek nie zmieściłoby się obok czasu.
    view.phase === "playing" && view.seats.length > 1 && !crowd && !longList
      ? onDots
          .map((id, i) => {
            const p = person(id);
            const playing = view.phase === "playing";
            const reading = playing && game.intro && !game.began.includes(id);
            const done = !playing || !game.waitingFor.includes(id);
            if (p?.left) return { id, label: labels[i], nick: p.nick, color: p.color, me: false, badge: 0, plus: false, fraction: 0, reading: false, connected: false, left: true, status: "poza grą" };
            const progress = progressOf(id);
            const anonymous = bezFiltra?.phase === "submit" && id !== me;
            return {
              id,
              label: labels[i],
              nick: nick(id),
              color: p?.color,
              me: id === me,
              badge: table ? (table.find((r) => r.id === id)?.total ?? 0) : view.party ? 0 : (eveningPoints.get(nickKey(nick(id))) ?? 0),
              plus: !table && id === winner,
              fraction: def.minPlayers > 1 ? (game.waitingFor.includes(id) ? 1 : 0) : done ? 1 : progress ? progress.done / progress.total : 0,
              reading,
              connected: p?.connected ?? false,
              score: view.phase === "playing" && SCORE_ON_DOTS.has(def.id) ? MAIN_SCORE[def.id](dotView, id) : undefined,
              status: !p?.connected ? "rozłączony" : reading ? "czyta zasady" : playing && !anonymous ? (def.minPlayers > 1 ? (game.waitingFor.includes(id) ? "ma ruch" : "czeka") : done ? "wynik oddany" : "gra") : undefined,
            };
          })
          .sort((a, b) => Number(b.me) - Number(a.me))
      : null;

  // Punkty i miejsca przy kropkach tylko w trakcie pomiaru; po końcu mówi bohater.
  const liveNow = view.phase === "playing" && !game.intro && !!def.live && view.seats.length > 1;
  const liveProps = { store: liveStore, def, room: liveNow ? { seats: view.seats, game } : null, progressOf };

  // Gra po kolei: jedna osoba ma ruch. Jej kolor (`turnColor`, jak poświata) dostaje tytuł i pasek limitu, też u czekających.
  const turnOf = view.phase === "playing" && game.waitingFor.length === 1 ? game.waitingFor[0] : undefined;

  // Państwa-miasta i Kalambury w trakcie partii mają własny nagłówek: runda, pasek czasu fazy, litera albo hasło.
  const ownHeader = (def.id === "panstwa-miasta" || def.id === "kalambury") && view.phase === "playing";

  const status =
    tournamentOver
      ? seriesTitle(t, view.seats, me, nick)
      : view.phase === "over"
        ? game.result?.winner
          ? game.result.winner === me
            ? "Wygrywasz!"
            : `Wygrywa ${nick(game.result.winner)}`
          : game.result?.ranking?.length === 1
            ? def.name // jeden grający: kafel gry mówi, co mierzy („Odchyłka”), nagłówek mówi, w co grał
            : "Remis"
      : bezFiltra
        ? bezFiltra.phase === "submit"
          ? myTurn ? "Twoja odpowiedź" : "Składanie kart"
          : bezFiltra.phase === "read"
            ? myTurn ? "Czytaj na głos" : "Słuchaj"
            : bezFiltra.phase === "pick"
              ? myTurn ? "Twój werdykt" : "Wybór sędziego"
              : "Werdykt"
      : myTurn
        ? simultaneous
          ? myPhaseTitle(def.id, game.view, def.name, def.minPlayers === 1) // wszyscy działają naraz, więc to nie jest niczyj „ruch”
          : turnWords(def.id, game.view).mine
        : turnOf && !simultaneous
          ? <>{turnWords(def.id, game.view).other}: <span style={{ color: turnColor }}>{nick(turnOf)}</span></>
          : `Czekamy na: ${waitingNicks}`;

  // Na ekranie instrukcji limit jeszcze nie ruszył. Stoper, Rytm, Przytrzymaj i Za zasłoną: tykający limit zdradzałby upływ sekund, więc grający go nie widzi.
  const timer =
    view.phase === "playing" && !game.intro && !((def.id === "stoper" || def.id === "rytm" || def.id === "przytrzymaj" || def.id === "zaslona") && myTurn);
  // Sam w partii: pigułka z własnym nickiem i postępem nic nie mówi, zostaje tytuł i czas.
  // Po partii z bohaterem pigułki tylko powtarzałyby jego wiersze, a przy 6 osobach spychały go pod tacę (W01).
  const pillsHidden = crowd || longList || (dots && !open) || (seated && view.seats.length === 1) || !!hero;

  const compact = view.phase === "playing" && (!!dots || crowd || longList);

  const intro = {
    game,
    seated,
    me,
    myNick: nick(me),
    myColor: myColor ?? "",
    others: view.seats.filter((id) => id !== me).map((id) => ({ id, nick: nick(id), color: person(id)?.color ?? "", began: game.began.includes(id) })),
    begin: () => send("begin"),
    record: recordHint(def.id, records.before, nick(me), view.seats.map(nick)),
  };

  const eveningText = eveningLine(view.evening, nickKey(nick(me)));
  // Na imprezie liczy się wspólna tabela, więc wieczór jednego stołu znika.
  const eveningTable = !view.party && <EveningTable evening={view.evening} present={view.players.map((p) => nickKey(p.nick))} meKey={nickKey(nick(me))} line={view.phase === "over" && seated ? eveningText : null} />;

  const recordPanel = view.phase === "over" && def.record && game.result?.ranking && records.after && (!ranked || Number.isFinite(def.record.score(game.view, me))) && (
    <RecordPanel gameId={def.id} before={records.before} after={records.after} nick={nick(me)} color={myColor} score={myRecord} badged={!!hero && !final} hidden={reveal} />
  );
  // Rekordy i tabela turnieju: z bohaterem nad szczegółami, a w trakcie odsłony bez zdradzania wyniku.
  const panels = (
    <div className={reveal ? "invisible contents" : "contents"}>
              {view.party?.mine && view.phase === "over" && (!t || tournamentOver) && <PartyLine key={String(reveal)} mine={view.party.mine} won={final ? champion === me : game.places?.[me] === 1 && view.seats.some((id) => game.places![id] > 1)} />}
              {(!final || celebrate) && recordPanel}
              {/* Rekord stołu i przy dwóch osobach bilans w tej grze; przy większej liczbie bilans stoi w szczegółach (L-46). */}
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 empty:hidden">
                {view.phase === "over" && def.record && game.result?.ranking && records.after && !final && (
                  <TableRecord gameId={def.id} rows={records.after} present={view.players.map((p) => p.nick)} />
                )}
                {view.phase === "over" && seated && view.seats.length === 2 && !final && <Duels view={view} me={me} gameId={view.gameId} caption />}
              </div>

              {/* Poza turniejem (tam jest jego tabela): punkty wieczoru z wszystkich partii w pokoju. Na końcu, bo jako jedyna bywa długa. */}
              {view.phase === "over" && !t && eveningTable}

              {/* Solo nie ma rywali, więc i punktów: zamiast tabeli zera jedno zdanie o postępie. */}
              {view.phase === "over" && t && view.seats.length === 1 && (
                <p className="px-1 text-sm text-fg-muted">
                  Rozegrane gry: {gameNo}/{t.games.length}. Grasz sam, więc liczą się rekordy.
                </p>
              )}

              {view.phase === "over" && t && !final && view.seats.length > 1 && table && (
                <section className="tile p-4">
                  <h2 className="label mb-2 flex justify-between">
                    {t.cup ? "Tabela Igrzysk" : "Tabela turnieju"}
                    <span className="w-14 text-right">pkt</span>
                  </h2>
                  <ol className="flex flex-col gap-1">
                    {table.map((r, i) => (
                      <li key={r.id} className="flex items-center gap-3">
                        <span className="w-5 font-mono text-fg-muted tabular-nums">{tablePlaces(table)[i]}.</span>
                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: person(r.id)?.color }} aria-hidden />
                        <span className="min-w-0 flex-1 truncate">
                          {nick(r.id)}
                          {r.id === me && <span className="text-fg-muted"> (ty)</span>}
                        </span>
                        <span role="img" className="font-mono text-sm text-fg-muted tabular-nums" aria-label={`Za tę grę: ${r.last}`}>
                          +{r.last}
                        </span>
                        <span className="w-14 text-right font-mono font-semibold tabular-nums">{r.total}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
    </div>
  );

  // Z bohaterem stoi w jednej linii z reakcjami, w partii nad tytułem.
  const seriesLabel = t && (
    <p className="label">
      {t.cup ? "Igrzyska" : "Turniej"} · {final ? `koniec po ${t.games.length} grach` : t.extra && gameNo === t.games.length ? "dogrywka" : `gra ${gameNo}/${t.games.length}`}
      {view.phase === "over" && !tournamentOver && ` · ${def.name}`}
    </p>
  );

  return (
    <IntroContext.Provider value={intro}>
    <LiveContext.Provider value={liveChannel}>
      <Screen name="game" dropped={dropped} glow={turnColor} myTurn={myFrame}>
        {mafiaShow && <MafiaShow key={mafiaShow.key} show={mafiaShow} me={me} players={people} />}
        <Moment store={momentStore} color={colorOf} />
        <ReactionLayer store={reactionStore} nick={nick} color={colorOf} />
        {/* Gra solo nie ma lobby, więc z trwającej partii wychodzi się prosto na ekran główny. */}
        {view.solo && !withBots && view.phase === "playing" && (
          <button type="button" className="tap -my-2 -ml-2 flex min-h-12 items-center gap-1.5 self-start px-2 text-sm text-fg-muted" onClick={onLeave}>
            <ArrowLeft size={16} weight="bold" aria-hidden />
            Wyjdź
          </button>
        )}
        {/* Sam tytuł (gra solo bez widocznego limitu) nie potrzebuje kafla. */}
        {!ownHeader && (
          <header className={`flex flex-col ${compact ? "tile -mt-2 gap-3 p-3 pb-2" : `gap-3 ${!t && !timer && pillsHidden && !dots && seated ? "" : "tile px-4 py-3"}`}`}>
            {t && !hero && !(t.cup && compact) && seriesLabel}
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3">
              {/* Koniec partii: tytuł w kolorze zwycięzcy; podbicie tylko u niego, przegrany dostaje spokojną wersję. Z bohaterem tytuł jest w nim. */}
              {hero ? (
                t ? seriesLabel : <p className="label">{def.name}</p>
              ) : (
                // W zwiniętym nagłówku tytuł ma zerową podstawę: długi status zawija się obok ikon, zamiast spychać je do drugiej linii (W04).
                <h1
                  className={`min-w-0 origin-left break-words ${compact ? `flex-1 basis-0 text-base ${t?.cup ? "leading-tight" : ""}` : "text-xl"} font-bold ${headline === me ? "animate-[title-pop_0.5s_cubic-bezier(0.2,0.8,0.4,1)]" : ""}`}
                  style={{ color: headline ? winnerColor : myTurn ? myColor : undefined }}
                >
                  {/* Zawody mieszczą się na 360×640 co do piksela, więc w Igrzyskach numer gry stoi nad tytułem w tym samym wierszu, co ikony. */}
                  {t?.cup && compact && <span className="label block text-xs leading-none">Igrzyska · {t.extra && gameNo === t.games.length ? "dogrywka" : `gra ${gameNo}/${t.games.length}`}</span>}
                  {!bezFiltra && compact && !open && !myTurn && (simultaneous || !turnOf) && game.waitingFor.length > 0
                    ? ((def.id === "tajniacy" && teamWaitingTitle((game.view as TajniacyView).phase)) || waitingTitle(game.waitingFor.length))
                    : status}
                </h1>
              )}
              {(reactable || view.phase === "playing") && (
                <div className="-my-3 ml-auto flex shrink-0 items-center">
                  {view.phase === "playing" && <RulesButton gameId={def.id} onOpen={() => send("howTo", { gameId: def.id })} />}
                  {exitButton}
                  {/* Po partii też przycisk, nie pasek nad tacą: wynik w pokoju mieści się bez przewijania. */}
                  {reactable && <ReactionToggle onReact={react} quick={quickStore} />}
                </div>
              )}
            </div>
            <div className={compact && !talk ? "flex min-h-12 flex-wrap items-center gap-x-2" : "contents"}>
              {compact && dots && <LiveGameDots compact {...liveProps} reactions={reactionStore} dots={dots} square={!!table} open={open} onToggle={() => setOpen(!open)} />}
              {/* W rozmowie Mafii i Pod przykrywką czas stoi wielki na środku ekranu. */}
              {timer && !talk && (
                // Przy 5-6 kropkach na 360 px pasek nie mieści się obok nich: z min. szerokością przechodzi do własnego wiersza zamiast kurczyć się do kropki.
                // Pasek nie jest do dotykania, więc może leżeć na dolnym zapasie pola kropek.
                <div className={compact ? "pointer-events-none min-w-32 flex-1" : "min-w-0 flex-1"}>
                  <Countdown
                    key={ZAWODY_IDS.includes(def.id) || def.id === "poprawka" || def.id === "czolko" || def.id === "tajniacy" || crowd || bezFiltra || ["anonimowe-wyznania", "ranking-znajomych", "piec-sekund"].includes(def.id) ? def.turn?.(game.view).key : undefined}
                    game={round ?? game}
                    calm={(crowd && (game.view as { phase?: string }).phase === "verdict") || (bezFiltra && (bezFiltra.phase === "reveal" || !myTurn)) || (ZAWODY_IDS.includes(def.id) && (game.view as { phase?: string }).phase === "reveal")}
                    total={round ? (def.id === "wyscig-kurczakow" ? WYSCIG_RUN_TICKS / WYSCIG_TICKS_PER_SECOND : QUIZ_DURATION_MS / 1000) : (def.turn?.(game.view).seconds ?? def.turnSeconds)}
                    color={myTurn ? myColor : simultaneous ? undefined : turnColor}
                    label={compact ? undefined : round ? "Czas" : simultaneous ? "Limit" : undefined}
                  />
                </div>
              )}
            </div>
            {dots && open && view.phase !== "over" && !t && eveningTable}
            <ul aria-label="Szczegóły graczy" className={`flex flex-wrap gap-2 ${pillsHidden ? "hidden" : ""} ${reveal ? "invisible" : ""}`}>
              {view.seats.map((id) => {
                const p = person(id);
                const active = id === winner || (view.phase === "playing" && game.waitingFor.includes(id));
                const progress = progressOf(id);
                return (
                  <li
                    key={id}
                    // Chip gracza (DESIGN §3.4): ton `raised` w kaflu nagłówka, aktywny z obrysem w swoim kolorze 45%; rozłączony z przerywanym obrysem.
                    className={`flex min-h-9 max-w-full flex-wrap items-center gap-2 rounded-chip border-2 bg-raised px-3 text-sm transition-colors duration-180 ${fleet ? "w-full" : ""} ${
                      active ? "" : "border-transparent text-fg-muted"
                    } ${p?.connected ? "" : "border-dashed !border-fg-subtle"}`}
                    style={active ? { borderColor: `color-mix(in srgb, ${p?.color} 45%, transparent)`, backgroundColor: `color-mix(in srgb, ${p?.color} 14%, var(--color-raised))` } : undefined}
                  >
                    <span className={`size-2.5 rounded-full ${p?.connected ? "" : "opacity-40"}`} style={{ backgroundColor: p?.color }} aria-hidden />
                    <span className="min-w-0 break-words">{nick(id)}{id === me && " (ty)"}</span>
                    {p && !p.connected && <span className="text-xs text-fg-muted">rozłączony</span>}
                    {fleet?.phase === "placing" && fleet.boards[id].ready && <Check size={14} weight="bold" aria-label="gotowy" />}
                    {ludo ? (
                      <span role="img" className="flex gap-1" aria-label={`W domu: ${ludo.pawns[id].filter((p) => p >= CHINCZYK_TRACK).length} z 4`}>
                        {[...ludo.pawns[id]].sort((a, b) => b - a).map((pos, i) => (
                          <span
                            key={i}
                            className="size-2.5 rounded-full border"
                            style={{ borderColor: p?.color, backgroundColor: pos >= CHINCZYK_TRACK ? p?.color : undefined }}
                            aria-hidden
                          />
                        ))}
                      </span>
                    ) : memory ? (
                      <span role="img" className="font-mono text-base font-semibold text-fg tabular-nums" aria-label={`Pary: ${memory.owner.filter((o) => o === id).length / 2}`}>
                        {memory.owner.filter((o) => o === id).length / 2}
                      </span>
                    ) : fleet ? (
                      <FleetLeft board={fleet.boards[id]} lengths={fleet.lengths} color={p?.color ?? "var(--color-fg-muted)"} />
                    ) : progress ? (
                      <Progress {...progress} color={p?.color} />
                    ) : table ? (
                      <span role="img" className="font-mono text-sm font-semibold text-fg tabular-nums" aria-label={`Punkty w turnieju: ${table.find((r) => r.id === id)?.total ?? 0}`}>
                        {table.find((r) => r.id === id)?.total ?? 0} pkt
                      </span>
                    ) : (
                      // Puchar odróżnia wygrane partie w pokoju od wyniku bieżącej partii.
                      <span role="img" className="relative flex items-center gap-1 font-mono text-base font-semibold text-fg tabular-nums" aria-label={`Wygrane partie: ${view.scores[id] ?? 0}`}>
                        <Trophy size={14} weight="fill" className="text-fg-muted" aria-hidden />
                        <span className="font-sans text-xs font-normal text-fg-muted" aria-hidden>
                          wygrane
                        </span>
                        {/* Klucz z wyniku: po wygranej liczba montuje się od nowa i wskakuje. */}
                        <span key={view.scores[id] ?? 0} className={id === winner ? "animate-[stone-pop_0.35s_ease-out]" : ""}>
                          {view.scores[id] ?? 0}
                        </span>
                        {id === winner && (
                          <span
                            className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 animate-[float-up_1.6s_ease-out_forwards] font-mono tabular-nums text-sm"
                            style={{ color: p?.color }}
                            aria-hidden
                          >
                            +1
                          </span>
                        )}
                      </span>
                    )}
                    {compact && (ludo || memory || fleet || progress) && (
                      <span role="img" className="flex items-center gap-1 font-mono text-sm text-fg tabular-nums" aria-label={table ? `Punkty w turnieju: ${table.find((r) => r.id === id)?.total ?? 0}` : `Wygrane partie: ${view.scores[id] ?? 0}`}>
                        <span className="font-sans text-xs text-fg-muted">{table ? "punkty" : "wygrane"}</span>
                        {table ? (table.find((r) => r.id === id)?.total ?? 0) : (view.scores[id] ?? 0)}
                      </span>
                    )}
                    {maze && (
                      <span role="img" className="flex items-center gap-1 font-mono text-base font-semibold text-fg tabular-nums" aria-label={`Ściany: ${maze.wallsLeft[maze.players.indexOf(id)]}`}>
                        <span className="font-sans text-xs font-normal text-fg-muted" aria-hidden>
                          ściany
                        </span>
                        {maze.wallsLeft[maze.players.indexOf(id)]}
                      </span>
                    )}
                  </li>
                );
              })}
              {gone.map((id) => (
                <li key={id} className="flex min-h-9 max-w-full flex-wrap items-center gap-2 rounded-chip border-2 border-dashed border-fg-subtle bg-raised px-3 text-sm text-fg-muted">
                  <span className="size-2.5 rounded-full opacity-40" style={{ backgroundColor: colorOf(id) }} aria-hidden />
                  <span className="min-w-0 break-words">{nick(id)}</span>
                  <span className="text-xs">poza grą</span>
                </li>
              ))}
            </ul>
            {!seated && (
              <p className="flex items-center gap-2 text-sm text-fg-muted">
                <UsersThree size={16} aria-hidden />
                {!t || !view.returning?.includes(me) ? "Oglądasz" : gameNo < t.games.length ? "Oglądasz. Grasz od następnej gry" : "Oglądasz. Twoje punkty liczą się w tabeli"}
              </p>
            )}
          </header>
        )}

        {/* Kto skończył i obserwator oglądają pozostałych na żywo. */}
        {liveNow && def.live?.kind === "score" && (!seated || !game.waitingFor.includes(me)) && (
          <LiveBoard {...liveProps} nick={nick} color={colorOf} me={me} />
        )}

        {teamResult && mafia && !mafiaShow && <MafiaSummary view={game.view as MafiaView} me={me} nick={nick} color={colorOf} live={reveal || (reducedMotion && prevPhase.current === "playing")} onDone={() => setRevealing(false)} />}
        {teamResult && undercover && <PodPrzykrywkaSummary view={undercover} me={me} nick={nick} color={colorOf} look={looksOf(people)} live={prevPhase.current === "playing"} onDone={() => setRevealing(false)} />}
        {teamResult && def.id === "tajniacy" && <TajniacySummary view={game.view as TajniacyView} me={me} nick={nick} color={colorOf} live={prevPhase.current === "playing"} onDone={() => setRevealing(false)} />}
        {hero && !teamResult && <ResultHero hero={hero} winner={final ? champion : game.result?.winner} me={me} nick={nick} color={colorOf} reveal={reveal} onDone={() => setRevealing(false)} slot={final ? undefined : setSlot} pop={winPop || (celebrate && !final)} badge={final ? null : model?.badge} burst={finale} />}
        {/* Między grami serii: co ta gra zmieniła w tabeli (L-37). Wieczór ma swoją linię w swojej karcie. */}
        {hero && t && !final && seriesLine(t, view.seats, me) && <p className={`px-1 text-sm font-semibold ${reveal ? "invisible" : ""}`}>{seriesLine(t, view.seats, me)}</p>}
        {hero && panels}

        <HeroSlot.Provider value={final ? null : slot}>
          <ResultDetails collapsible={!!hero} label={final ? `Ostatnia gra: ${def.name}` : bezFiltra ? "Ostatnia runda" : undefined} pop={celebrate && !hero} glow={myColor}>
          {final && gameHero && (
            <div className="tile px-4 py-3">
              <ResultHero hero={gameHero} me={me} nick={nick} color={colorOf} rowsOnly />
            </div>
          )}
          {final && !celebrate && recordPanel}
          {hero && !final && seated && view.seats.length > 2 && <Duels view={view} me={me} gameId={view.gameId} caption />}
          {def.id === "piec-w-rzedzie" && (
            <PiecWRzedzie
              view={game.view as PiecWRzedzieView}
              players={people}
              canMove={myTurn}
              onMove={(move) => send("move", move)}
            />
          )}

          {def.id === "kropki-i-kreski" && (
            <KropkiIKreski
              key={(game.view as KropkiIKreskiView).nonce}
              view={game.view as KropkiIKreskiView}
              players={people}
              canMove={myTurn}
              onMove={(move) => send("move", move)}
            />
          )}

          {def.id === "labirynt" && <Labirynt view={game.view as LabiryntView} me={me} players={people} canMove={myTurn} onMove={(move) => send("move", move)} />}

          {def.id === "statki" && (
            <Statki
              view={game.view as StatkiView}
              me={me}
              players={people}
              canMove={myTurn}
              onMove={(move) => send("move", move)}
            />
          )}

          {def.id === "chinczyk" && (
            <Chinczyk
              view={game.view as ChinczykView}
              me={me}
              players={people}
              canMove={myTurn}
              onMove={(move) => send("move", move)}
            />
          )}

          {def.id === "memory" && <Memory view={game.view as MemoryView} players={people} canMove={myTurn} onMove={(move) => send("move", move)} />}

          <MiniGame id={def.id} view={game.view} me={me} players={people} ranking={game.result?.ranking} winner={winner} onMove={(move) => send("move", move)} onRound={onRound} />

          {def.id === "panstwa-miasta" && (
            <PanstwaMiasta
              key={(game.view as PanstwaMiastaView).nonce}
              view={game.view as PanstwaMiastaView}
              me={me}
              players={people}
              waitingFor={game.waitingFor}
              ranking={game.result?.ranking}
              timer={ownHeader && <Countdown game={game} total={def.turn?.(game.view).seconds} color={turnColor} tense />}
              help={ownHeader && <><RulesButton gameId={def.id} onOpen={() => send("howTo", { gameId: def.id })} />{exitButton}</>}
              onMove={(move) => send("move", move)}
            />
          )}

          {def.id === "kalambury" && (
            <Kalambury
              key={(game.view as KalamburyView).nonce}
              view={game.view as KalamburyView}
              me={me}
              players={people}
              ranking={game.result?.ranking}
              timer={ownHeader && <Countdown game={drawTime ?? game} total={drawTime?.total ?? def.turn?.(game.view).seconds} color={turnColor} tense calm={(game.view as KalamburyView).phase === "reveal"} />}
              help={ownHeader && <><RulesButton gameId={def.id} onOpen={() => send("howTo", { gameId: def.id })} />{exitButton}</>}
              onMove={(move) => send("move", move)}
            />
          )}

          {def.id === "tajniacy" && (
            <Tajniacy key={(game.view as TajniacyView).nonce} view={game.view as TajniacyView} players={people}
              me={me} canMove={myTurn} onMove={move => send("move", move)} />
          )}
          {mafia && (
            <Mafia key={(game.view as MafiaView).nonce} view={game.view as MafiaView} players={people} me={me} canMove={myTurn} hush={hush} clock={game} onMove={(move) => send("move", move)} />
          )}
          {undercover && <PodPrzykrywka key={undercover.nonce} view={undercover} players={people} me={me} canMove={myTurn} clock={game} onMove={(move) => send("move", move)} />}
          {def.id === "czolko" && (game.view as CzolkoView).kim && (
            <CzolkoKim key={(game.view as CzolkoView).nonce} view={game.view as Parameters<typeof CzolkoKim>[0]["view"]} me={me} players={people} onMove={(move) => send("move", move)} />
          )}
          {def.id === "czolko" && !(game.view as CzolkoView).kim && (
            <Czolko
              key={(game.view as CzolkoView).nonce}
              view={game.view as CzolkoView}
              me={me}
              players={people}
              turn={game}
              onMove={(move) => send("move", move)}
            />
          )}

          {def.id === "podrobka" && (
            <Podrobka
              key={(game.view as PodrobkaView).nonce}
              view={game.view as PodrobkaView}
              me={me}
              players={people}
              waitingFor={game.waitingFor}
              places={game.places}
              turn={game}
              onMove={(move) => send("move", move)}
            />
          )}

          {def.id === "kapsle" && (view.phase === "playing" || (game.view as KapsleView).phase === "over") && (
            <Kapsle
              key={(game.view as KapsleView).nonce}
              onReplay={setKapsleReplay}
              onKnockout={suggest}
              view={game.view as KapsleView}
              me={me}
              players={people}
              waitingFor={game.waitingFor}
              dropped={dropped}
              onMove={(move) => send("move", move)}
            />
          )}

          {def.id === "minigolf" && (view.phase === "playing" || (game.view as MinigolfView).phase === "over") && (
            <Minigolf
              key={(game.view as MinigolfView).nonce}
              onRolling={setGolfRolling}
              onHighlight={suggest}
              view={game.view as MinigolfView}
              me={me}
              players={people}
              waitingFor={game.waitingFor}
              dropped={dropped}
              onMove={(move) => send("move", move)}
            />
          )}

          {def.id === "wyscig-kurczakow" && (view.phase === "playing" || (game.view as WyscigView).phase === "over") && (
            <WyscigKurczakow
              key={(game.view as WyscigView).nonce}
              view={game.view as WyscigView}
              me={me}
              players={people}
              waitingFor={game.waitingFor}
              dropped={dropped}
              msLeft={game.msLeft}
              live={liveStore}
              onMove={(move) => send("move", move)}
              onRound={onRound}
              onHighlight={suggest}
            />
          )}

          {def.id === "poprawka" && (
            <Poprawka
              key={(game.view as PoprawkaView).nonce}
              view={game.view as PoprawkaView}
              me={me}
              players={people}
              places={game.places}
              onMove={(move) => send("move", move)}
            />
          )}

          {def.id === "anonimowe-wyznania" && (view.phase === "playing" || (game.view as WyznaniaView).phase === "over") && (
            <Wyznania key={(game.view as WyznaniaView).round} view={game.view as WyznaniaView} waiting={game.waitingFor}
              me={me} nick={nick} color={colorOf} look={looksOf(people)} canMove={myTurn && !dropped} onMove={move => send("move", move)} />
          )}
          {def.id === "ranking-znajomych" && (view.phase === "playing" || (game.view as RankingZnajomychView).phase === "over") && (
            <RankingZnajomych key={(game.view as RankingZnajomychView).round} view={game.view as RankingZnajomychView} waiting={game.waitingFor}
              me={me} nick={nick} color={colorOf} look={looksOf(people)} canMove={myTurn && !dropped} onMove={move => send("move", move)} />
          )}
          {def.id === "piec-sekund" && (view.phase === "playing" || (game.view as PiecSekundView).phase === "over") && (
            <PiecSekund msLeft={game.msLeft} view={game.view as PiecSekundView}
              me={me} nick={nick} color={colorOf} look={looksOf(people)} canMove={myTurn && !dropped} onMove={move => send("move", move)} />
          )}
          {bezFiltra && view.phase === "playing" && (
            <BezFiltra view={bezFiltra} me={me} canMove={myTurn} dropped={dropped} nick={nick} color={colorOf}
              onMove={move => send("move", move)} onSecret={setVerdictSecret} />
          )}
          {bezFiltra?.phase === "over" && <BezFiltraVerdict view={bezFiltra} nick={nick} color={colorOf} />}

          {def.id === "licytacja" && (
            <Licytacja
              key={(game.view as LicytacjaView).nonce}
              view={game.view as LicytacjaView}
              me={me}
              players={people}
              waitingFor={game.waitingFor}
              places={game.places}
              onMove={(move) => send("move", move)}
            />
          )}
          </ResultDetails>
        </HeroSlot.Provider>

        {!hero && panels}

        {view.phase === "over" && (
          <StickyBar className="z-10 mt-auto">
            <div className="flex w-full flex-wrap gap-2">
              {t && !tournamentOver ? <NextActions view={view} me={me} send={send} countdown={<Countdown game={game} />} /> : <OverActions view={view} me={me} send={send} onLeave={onLeave} leaveLabel={leaveLabel} />}
            </div>
          </StickyBar>
        )}
      </Screen>
    </LiveContext.Provider>
    </IntroContext.Provider>
  );
}

/** Drugie kryterium rekordu, jak na serwerze: brak albo wynik nieskończony (średnia z zera trafień) to null. */
const finite = (n: number | undefined) => (n !== undefined && Number.isFinite(n) ? n : null);

/** „Rekord: 215 ms (Ola) · twój: 240 ms”: cel do pobicia na ekranie instrukcji. */
function recordHint(gameId: string, rows: RecordRow[] | null, nick: string, table: string[] = []) {
  if (!rows?.length) return undefined;
  const mine = standing(rows, nick, GAMES[gameId].record!);
  const top = `Rekord: ${formatRecord(gameId, rows[0])}`;
  // Rekord stołu tylko przy innych grających: solo nie ma stołu.
  const best = table.length > 1 ? tableRecord(rows, table, GAMES[gameId].record!) : null;
  // Mój wynik jest też najlepszy przy stole: jedna wzmianka zamiast dwóch tych samych liczb (L-43).
  if (best && mine && nickKey(best.nick) === nickKey(nick)) return `${top} (${rows[0].nick}) · twój i stołu: ${formatRecord(gameId, mine)}`;
  const atTable = best ? ` · stołu: ${formatRecord(gameId, best)} (${best.nick})` : "";
  if (mine?.place === 1) return `${top} (twój)${atTable}`;
  return `${top} (${rows[0].nick})${atTable}${mine ? ` · twój: ${formatRecord(gameId, mine)}` : ""}`;
}

/** Nagroda na imprezie: duże „+4” (premia za wygraną w akcencie), suma i awans. Wskakuje po odsłonie wyniku. */
function PartyLine({ mine, won }: { mine: PartyMine; won: boolean }) {
  const { total, move, climbed, note } = partyLine(mine, won);
  const big = mine.gained !== null && mine.gained > PARTY_PLAY_POINTS;
  return (
    <section className="flex items-center gap-3.5 rounded-tile bg-surface p-3" aria-label="Punkty imprezy">
      {mine.gained !== null && (
        <span
          role="img"
          aria-label={`Za tę partię: ${mine.gained} pkt`}
          className={`grid size-16 shrink-0 animate-[stone-pop_0.35s_ease-out] place-items-center rounded-btn font-mono text-[28px] font-bold tabular-nums ${big ? "bg-accent text-accent-ink" : "bg-raised"}`}
        >
          +{mine.gained}
        </span>
      )}
      <div className="min-w-0 flex-1 leading-tight">
        <p className="text-xl font-extrabold tabular-nums">{total}</p>
        <p className={`flex items-center gap-1 text-sm ${climbed ? "font-bold text-accent" : "text-fg-muted"}`}>
          {climbed && <ArrowUp size={14} weight="bold" className="shrink-0" aria-hidden />}
          {move}
        </p>
        {note && <p className="mt-1 text-xs text-fg-muted">{note}</p>}
      </div>
    </section>
  );
}

/** Rekord stołu po partii: najlepszy wynik wszech czasów wśród obecnych, gdy nie jest rekordem gry. */
function TableRecord({ gameId, rows, present }: { gameId: string; rows: RecordRow[]; present: string[] }) {
  const best = present.length > 1 ? tableRecord(rows, present, GAMES[gameId].record!) : null;
  if (!best) return null;
  return (
    <p className="px-1 text-sm text-fg-muted">
      Rekord stołu: {best.nick} <span className="font-mono text-fg tabular-nums">{formatRecord(gameId, best)}</span>
    </p>
  );
}

/** Wszyscy grają naraz: nie ma niczyjego „ruchu”, a licznik to limit partii. */
const SIMULTANEOUS = new Set([...SOLO_GAME_IDS, "anonimowe-wyznania", "ranking-znajomych", "panstwa-miasta", "podrobka"]);

/**
 * Podróbka: odpowiedzi, głosy i odsłona idą naraz we wszystkich fazach, jak w Państwach-miastach.
 * Licytacja: wybór karty i odsłona idą naraz; w over nikt nie rusza.
 * Statki: obaj rozstawiają flotę naraz, strzelają po kolei.
 */
export const isSimultaneous = (gameId: string, view: unknown) => {
  const { phase } = view as { phase?: string };
  if (gameId === "tajniacy" || gameId === "mafia") return phase !== "over";
  // Pod przykrywką: skojarzenia mówi jedna osoba, a strzela tylko osoba, która odpadła.
  if (gameId === "pod-przykrywka") return phase !== "clues" && phase !== "guess" && phase !== "over";
  if (gameId === "bez-filtra") return phase === "submit";
  if (gameId === "minigolf") return phase === "play" || phase === "reveal";
  if (gameId === "wyscig-kurczakow") return phase === "run" || phase === "reveal";
  if (gameId === "kapsle") return phase === "aim" || phase === "reveal";
  return SIMULTANEOUS.has(gameId) || (gameId === "statki" && phase === "placing") || (gameId === "licytacja" && (phase === "choose" || phase === "reveal"));
};

const SCHULTE_LAST = SCHULTE_SIZE * SCHULTE_SIZE;

/** Cienki pasek i licznik postępu (znalezione liczby, rundy) w pigułce gracza. */
function Progress({ done, total, color }: { done: number; total: number; color?: string }) {
  return (
    <>
      <span className="h-1 w-10 overflow-hidden rounded-full bg-line" aria-hidden>
        <span className="block h-full rounded-full transition-[width] duration-200" style={{ width: `${(done / total) * 100}%`, backgroundColor: color }} />
      </span>
      <span className="font-mono text-xs text-fg tabular-nums">
        {done}/{total}
      </span>
    </>
  );
}

/** Ikona wyjścia w nagłówku partii. Potwierdzenie chroni przed przypadkowym dotknięciem, a czas tury biegnie dalej. */
export function ExitButton({ view, me, send, onLeave, landscape }: { view: RoomView; me: string; send: Send; onLeave: () => void; landscape?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const safe = useRef<HTMLButtonElement>(null);
  const isHost = view.hostId === me;
  const atParty = !!view.party;
  // `showModal` daje fokus pierwszemu przyciskowi, czyli „Przerwij grę”; drugi Enter kończyłby partię wszystkim (L-05).
  const open = () => {
    ref.current?.showModal();
    safe.current?.focus();
  };
  return (
    <>
      <button type="button" className="btn-icon" aria-label="Zakończ grę" onClick={open}>
        <SignOut size={24} aria-hidden />
      </button>
      <Sheet dialogRef={ref} label="Zakończ grę" landscape={landscape}>
        <div className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">{isHost ? "Przerwać grę?" : "Wyjść z gry?"}</h2>
          {isHost && (
            <div className="flex flex-col gap-1">
              <button type="button" className="btn btn-ghost w-full" onClick={() => send("stopGame")}>
                Przerwij grę
              </button>
              <p className="text-center text-sm text-fg-muted">Wszyscy wrócą do lobby, bez wyników.</p>
            </div>
          )}
          <div className="flex flex-col gap-1">
            <button type="button" className="btn btn-ghost w-full" onClick={onLeave}>
              {atParty ? "Wróć na salę" : "Wyjdź z pokoju"}
            </button>
            <p className="text-center text-sm text-fg-muted">{leaveEffect(view, me)}</p>
          </div>
          {/* Bezpieczna akcja jest wypełniona. */}
          <button ref={safe} type="button" className="btn btn-primary w-full" onClick={() => ref.current?.close()}>
            Graj dalej
          </button>
        </div>
      </Sheet>
    </>
  );
}

/** Małe działanie pod głównymi w tacy: tekst z ikoną, pole 48 px. */
const SMALL_ACTION = "tap flex min-w-0 flex-1 items-center justify-center gap-1.5 text-sm font-semibold text-fg-muted";

/**
 * Po partii: „Inna gra” i wypełniony „Rewanż” obok siebie, pod nimi małe „Do lobby” tylko u gospodarza (zabiera wszystkich).
 * „Inna gra” otwiera głosowanie na 3 gry; w jego trakcie rewanż znika, a karty zajmują jego miejsce.
 * `stacked`: wąska kolumna z boku poziomego okna Kampus Tour, akcje jedna pod drugą.
 */
export function OverActions({ view, me, send, onLeave, leaveLabel, stacked = false }: { view: RoomView; me: string; send: Send; onLeave?: () => void; leaveLabel?: string; stacked?: boolean }) {
  // Gra solo z ekranu głównego nie ma lobby ani rywali: gramy jeszcze raz albo wracamy na start.
  if (view.solo) {
    return (
      <>
        <button type="button" className="btn btn-ghost" onClick={onLeave}>
          {leaveLabel ? <UsersThree size={18} weight="bold" aria-hidden /> : <SignOut size={18} weight="bold" aria-hidden />}
          {leaveLabel ?? "Wyjdź"}
        </button>
        <button type="button" className="btn btn-primary flex-1" onClick={() => send("rematch")}>
          <ArrowCounterClockwise size={18} weight="bold" aria-hidden />
          Jeszcze raz
        </button>
      </>
    );
  }
  const isHost = view.hostId === me;
  const seatedMe = view.seats.includes(me);
  const half = stacked ? "w-full" : "min-w-0 flex-1";
  const lobby = isHost && (
    <button type="button" className={seatedMe ? `${SMALL_ACTION} ${stacked ? "min-h-(--kampus-touch)" : "min-h-12"}` : "btn btn-ghost w-full"} onClick={() => send("toLobby")}>
      <House size={18} weight="bold" aria-hidden />
      Do lobby
    </button>
  );
  if (view.vote) {
    const nicks = Object.fromEntries(view.players.map((p) => [p.id, p.nick]));
    const colors = Object.fromEntries(view.players.map((p) => [p.id, p.color]));
    return (
      <>
        <VoteCards
          options={view.vote.options.map((id) => ({ id, name: GAMES[id]?.name ?? id, icon: ICONS[id] ?? Play }))}
          votes={view.vote.votes}
          nicks={nicks}
          colors={colors}
          msLeft={view.vote.msLeft}
          me={me}
          seated={seatedMe}
          onVote={(id) => send("vote", { id })}
        />
        {lobby}
      </>
    );
  }
  const seated = view.players.filter((p) => view.seats.includes(p.id));
  const wants = seated.filter((p) => p.ready);
  const waiting = seated.filter((p) => !p.ready);
  const iWant = wants.some((p) => p.id === me);
  // Partia umie skończyć się w mniejszym składzie, niż potrzebuje start (Czółko we dwoje): serwer nie ruszy wtedy rewanżu.
  const missing = (GAMES[view.gameId ?? ""]?.minPlayers ?? 0) - seated.filter((p) => p.connected).length;
  const asking = wants.length > 0 && !iWant && missing <= 0;
  const who = `${wants.length === 1 ? wants[0].nick : plural(wants.length, "osoba", "osoby", "osób")} ${wants.length % 10 >= 2 && wants.length % 10 <= 4 ? "chcą" : "chce"} rewanżu`;
  // ZASADY §4: dwie decyzje o grze obok siebie, wypełniona po stronie kciuka jak w solo; prośba rywala stoi w przycisku, więc taca nie rośnie.
  return (
    <>
      <p className="sr-only" role="status">
        {asking && who}
      </p>
      {/* Duży stół nie głosuje: grę wybiera gospodarz, także gdy sam oglądał. */}
      {(view.party?.large ? isHost : seatedMe) && (
        <button type="button" className={`btn btn-ghost ${half} ${stacked ? "order-1" : ""}`} onClick={() => send("otherGame")}>
          <Shuffle size={18} weight="bold" aria-hidden />
          Inna gra
        </button>
      )}
      {seatedMe &&
        (missing > 0 ? (
          <div className={half}>
            <TrayNote>Do rewanżu brakuje {plural(missing, "osoby", "osób", "osób")}</TrayNote>
          </div>
        ) : iWant ? (
          // Po własnej prośbie akcji już nie ma: w jej miejscu stoi, na kogo czekamy (DESIGN §4).
          <div className={half}>
            <TrayNote>{waiting.length === 1 ? <>Czekasz na: <b className="wrap-anywhere">{waiting[0].nick}</b></> : `Czekasz na ${plural(waiting.length, "osobę", "osoby", "osób")}`}</TrayNote>
          </div>
        ) : (
          <button
            type="button"
            className={`btn btn-primary ${half} ${asking ? "animate-[ring-pulse_1.2s_ease-in-out_infinite] outline-2 outline-fg" : ""}`}
            onClick={() => send("rematch")}
          >
            <ArrowCounterClockwise size={18} weight="bold" className="shrink-0" aria-hidden />
            <span className="flex min-w-0 flex-col leading-tight">
              Rewanż
              {asking && <span className="truncate text-xs font-semibold" aria-hidden>{who.replace(" rewanżu", "")}</span>}
            </span>
          </button>
        ))}
      {/* Oglądający gość nie ma akcji, a pusta taca wygląda jak błąd: notka mówi, na co czeka. */}
      {!seatedMe && !isHost && (
        <div className="basis-full">
          <TrayNote>Oglądasz. Gracze decydują, co dalej</TrayNote>
        </div>
      )}
      {(lobby || view.party) && (
        <div className={`flex basis-full gap-2 ${stacked ? "order-2" : ""}`}>
          {view.party && (
            <button type="button" className={`${SMALL_ACTION} min-h-12`} onClick={onLeave}>
              <SignOut size={18} weight="bold" aria-hidden />
              Na salę
            </button>
          )}
          {lobby}
        </div>
      )}
    </>
  );
}

/** Między grami turnieju: „Dalej” od wszystkich grających odpala następną grę od razu, inaczej rusza sama po limicie. */
function NextActions({ view, me, send, countdown }: { view: RoomView; me: string; send: Send; countdown: ReactNode }) {
  const t = view.tournament!;
  const waiting = view.players.filter((p) => view.seats.includes(p.id) && !p.ready);
  const iWant = view.seats.includes(me) && !waiting.some((p) => p.id === me);
  const ending = useRef<HTMLDialogElement>(null);
  const safe = useRef<HTMLButtonElement>(null);
  // Fokus na bezpiecznej akcji, jak w oknie wyjścia (L-05).
  const ask = () => {
    ending.current?.showModal();
    safe.current?.focus();
  };
  const name = t.cup ? "Igrzyska" : "turniej";
  return (
    <>
      {/* Zegar poza statusem: czytnik nie powtarza nazwy gry co sekundę (L-50). */}
      <div className="flex w-full items-center justify-center gap-3 text-sm">
        <span role="status">
          Następna gra: <span className="font-semibold">{t.extra && t.index === t.games.length - 1 ? "dogrywka, " : ""}{GAMES[t.games[t.index]]?.name}</span>
        </span>
        {countdown}
      </div>
      {view.seats.includes(me) &&
        (iWant ? (
          <TrayNote>
            Czekasz na: <b>{waiting.map((p) => p.nick).join(", ")}</b>
          </TrayNote>
        ) : (
          <button type="button" className="btn btn-primary w-full" onClick={() => send("rematch")}>
            <ArrowRight size={18} weight="bold" aria-hidden />
            Dalej
          </button>
        ))}
      {view.hostId === me && (
        <>
          <button type="button" className={`${SMALL_ACTION} min-h-12`} onClick={ask}>
            Zakończ {name}
          </button>
          {/* Okno znika razem z tacą, gdy ruszy następna gra: zegar serwera na nie nie czeka (L-47). */}
          <Sheet dialogRef={ending} label={`Zakończ ${name}`}>
            <div className="flex flex-col gap-3">
              <h2 className="text-lg font-bold">Zakończyć {name}?</h2>
              <p className="text-sm text-fg-muted">Wszyscy wrócą do lobby, a tabela przepadnie. Zostały gry: {t.games.length - t.index}.</p>
              <button type="button" className="btn btn-ghost w-full" onClick={() => send("toLobby")}>
                Zakończ {name}
              </button>
              <button type="button" className="btn btn-primary w-full" ref={safe} onClick={() => ending.current?.close()}>
                Gramy dalej
              </button>
            </div>
          </Sheet>
        </>
      )}
    </>
  );
}

/**
 * Sekundy do końca tury. Liczone od chwili odebrania wiadomości, nie od zegara serwera.
 * Termin zależy od obiektu wiadomości, nie od liczby: każda nowa tura przychodzi z tym samym msLeft (60000).
 */
/**
 * `tense`: jasny pasek (gra na czas, np. Państwa-miasta), a nie spokojny szary.
 * `color`: pasek w kolorze gracza (moja tura). Czerwień i tak przychodzi na ostatnie 10 s.
 * `label`: podpis przed paskiem (mini-gry mają własny zegar partii, więc limit platformy musi być nazwany).
 */
function Countdown({ game, total, tense, calm, color, label }: { game: { msLeft: number | null }; total?: number; tense?: boolean; calm?: boolean; color?: string; label?: string }) {
  const deadline = useMemo(() => (game.msLeft === null ? null : Date.now() + game.msLeft), [game]);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  if (deadline === null) return null;
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  // Z podanym limitem tury: kurczący się pasek zamiast samej liczby.
  if (total) {
    const left = Math.max(0, deadline - now) / (total * 1000);
    // `calm`: krótka faza bez decyzji pod presją (odsłona rundy) cała zmieściłaby się w ostrzeżeniu.
    const warn = seconds <= 10 && !calm;
    return (
      <div className="flex items-center gap-2">
        {label && <span className="label">{label}</span>}
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Czas tury" aria-valuemin={0} aria-valuemax={total ?? seconds} aria-valuenow={seconds}>
          <div
            className={`h-full rounded-full transition-[width] duration-250 ease-linear ${warn ? "bg-warning" : tense && !calm ? "bg-fg" : "bg-fg-muted"}`}
            style={{ width: `${Math.min(1, left) * 100}%`, backgroundColor: seconds > 10 && !calm ? color : undefined }}
          />
        </div>
        {/* Twarda spacja i min-w: trzycyfrowy limit („173 s”) nie ściska się ani nie łamie w wąskim polu. */}
        <span className={`min-w-10 text-right font-mono text-sm font-medium whitespace-nowrap tabular-nums ${warn ? "text-warning-text" : "text-fg"}`}>{seconds}{"\u00a0"}s</span>
      </div>
    );
  }
  return <TimePill seconds={seconds} />;
}
