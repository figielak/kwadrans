import type { Room } from "@colyseus/sdk";
import { BOTS, type Notes, remember } from "./boty.ts";
import { createRng, defaultLook, GAMES, MAFIA_COLORS, type MoveContext, type PlayerId, type RoomView } from "@kwadrans/games";

export const NICKS = ["Ola", "Kuba", "Zosia", "Igor", "Maja", "Antek", "Hania", "Tomek", "Lena", "Bartek"];
export const seatId = (i: number): PlayerId => `g${i}`;

/** Partia na samych zasadach z `packages/games`, bez serwera i sieci: te same `validateMove` i `applyMove` co w pokoju. */
export class LocalMatch {
  readonly gameId: string;
  readonly mode: string | undefined;
  readonly def;
  readonly players: PlayerId[];
  readonly rng;
  readonly nicks: string[];
  state: unknown;
  /** Pamięć botów. */
  readonly notes = new Map<PlayerId, Notes>();

  constructor(gameId: string, count: number, mode: string | undefined, seed: number, meNick = NICKS[0]) {
    this.nicks = [meNick, ...NICKS.slice(1)];
    this.gameId = gameId;
    this.def = GAMES[gameId];
    this.players = Array.from({ length: count }, (_, i) => seatId(i));
    this.rng = createRng(seed);
    this.mode = mode ?? this.def.modes?.find((m) => m.default)?.id ?? this.def.modes?.[0]?.id;
    this.state = this.def.setup(this.players, this.rng, this.mode);
  }

  /** Niedozwolony ruch nic nie zmienia i zwraca false. */
  move(player: PlayerId, move: unknown, context: MoveContext = { source: "client" }): boolean {
    const parsed = context.source === "client" ? this.def.moveSchema.safeParse(move) : { success: true as const, data: move };
    if (!parsed.success || !this.def.validateMove(this.state, player, parsed.data, context)) return false;
    this.state = this.def.applyMove(this.state, player, parsed.data, this.rng);
    this.watch();
    return true;
  }

  /** Ruch bota: pierwsza dozwolona propozycja, a gdy żadnej nie ma, ruch zegara. */
  bot(player: PlayerId): boolean {
    const notes = this.notes.get(player) ?? new Map();
    this.notes.set(player, notes);
    const view = this.def.playerView(this.state, player);
    const ideas = BOTS[this.gameId]?.(view as never, player, this.rng, notes) ?? [];
    return ideas.some((move) => this.move(player, move)) || this.tick(player);
  }

  /** Boty patrzą na planszę po każdym ruchu, także cudzym. */
  watch() {
    for (const [player, notes] of this.notes) remember(this.gameId, this.def.playerView(this.state, player), notes, this.rng);
  }

  /** Ruch zegara za wskazaną albo pierwszą osobę, na którą czeka gra. */
  tick(player = this.def.waitingFor(this.state)[0]): boolean {
    return !!player && !!this.def.timeoutMove && this.move(player, this.def.timeoutMove(this.state, player, this.rng), { source: "timeout" });
  }

  /** Widok pokoju, jaki serwer wysłałby osobie `me`. */
  view(me: PlayerId, msLeft: number | null, live: Record<PlayerId, number> = {}): RoomView {
    const { def, state, players } = this;
    const result = def.isOver(state);
    return {
      code: "GRAM", hostId: players[0], phase: result ? "over" : "playing", solo: players.length === 1, party: null,
      players: players.map((id, i) => ({ id, nick: this.nicks[i], color: MAFIA_COLORS[i], connected: true, ready: true, look: defaultLook(NICKS[i]) })),
      gameId: this.gameId, mode: this.mode ?? null, seats: players, tournament: null, markedBy: {}, scores: {},
      evening: { games: 0, played: [], table: [], titles: [] }, wishes: {}, vote: null,
      game: {
        view: def.playerView(state, me), waitingFor: def.waitingFor(state), msLeft, intro: false, countdown: false, skipIntro: false, began: players, live, result,
        places: result?.ranking ? (result.places ?? def.places?.(state) ?? null) : null,
      },
    };
  }
}

/** Pokój bez połączenia: ekran gry potrzebuje go tylko do wysyłania podglądu `live`. */
export const localRoom = () => ({ send() {}, onMessage() {} }) as unknown as Room;
