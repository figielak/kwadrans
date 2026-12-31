import {
  type ChinczykView, type KampusTourView, kreskiBoxEdges, type KropkiIKreskiView, type LabiryntView, labiryntPawnMoves, labiryntSteps, labiryntWallError,
  type LicytacjaView, type MemoryView, type PiecWRzedzieView, type PlayerId, POPRAWKA_SUBJECTS, type PoprawkaView, type Rng, shuffle, type StatkiView,
} from "@kwadrans/games";

/** Pamięć bota w jednej partii: co widział i zapamiętał (Memory). */
export type Notes = Map<number, number>;
type Bot = (view: never, me: PlayerId, rng: Rng, notes: Notes) => object[];

/**
 * Boty z dem na stronach gier. Dostają tylko `playerView`, więc nie podglądają cudzych kart ani statków.
 * Zwracają propozycje od najlepszej; pierwszą dozwoloną wybiera `validateMove`, a gdy żadnej nie ma, gra bierze ruch zegara.
 * Mają grać rozsądnie, ale do pokonania.
 */
export const BOTS: Record<string, Bot> = {
  statki(view: StatkiView, me, rng) {
    if (view.phase === "placing") return [{ type: "ready" }];
    const { size } = view;
    const enemy = view.boards[view.players.find((p) => p !== me)!];
    const at = (x: number, y: number) => enemy.shots.find((s) => s.x === x && s.y === y);
    const free = (x: number, y: number) => x >= 0 && y >= 0 && x < size && y < size && !at(x, y);
    const next: { x: number; y: number }[] = [];
    // Trafiony i niezatopiony: dalej w tej samej linii, a po jednym trafieniu w dowolny bok.
    for (const { x, y } of enemy.shots.filter((s) => s.result === "hit")) {
      for (const [dx, dy] of shuffle([[1, 0], [-1, 0], [0, 1], [0, -1]], rng)) {
        if (!free(x + dx, y + dy)) continue;
        const inLine = at(x - dx, y - dy)?.result === "hit";
        next[inLine ? "unshift" : "push"]({ x: x + dx, y: y + dy });
      }
    }
    const rest = Array.from({ length: size * size }, (_, i) => ({ x: i % size, y: Math.floor(i / size) })).filter(({ x, y }) => (x + y) % 2 === 0 && free(x, y));
    return [...next, ...shuffle(rest, rng)].map((cell) => ({ type: "shoot", ...cell }));
  },

  "piec-w-rzedzie"(view: PiecWRzedzieView, me, rng) {
    const { board, size } = view;
    const mine = view.players.indexOf(me);
    const worth = Array<number>(size * size).fill(0);
    // Każda piątka pól z kamieniami tylko jednej osoby jest warta tyle, ile już w niej stoi; blokowanie prawie tyle co budowanie.
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
          const [ex, ey] = [x + 4 * dx, y + 4 * dy];
          if (ex >= size || ey >= size || ey < 0) continue;
          const five = [0, 1, 2, 3, 4].map((i) => (y + i * dy) * size + x + i * dx);
          const own = five.filter((i) => board[i] === mine).length;
          const other = five.filter((i) => board[i] === 1 - mine).length;
          if (own && other) continue;
          const value = own ? 12 ** own * 1.3 : other ? 12 ** other : 0.1;
          for (const i of five) if (board[i] === null) worth[i] += value;
        }
    const best = Math.max(...worth.filter((_, i) => board[i] === null));
    return shuffle(worth.flatMap((w, i) => (board[i] === null && w >= best * 0.9 ? [i] : [])), rng).map((i) => ({ x: i % size, y: Math.floor(i / size) }));
  },

  "kropki-i-kreski"(view: KropkiIKreskiView, _me, rng) {
    const boxes = view.boxes.map((_, box) => kreskiBoxEdges(view.size, box));
    const drawn = (box: number[]) => box.filter((e) => view.edges[e]).length;
    // 0: zamyka kwadrat, 1: nikomu nic nie daje, 2: oddaje kwadrat.
    const rank = (edge: number) => {
      const near = boxes.filter((box) => box.includes(edge)).map(drawn);
      return near.includes(3) ? 0 : near.includes(2) ? 2 : 1;
    };
    const free = view.edges.flatMap((taken, edge) => (taken ? [] : [{ edge, rank: rank(edge) }]));
    return shuffle(free, rng).sort((a, b) => a.rank - b.rank).map(({ edge }) => ({ edge }));
  },

  labirynt(view: LabiryntView, me, rng) {
    const seat = view.players.indexOf(me);
    const rival = (seat + 1) % view.players.length;
    const mine = labiryntSteps(view, seat);
    const at = ({ x, y }: { x: number; y: number }) => mine[y * view.size + x];
    const steps = shuffle(labiryntPawnMoves(view, seat), rng).sort((a, b) => at(a) - at(b)).map((cell) => ({ type: "step", ...cell }));
    const distance = (state: LabiryntView, who: number) => labiryntSteps(state, who)[state.pawns[who].y * state.size + state.pawns[who].x];
    const [own, other] = [distance(view, seat), distance(view, rival)];
    if (!view.wallsLeft[seat] || other > own || rng() < 0.35) return steps;
    // Rywal jest bliżej: ścianka, która najbardziej wydłuża mu drogę, a mnie najmniej.
    const walls = Array.from({ length: (view.size - 1) ** 2 * 2 }, (_, i) => {
      const spot = i >> 1;
      return { x: spot % (view.size - 1), y: Math.floor(spot / (view.size - 1)), dir: i % 2 ? ("h" as const) : ("v" as const) };
    }).flatMap((wall) => {
      if (labiryntWallError(view, wall)) return [];
      const after = { ...view, walls: [...view.walls, { ...wall, by: seat }] };
      const gain = distance(after, rival) - other - (distance(after, seat) - own);
      return gain > 0 ? [{ type: "wall", ...wall, gain }] : [];
    });
    return [...walls.sort((a, b) => b.gain - a.gain).slice(0, 1).map(({ gain: _, ...wall }) => wall), ...steps];
  },

  memory(view: MemoryView, _me, rng, notes) {
    const open = view.owner.flatMap((o, i) => (o === null && i !== view.first ? [i] : []));
    const known = open.filter((i) => notes.has(i));
    const fresh = shuffle(open.filter((i) => !notes.has(i)), rng);
    if (view.first !== null) {
      const symbol = view.faces[view.first];
      return [...known.filter((i) => notes.get(i) === symbol), ...fresh, ...known].map((card) => ({ card }));
    }
    const pair = known.find((i) => known.some((j) => j !== i && notes.get(j) === notes.get(i)));
    return [...(pair === undefined ? [] : [pair]), ...fresh, ...known].map((card) => ({ card }));
  },

  chinczyk(view: ChinczykView, me) {
    if (view.phase === "roll") return [{ type: "roll" }];
    // Najpierw domek, potem wyjście na planszę, potem najdalszy pionek.
    const score = (pawn: number) => {
      const from = view.pawns[me][pawn];
      return (view.targets[pawn] >= 40 && from < 40 ? 200 : 0) + (from < 0 ? 100 : 0) + from;
    };
    return [...view.movable].sort((a, b) => score(b) - score(a)).map((pawn) => ({ type: "move", pawn }));
  },

  poprawka(view: PoprawkaView, me, rng) {
    const stamp = { nonce: view.nonce, turn: view.turn };
    const targets = [undefined, ...view.players.filter((p) => p !== me)];
    const plays = shuffle(view.hand, rng).flatMap((card) => [undefined, ...shuffle([...POPRAWKA_SUBJECTS], rng)].flatMap((subject) => targets.map((target) => ({ type: "play", card, subject, target, ...stamp }))));
    return [...plays, { type: "draw", ...stamp }, { type: "pass", ...stamp }];
  },

  licytacja(view: LicytacjaView, me, rng) {
    const stamp = { nonce: view.nonce, round: view.round };
    if (view.phase === "reveal") return [{ type: "next", ...stamp }];
    // Im cenniejsza nagroda albo cięższa kara, tym wyższa karta; trochę losu, żeby boty się nie znosiły.
    const pot = view.pot.reduce((a, b) => a + b, 0);
    const aim = (pot > 0 ? pot * 1.3 : 4 - pot * 1.8) + rng() * 5 - 2;
    return [...view.hands[me]].sort((a, b) => Math.abs(a - aim) - Math.abs(b - aim)).map((card) => ({ type: "play", card, ...stamp }));
  },

  "kampus-tour"(view: KampusTourView, me) {
    if (view.phase === "buy") return view.cash[me] >= 60 ? [{ type: "buy" }] : [{ type: "skip" }];
    if (view.phase === "build") return view.cash[me] >= 80 ? [3, 2, 1].map((level) => ({ type: "build", level })) : [];
    return [];
  },
} satisfies Record<string, (view: never, me: PlayerId, rng: Rng, notes: Notes) => object[]>;

/** Memory: bot zapamiętuje odkryte karty, ale nie wszystkie, a zebrane zapomina. */
export function remember(gameId: string, view: unknown, notes: Notes, rng: Rng) {
  if (gameId !== "memory") return;
  const { faces, owner, first, miss } = view as MemoryView;
  for (const i of [first, ...(miss ?? [])]) if (i !== null && !notes.has(i) && rng() < 0.65) notes.set(i, faces[i]!);
  for (const i of notes.keys()) if (owner[i] !== null) notes.delete(i);
}
