import type { Room } from "@colyseus/sdk";
import { GAMES, isMainGame, KICKED_CLOSE_CODE, PARTY_ENDED_CLOSE_CODE, type PartyAdminAction, type RoomView } from "@kwadrans/games";
import { CloseCode } from "@colyseus/sdk";
import { Suspense, useEffect, useRef, useState } from "react";
import { lazyScreen } from "./chunk.ts";
import { pullsIn } from "./games/ktoZNasShow.ts";
import { usePhoneResults } from "./phoneResults.ts";
import { askHall, exitParty, fetchPartySummary, forgetParty, forgetRoom, partyAdmin, partyInvite, partyAtStart, resumeRoom, returnToRoom, saveLook, savedLocal, sendLook, savedParty, sitAtTable, watchRoom } from "./net.ts";
import { type PartyTable, PartyTableContext } from "./partyTable.ts";
import { pickScreen, type SavedParty, usePoll } from "./party.ts";
import { nickKey } from "@kwadrans/games";
import { Evening } from "./screens/Evening.tsx";
import { shouldSummarize } from "./screens/evening.ts";
import { Home } from "./screens/Home.tsx";
import { Game } from "./screens/Game.tsx";
import { Glow } from "./screens/ui.tsx";
import { Lobby } from "./screens/Lobby.tsx";
import { MiniGames } from "./screens/MiniGames.tsx";
import { Records } from "./screens/Records.tsx";
import { CupSetup, Setup, TournamentSetup } from "./screens/Setup.tsx";

// Impreza to rzadszy tryb: jej ekrany pobierają się dopiero przy wejściu.
const Hall = lazyScreen(() => import("./screens/Hall.tsx").then((m) => m.Hall));
const CzolkoLocal = lazyScreen(() => import("./games/CzolkoLocal.tsx").then((m) => m.CzolkoLocal));
const TajnaMisja = lazyScreen(() => import("./games/TajnaMisja.tsx").then((m) => m.TajnaMisja));
const KtoZNas = lazyScreen(() => import("./games/KtoZNas.tsx").then((m) => m.KtoZNas));
const ImprezaSummary = lazyScreen(() => import("./screens/ImprezaSummary.tsx").then((m) => m.ImprezaSummary));

const Connecting = () => (
  <main className="grid min-h-[100dvh] place-items-center" aria-busy>
    <Glow />
    <p role="status" className="text-fg-muted">
      Łączenie…
    </p>
  </main>
);

export function App() {
  const [room, setRoom] = useState<Room | null>(null);
  const [resuming, setResuming] = useState(true);
  const [view, setView] = useState<RoomView | null>(null);
  const [dropped, setDropped] = useState(false);
  const [notice, setNotice] = useState<string>();
  /** Impreza, na której jestem: bez pokoju widać jej salę, a po końcu podsumowanie. */
  const [party, setParty] = useState<SavedParty | null>(null);
  const [partyEnded, setPartyEnded] = useState(false);
  // Ostatni widok pokoju: onLeave czyści `view`, a podsumowanie wieczoru potrzebuje ostatniej tabeli.
  const lastView = useRef<RoomView | null>(null);
  const lastNick = useRef("");
  const [summary, setSummary] = useState<{ evening: RoomView["evening"]; meKey: string; colors: Record<string, string> } | null>(null);
  // Gospodarz otworzył listę mini-gier; samo otwarcie nie zmienia nic w pokoju.
  const [mini, setMini] = useState(false);
  // Ekran „Rekordy” otwarty z pokoju: lokalny jak lista mini-gier; start partii go zamyka.
  const [records, setRecords] = useState(false);
  const inLobby = view?.phase === "lobby";
  useEffect(() => {
    if (!inLobby) setRecords(false);
    // Po partii lista mini-gier nie wraca sama, także u gościa, który ją przeglądał.
    if (!inLobby) setMini(false);
  }, [inLobby]);

  useEffect(() => {
    resumeRoom().then((r) => {
      setRoom(r);
      setParty(r ? savedParty() : partyAtStart());
      setResuming(false);
    });
  }, []);

  useEffect(() => {
    if (!room) return;
    lastView.current = null;
    const off = watchRoom(room, (next) => {
      lastView.current = next;
      lastNick.current = next.players.find((p) => p.id === room.sessionId)?.nick ?? lastNick.current;
      setView(next);
    });
    room.onDrop(() => setDropped(true));
    room.onReconnect(() => setDropped(false));
    room.onLeave((code) => {
      // SDK poddało się po około 3 minutach, a serwer trzyma miejsce 10: token zostaje i próbujemy dalej jak po odświeżeniu strony.
      if (code === CloseCode.FAILED_TO_RECONNECT) {
        setRoom(null);
        setView(null);
        setDropped(false);
        setResuming(true);
        returnToRoom().then((r) => {
          setRoom(r);
          setResuming(false);
          if (!r) setNotice("Połączenie z pokojem zostało zamknięte.");
        });
        return;
      }
      forgetRoom();
      // Własne wyjście po co najmniej dwóch partiach kończy wieczór podsumowaniem; zerwane połączenie dostaje dotychczasowy komunikat.
      // Stół imprezy nie kończy wieczoru: wraca się na salę, gdzie czeka wspólna tabela.
      const table = lastView.current?.party;
      if (!table && shouldSummarize(lastView.current, code)) setSummary({ evening: lastView.current!.evening, meKey: nickKey(lastNick.current), colors: Object.fromEntries(lastView.current!.players.map((p) => [nickKey(p.nick), p.color])) });
      setRoom(null);
      setView(null);
      setDropped(false);
      if (table && code === PARTY_ENDED_CLOSE_CODE) setPartyEnded(true);
      else if (code === KICKED_CLOSE_CODE) setNotice(table ? "Wyrzucono cię ze stołu." : "Wyrzucono cię z pokoju.");
      else if (code !== CloseCode.CONSENTED) setNotice("Połączenie z pokojem zostało zamknięte.");
    });
    return off;
  }, [room]);

  const exit = (why?: string) => {
    setParty(null);
    setPartyEnded(false);
    setNotice(why);
  };
  const enterParty = (next: SavedParty) => {
    setPartyEnded(false);
    setNotice(undefined);
    setParty(next);
  };
  const leaveParty = () => {
    exitParty();
    exit();
  };
  const screen = pickScreen({ resuming, room: !!room, evening: !!summary, ended: partyEnded, party: !!party });
  if (screen === "connecting") return <Connecting />;
  if (screen === "partySummary") {
    return <Suspense fallback={<Connecting />}><ImprezaSummary load={() => fetchPartySummary(party!)} onDone={leaveParty} /></Suspense>;
  }
  if (screen === "hall") {
    const gone = (why: "ended" | "lost") => {
      if (why === "ended") return setPartyEnded(true);
      forgetParty(party!.code);
      exit("Nie jesteś już na tej imprezie.");
    };
    const sit = async (table?: string, invite?: number, large?: boolean) => {
      const next = await sitAtTable(party!, table, large);
      // Stół już jest; nieudane zaproszenie można powtórzyć z jego lobby.
      if (invite !== undefined) void partyInvite(party!, invite, next.roomId).catch(() => {});
      setNotice(undefined);
      setRoom(next);
    };
    return <PartyHall key={party!.code} party={party!} notice={notice} onGone={gone} onTable={sit} onLeave={leaveParty} />;
  }
  if (!room && summary) return <Evening evening={summary.evening} meKey={summary.meKey} colors={summary.colors} onDone={() => setSummary(null)} />;
  if (!room) return <Home onRoom={setRoom} onParty={enterParty} notice={notice} />;
  // Stół imprezy: te same ekrany pokoju, a kod, wyjście i zaproszenia należą do imprezy.
  const table: PartyTable | null = view?.party && party ? { code: party.code, ask: () => askHall(party), invite: (member) => partyInvite(party, member, room.roomId) } : null;
  return <PartyTableContext.Provider value={table}>{roomScreen(room)}</PartyTableContext.Provider>;

  function roomScreen(room: Room) {
    const send = (type: string, payload?: unknown) => room.send(type, payload);
    if (view && view.phase !== "lobby") return <Game room={room} view={view} me={room.sessionId} dropped={dropped} send={send} onLeave={() => room.leave()} />;
    const me = room.sessionId;
    const shared = { me, dropped, send, onLeave: () => room.leave() };
    const def = view?.gameId ? GAMES[view.gameId] : undefined;
    if (view?.tournament?.cup) return <CupSetup view={view} {...shared} />;
    if (view?.tournament) return <TournamentSetup view={view} {...shared} />;
    // Gra główna ma własny ekran przed partią; mini-gry wybiera się na osobnej liście.
    if (view && def && isMainGame(def.id)) return <Setup view={view} {...shared} />;
    // Listę mini-gier otwiera też gość: tam dotyka gier jako życzeń.
    if (view && (def || mini)) {
      const back = () => {
        setMini(false);
        if (view.hostId === me) send("pickGame", { gameId: null });
      };
      if (records) {
        const self = view.players.find((p) => p.id === me);
        // Gospodarz wybiera grę prosto z rekordów i ląduje na liście mini-gier z gotowym wyborem.
        const play = (gameId: string) => {
          send("pickGame", { gameId });
          setRecords(false);
        };
        return <Records nick={self?.nick ?? null} color={self?.color} dropped={dropped} inRoom onBack={() => setRecords(false)} onPlay={view.hostId === me ? play : undefined} />;
      }
      return <MiniGames view={view} {...shared} onBack={back} onRecords={() => setRecords(true)} />;
    }
    return <Lobby view={view} {...shared} onMini={() => setMini(true)} />;
  }
}

function PartyHall({ party, onGone, ...rest }: { party: SavedParty; notice?: string; onGone: (why: "ended" | "lost") => void; onTable: (code?: string, invite?: number, large?: boolean) => Promise<void>; onLeave: () => void }) {
  const { view, silent, refresh } = usePoll(party.code, () => askHall(party), onGone);
  const admin = async (action: PartyAdminAction) => {
    await partyAdmin(party, action);
    refresh();
  };
  const dress = async (look: string) => {
    saveLook(look);
    await sendLook(party, look);
    refresh();
  };
  // Partia na jednym telefonie stoi zamiast sali, także po odświeżeniu; jej wynik wysyła się również z sali.
  const [phone, setPhone] = useState(() => savedLocal(party) !== null);
  const { results, post } = usePhoneResults(party, refresh);
  // „Kto z nas?” też stoi zamiast sali. Otwarta zostaje do mojego „Na salę”, bo po końcu gry czeka w niej wynik.
  const [missions, setMissions] = useState(false);
  const [game, setGame] = useState(false);
  const [left, setLeft] = useState<string | null>(null);
  const pulled = pullsIn(view?.ktoZNas ?? null, left);
  useEffect(() => {
    if (pulled) setGame(true);
  }, [pulled]);
  if (phone) return <Suspense fallback={<Connecting />}><CzolkoLocal party={party} view={view} silent={silent} results={results} onResult={post} onDone={() => { refresh(); setPhone(false); }} /></Suspense>;
  if (game || pulled) return <Suspense fallback={<Connecting />}><KtoZNas party={party} onGone={onGone} onDone={(id) => { setLeft(id); setGame(false); refresh(); }} /></Suspense>;
  if (missions) return <Suspense fallback={<Connecting />}><TajnaMisja party={party} onGone={onGone} onBack={() => { setMissions(false); refresh(); }} /></Suspense>;
  return <Suspense fallback={<Connecting />}><Hall onLook={dress} onMissions={() => setMissions(true)} onPhone={() => setPhone(true)} onKtoZNas={() => setGame(true)} code={party.code} view={view} silent={silent} onAdmin={admin} {...rest} /></Suspense>;
}
