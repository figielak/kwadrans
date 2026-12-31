import { canPick, isMainGame, type PlayerId } from "@kwadrans/games";
import { useEffect, useState } from "react";
import { keepLocal } from "../net.ts";
import { Game } from "../screens/Game.tsx";
import { DEMOS } from "./demo.ts";
import { LocalMatch, localRoom, seatId } from "./lokalna.ts";

const ME = seatId(0);
const NEXT_BOT_MS = 350;

/** Partia, zegar i boty poza Reactem: serwer w miniaturze, z tymi samymi regułami limitów co `LobbyRoom`. */
class Table {
  match: LocalMatch;
  intro: boolean;
  skipIntro = false;
  private endsAt: number | null = null;
  private clock: ReturnType<typeof setTimeout> | undefined;
  private bots: ReturnType<typeof setTimeout> | undefined;
  readonly id: string;
  changed = () => {};

  constructor(id: string) {
    this.id = id;
    this.match = this.deal();
    this.intro = this.match.def.minPlayers === 1;
  }

  private deal() {
    const { people, mode } = DEMOS[this.id];
    return new LocalMatch(this.id, people, mode, Math.floor(Math.random() * 2 ** 31), "Gość");
  }

  start() {
    if (!this.intro) this.arm();
    this.wakeBots();
  }

  stop() {
    clearTimeout(this.clock);
    clearTimeout(this.bots);
  }

  view() {
    const view = this.match.view(ME, this.endsAt === null ? null : Math.max(0, this.endsAt - Date.now()));
    return { ...view, solo: true, game: { ...view.game!, intro: this.intro, skipIntro: this.intro && this.skipIntro, began: this.intro ? [] : view.seats } };
  }

  send(type: string, message: unknown) {
    if (type === "move" && !this.intro) this.play(() => this.match.move(ME, message));
    if (type === "begin" && this.intro) {
      this.intro = false;
      this.start();
      this.changed();
    }
    if (type === "rematch") {
      this.stop();
      this.match = this.deal();
      this.endsAt = null;
      this.intro = this.skipIntro = this.match.def.minPlayers === 1;
      this.start();
      this.changed();
    }
  }

  private play(move: () => boolean) {
    const { def } = this.match;
    const before = { waiting: def.waitingFor(this.match.state).join(), key: def.turn?.(this.match.state).key };
    if (!move()) return;
    const { state } = this.match;
    const waiting = def.waitingFor(state);
    if (def.isOver(state)) {
      this.stop();
      this.endsAt = null;
    } else {
      // Mini-gra ma jeden limit na całą partię, reszta nowy przy zmianie fazy albo osoby na ruchu.
      const fresh = def.turn ? def.turn(state).key !== before.key : waiting.join() !== before.waiting || waiting.length === 1;
      if (def.minPlayers > 1 && fresh) this.arm();
      this.wakeBots();
    }
    this.changed();
  }

  private arm() {
    clearTimeout(this.clock);
    const { def, state } = this.match;
    const seconds = def.turn?.(state).seconds ?? def.turnSeconds;
    this.endsAt = seconds ? Date.now() + seconds * 1000 : null;
    if (seconds) this.clock = setTimeout(() => this.play(() => this.timeOut()), seconds * 1000);
  }

  /** Limit minął: gra rusza za wszystkich, na których czeka, jak na serwerze. */
  private timeOut() {
    const { def } = this.match;
    const key = def.turn?.(this.match.state).key;
    let moved = false;
    for (const id of def.waitingFor(this.match.state) as PlayerId[]) {
      if (def.isOver(this.match.state) || (moved && def.turn?.(this.match.state).key !== key)) break;
      if (def.waitingFor(this.match.state).includes(id)) moved = this.match.tick(id) || moved;
    }
    return moved;
  }

  private wakeBots(delay = DEMOS[this.id].think) {
    clearTimeout(this.bots);
    const next = () => this.match.def.waitingFor(this.match.state).find((id) => id !== ME);
    if (this.intro || !next()) return;
    // Ruch wszystkich naraz: boty odpowiadają jeden po drugim, a nie w tej samej chwili.
    const together = this.match.def.waitingFor(this.match.state).length > 1;
    this.bots = setTimeout(() => {
      const bot = next();
      if (bot) this.play(() => this.match.bot(bot));
    }, together ? NEXT_BOT_MS + this.match.rng() * delay : delay);
  }
}

/** Z ramki na stronie gry wychodzimy całą stroną, nie samą ramką. */
const leaveTo = (path: string) => {
  (window.top ?? window).location.href = path;
};

/** `/demo/<id>`: prawdziwy ekran gry z botami, bez nicka, pokoju i serwera. Nic nie trafia do rekordów ani historii. */
export function Demo({ id }: { id: string }) {
  const [room] = useState(() => {
    const local = localRoom();
    keepLocal(local);
    return local;
  });
  const [table] = useState(() => new Table(id));
  const [view, setView] = useState(() => table.view());
  useEffect(() => {
    table.changed = () => setView(table.view());
    table.start();
    setView(table.view());
    return () => table.stop();
  }, [table]);
  const over = view.phase === "over";
  return (
    <Game
      room={room}
      view={view}
      me={ME}
      dropped={false}
      send={(type, message) => table.send(type, message)}
      onLeave={() => leaveTo(over ? (canPick(id, null) ? `/?gra=${id}` : "/?nowa=impreza") : isMainGame(id) ? `/gry/${id}` : "/gry#mini")}
      leaveLabel="Ze znajomymi"
    />
  );
}
