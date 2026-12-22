import type { Room } from "@colyseus/sdk";
import { GAMES, isMainGame, KICKED_CLOSE_CODE, type RoomView } from "@kwadrans/games";
import { CloseCode } from "@colyseus/sdk";
import { useEffect, useRef, useState } from "react";
import { forgetRoom, resumeRoom, returnToRoom, watchRoom } from "./net.ts";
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

export function App() {
  const [room, setRoom] = useState<Room | null>(null);
  const [resuming, setResuming] = useState(true);
  const [view, setView] = useState<RoomView | null>(null);
  const [dropped, setDropped] = useState(false);
  const [notice, setNotice] = useState<string>();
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
      if (shouldSummarize(lastView.current, code)) setSummary({ evening: lastView.current!.evening, meKey: nickKey(lastNick.current), colors: Object.fromEntries(lastView.current!.players.map((p) => [nickKey(p.nick), p.color])) });
      setRoom(null);
      setView(null);
      setDropped(false);
      if (code === KICKED_CLOSE_CODE) setNotice("Wyrzucono cię z pokoju.");
      else if (code !== CloseCode.CONSENTED) setNotice("Połączenie z pokojem zostało zamknięte.");
    });
    return off;
  }, [room]);

  if (resuming) {
    return (
      <main className="grid min-h-[100dvh] place-items-center" aria-busy>
        <Glow />
        <p role="status" className="text-fg-muted">
          Łączenie…
        </p>
      </main>
    );
  }
  if (!room && summary) return <Evening evening={summary.evening} meKey={summary.meKey} colors={summary.colors} onDone={() => setSummary(null)} />;
  if (!room) return <Home onRoom={setRoom} notice={notice} />;
  const send = (type: string, payload?: unknown) => room.send(type, payload);
  if (view && view.phase !== "lobby") return <Game room={room} view={view} me={room.sessionId} dropped={dropped} send={send} onLeave={() => room.leave()} />;
  const me = room.sessionId;
  const screen = { me, dropped, send, onLeave: () => room.leave() };
  const def = view?.gameId ? GAMES[view.gameId] : undefined;
  if (view?.tournament?.cup) return <CupSetup view={view} {...screen} />;
  if (view?.tournament) return <TournamentSetup view={view} {...screen} />;
  // Gra główna ma własny ekran przed partią; mini-gry wybiera się na osobnej liście.
  if (view && def && isMainGame(def.id)) return <Setup view={view} {...screen} />;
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
    return <MiniGames view={view} {...screen} onBack={back} onRecords={() => setRecords(true)} />;
  }
  return <Lobby view={view} {...screen} onMini={() => setMini(true)} />;
}
