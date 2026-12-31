import { useState } from "react";
import { Game } from "../screens/Game.tsx";
import { keepLocal } from "../net.ts";
import { kadr } from "./kadry.ts";
import { localRoom } from "./lokalna.ts";

/** `/dev/kadr?gra=mafia&nr=1`: prawdziwy ekran gry w ułożonej chwili partii, do zrzutów na strony gier. Ruchy działają, zegar nic nie robi. */
export function Kadr() {
  const query = new URLSearchParams(location.search);
  const [{ match, me, left, live }] = useState(() => kadr(query.get("gra") ?? "statki", Number(query.get("nr"))));
  const [room] = useState(() => {
    const local = localRoom();
    keepLocal(local);
    return local;
  });
  const [view, setView] = useState(() => match.view(me, left * 1000, live));
  return (
    <Game
      room={room}
      view={view}
      me={me}
      dropped={false}
      send={(type, message) => {
        if (type === "move" && match.move(me, message)) setView(match.view(me, left * 1000, live));
      }}
      onLeave={() => {}}
    />
  );
}
