import { Bridge, Bug, Check, Coins, Footprints, Mountains, Tent, Warning, Waves } from "@phosphor-icons/react";
import { initials, type LobbyPlayer, WYPRAWA_EXPEDITIONS, WYPRAWA_HAZARDS, type WyprawaMove, type WyprawaView } from "@kwadrans/games";
import { type ComponentType, type ReactNode, useEffect, useRef } from "react";
import { Stats, StickyBar, useFresh } from "../screens/ui.tsx";

interface Props {
  view: WyprawaView;
  me: string;
  players: LobbyPlayer[];
  waitingFor: string[];
  onMove: (move: WyprawaMove) => void;
  /** Miejsca po partii z serwera (remisy); bez nich ekran ich nie zgaduje. */
  places?: Record<string, number> | null;
}

type Card = WyprawaView["trail"][number];
type Hazard = (typeof WYPRAWA_HAZARDS)[number];
type Choice = NonNullable<WyprawaView["myChoice"]>;


const HAZARD: Record<Hazard, { name: string; icon: ComponentType<{ size?: number; weight?: "regular" | "fill"; "aria-hidden"?: "true" }> }> = {
  osuwisko: { name: "Osuwisko", icon: Mountains },
  zalanie: { name: "Zalanie", icon: Waves },
  roj: { name: "Rój", icon: Bug },
  przepasc: { name: "Przepaść", icon: Warning },
  most: { name: "Zawalony most", icon: Bridge },
};

const CHOICES: { choice: Choice; label: string; icon: ComponentType<{ size?: number; "aria-hidden"?: "true" }> }[] = [
  { choice: "continue", label: "Idę dalej", icon: Footprints },
  { choice: "return", label: "Wracam", icon: Tent },
];
const LABEL: Record<Choice, string> = { continue: "Idę dalej", return: "Wracam" };

/** „1 odkryta karta”, „2 odkryte karty”, „5 odkrytych kart” (12-14 jak 5). */
export function revealedCards(count: number) {
  if (count === 1) return "1 odkryta karta";
  const tens = count % 100;
  return count % 10 >= 2 && count % 10 <= 4 && (tens < 12 || tens > 14) ? `${count} odkryte karty` : `${count} odkrytych kart`;
}

const cardName = (card: Card) => (card.kind === "treasure" ? `Skarb ${card.value}` : HAZARD[card.hazard].name);

/** Ruchy z pól widoku; o legalności decyduje serwer. `choose` jest tylko z wyborem. */
export function moves(view: WyprawaView, choice?: Choice) {
  const stamp = { nonce: view.nonce, expedition: view.expedition };
  return {
    choose: choice ? ({ type: "choose", choice, ...stamp, reveal: view.reveal } satisfies WyprawaMove) : null,
    next: { type: "next", ...stamp } satisfies WyprawaMove,
  };
}

/** Co ekran proponuje temu graczowi w tej decyzji. */
export function options(view: WyprawaView, me: string, waitingFor: string[]) {
  const seated = view.players.includes(me);
  const deciding = view.phase === "decision";
  const onTrail = seated && deciding && view.onTrail.includes(me);
  return {
    seated,
    onTrail,
    camp: seated && deciding && !view.onTrail.includes(me),
    active: onTrail && view.myChoice === null && waitingFor.includes(me),
    confirmed: onTrail ? view.myChoice : null,
  };
}

interface ControlsProps {
  view: WyprawaView;
  me: string;
  waitingFor: string[];
  color: string;
  onMove: (move: WyprawaMove) => void;
}

/**
 * Dolny pasek decyzji: dwie opcje, dotknięcie od razu wysyła wybór (22-07, X01), potem zatwierdzony wybór.
 * Bez „Gotowe” i bez zdania o limicie (zasady są pod „?”). Bez hooków, żeby dało się go sprawdzić bez DOM.
 */
export function DecisionControls({ view, me, waitingFor, color, onMove }: ControlsProps) {
  const { active, confirmed } = options(view, me, waitingFor);
  if (confirmed) {
    return (
      <StickyBar className="mt-auto">
        <p className="flex min-h-12 w-full items-center justify-center gap-1.5 text-sm font-medium">
          <Check size={16} weight="bold" aria-hidden="true" />
          Zatwierdzone: {LABEL[confirmed]}
        </p>
      </StickyBar>
    );
  }
  if (!active) return null;
  return (
    <StickyBar className="mt-auto">
      <div className="grid w-full grid-cols-2 gap-2">
        {CHOICES.map(({ choice, label, icon: Icon }) => (
          <button
            key={choice}
            type="button"
            className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-btn border-2 px-2 py-2"
            style={{ borderColor: color, backgroundColor: `color-mix(in srgb, ${color} 14%, var(--color-raised))` }}
            onClick={() => onMove(moves(view, choice).choose!)}
          >
            <Icon size={22} aria-hidden="true" />
            <span className="text-base font-semibold">{label}</span>
          </button>
        ))}
      </div>
    </StickyBar>
  );
}

function CurrentCard({ card, view, fresh }: { card: Card; view: WyprawaView; fresh: boolean }) {
  const shown = fresh ? "animate-[card-in_0.35s_ease-out]" : "";
  if (card.kind === "treasure") {
    const people = Math.max(1, view.onTrail.length);
    return (
      <div className={`tile flex items-center gap-3 px-4 py-3 ${shown}`}>
        <Coins size={32} aria-hidden="true" />
        <div className="flex flex-col">
          <span className="font-mono text-2xl font-semibold tabular-nums">Skarb {card.value}</span>
          {/* Jedna linia z liczbami (22-12): zasada podziału jest w „Jak grać”. */}
          <span className="text-sm text-fg-muted">
            Dzielicie: po {Math.floor(card.value / people)} na osobę{card.value % people > 0 && `, ${card.value % people} na szlak`}
          </span>
        </div>
      </div>
    );
  }
  const Icon = HAZARD[card.hazard].icon;
  const seen = view.trail.filter((c) => c.kind === "hazard" && c.hazard === card.hazard).length;
  return (
    <div className={`tile flex items-center gap-3 px-4 py-3 ${shown}`}>
      <Icon size={32} aria-hidden="true" />
      <div className="flex flex-col">
        <span className="text-2xl font-semibold">{HAZARD[card.hazard].name}</span>
        <span className="text-sm text-fg-muted">{seen > 1 ? "Drugie takie samo: wyprawa się kończy." : "Pierwsze ostrzeżenie." /* zasada o drugim jest w „Jak grać” (22-12) */}</span>
      </div>
    </div>
  );
}

/** Ile z pozostałych kart kończy wyprawę: po dwie kopie każdego zagrożenia, które już raz padło. Tylko z jawnych danych. */
export function deadlyCards(view: WyprawaView) {
  return WYPRAWA_HAZARDS.filter((h) => view.trail.some((c) => c.kind === "hazard" && c.hazard === h)).length * 2;
}

function Hazards({ view }: { view: WyprawaView }) {
  const deadly = Math.min(deadlyCards(view), view.deckLeft);
  const percent = view.deckLeft > 0 ? Math.round((deadly / view.deckLeft) * 100) : 0;
  return (
    <div className="flex flex-col gap-2">
      <p data-risk={deadly} className={`flex items-center gap-1.5 text-sm ${deadly > 0 ? "text-warning-text" : "text-fg-muted"}`}>
        <Warning size={16} weight={deadly > 0 ? "fill" : "regular"} aria-hidden="true" />
        {deadly > 0 ? (
          <span>
            Ryzyko: <span className="font-mono font-semibold tabular-nums">{deadly}</span> z <span className="font-mono tabular-nums">{view.deckLeft}</span> kart kończy wyprawę (
            <span className="font-mono tabular-nums">{percent}%</span>)
          </span>
        ) : (
          <span>Żadne zagrożenie jeszcze nie padło. Następna karta jest bezpieczna.</span>
        )}
      </p>
      <ul className="grid grid-cols-5 gap-1.5">
        {WYPRAWA_HAZARDS.map((hazard) => {
          const Icon = HAZARD[hazard].icon;
          const count = view.trail.filter((c) => c.kind === "hazard" && c.hazard === hazard).length;
          const warned = count > 0;
          return (
            // Ikona i liczba w jednej linii (22-12): przy 6 osobach rząd z podpisami chował się pod przyciski. Nazwę mówi karta zagrożenia, a czytnik dostaje ją z etykiety.
            <li
              key={hazard}
              data-hazard={hazard}
              title={HAZARD[hazard].name}
              className={`flex h-8 items-center justify-center gap-1 rounded-chip border px-1 ${warned ? "border-warning bg-warning-soft text-warning-text" : "border-transparent bg-surface text-fg-subtle"}`}
              aria-label={`${HAZARD[hazard].name}: ${count} z 2`}
            >
              <Icon size={18} weight={warned ? "fill" : "regular"} aria-hidden="true" />
              <span className="font-mono text-xs font-semibold tabular-nums" aria-hidden="true">{count}/2</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function LastResolution({ view, me, nick, fresh }: { view: WyprawaView; me: string; nick: (id: string) => string; fresh: boolean }) {
  const last = view.last;
  if (!last) return null;
  const previous = view.trail[view.trail.length - 2];
  return (
    <div className="flex flex-col gap-1.5 rounded-chip bg-surface px-3 py-2 text-sm">
      <span className="label">Poprzednia decyzja</span>
      {previous && <p className="text-fg-muted">Poprzednia karta: {cardName(previous)}</p>}
      <ul className="flex flex-col gap-0.5">
        {Object.keys(last.choices).map((id) => {
          const back = last.returned.includes(id);
          return (
            <li key={id} data-decision={id} className="relative">
              {nick(id)}: {back ? "wraca" : "idzie dalej"}
              {back && last.banked[id] > 0 && (
                <>
                  , <span className="font-mono tabular-nums">+{last.banked[id]}</span> do banku
                  {fresh && id === me && (
                    <span className="pointer-events-none absolute -top-2 right-0 animate-[float-up_1.6s_ease-out_forwards] font-mono font-semibold tabular-nums" aria-hidden="true">
                      +{last.banked[id]}
                    </span>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ul>
      {last.returned.length > 0 && (
        <p className="text-fg-muted">
          Podział resztek: po <span className="font-mono tabular-nums">{last.share}</span>, na szlaku zostaje <span className="font-mono tabular-nums">{last.looseAfter}</span>.
        </p>
      )}
    </div>
  );
}

/** „Wyprawa n/5” i pięć kropek: zakończone (katastrofa w kolorze ostrzeżenia), bieżąca obrysowana, przyszłe puste. */
function ExpeditionHeader({ view }: { view: WyprawaView }) {
  return (
    <span className="flex items-center gap-2">
      <span className="label">Wyprawa {view.expedition + 1}/{WYPRAWA_EXPEDITIONS}</span>
      <span className="flex items-center gap-1" aria-hidden="true">
        {Array.from({ length: WYPRAWA_EXPEDITIONS }, (_, i) => {
          const record = view.history[i];
          const tone = record ? (record.end === "hazard" ? "bg-warning" : "bg-fg-muted") : i === view.expedition ? "border border-fg" : "border border-line";
          return <span key={i} data-dot={i + 1} className={`size-2 rounded-full ${tone}`} />;
        })}
      </span>
    </span>
  );
}

/** Kompaktowa lista: jedna linia na gracza. Szlak albo obóz, bank i gotowość; niesione jest takie samo dla wszystkich na szlaku. */
function Roster({ view, me, players }: { view: WyprawaView; me: string; players: LobbyPlayer[] }) {
  const labels = initials(view.players.map((id) => players.find((p) => p.id === id)?.nick ?? "?"));
  return (
    <ul className="grid grid-cols-2 gap-1.5">
      {view.players.map((id, i) => {
        const player = players.find((p) => p.id === id);
        const onTrail = view.onTrail.includes(id);
        const ready = view.phase === "decision" && onTrail && view.ready.includes(id);
        const Place = onTrail ? Footprints : Tent;
        return (
          <li key={id} data-player={id} className={`flex min-h-10 items-center gap-1.5 rounded-chip bg-surface px-2 ${onTrail ? "" : "opacity-60"}`}>
            <span className="relative grid h-6 w-6 shrink-0 place-items-center rounded-full text-[10px] font-semibold text-bg" style={{ backgroundColor: player?.color }} aria-hidden="true">
              {labels[i]}
              {ready && (
                <span className="absolute -right-1 -bottom-1 grid h-3.5 w-3.5 place-items-center rounded-full bg-fg text-bg">
                  <Check size={9} weight="bold" />
                </span>
              )}
            </span>
            <span className="min-w-0 flex-1 truncate text-sm font-medium">
              {player?.nick ?? "?"}
              {id === me && <span className="text-fg-muted"> (ty)</span>}
            </span>
            <Place size={14} className="shrink-0 text-fg-muted" aria-hidden="true" />
            <span className="sr-only">{onTrail ? "szlak" : "obóz"}</span>
            <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-xs tabular-nums text-fg-muted">
              <span className="sr-only">bank</span>
              <Coins size={12} aria-hidden="true" />
              {view.bank[id]}
            </span>
            {ready && <span className="sr-only">gotowe</span>}
          </li>
        );
      })}
    </ul>
  );
}

/** Pasek szlaku: mini-karty po kolei, ostatnia obrysowana; przewija się sam do najnowszej. */
function TrailStrip({ view, fresh }: { view: WyprawaView; fresh: boolean }) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [view.trail.length]);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="label">Szlak: {revealedCards(view.trail.length)}</span>
      <ol ref={list} className="flex gap-1.5 overflow-x-auto pb-1">
        {view.trail.map((card, i) => {
          const last = i === view.trail.length - 1;
          const Icon = card.kind === "treasure" ? Coins : HAZARD[card.hazard].icon;
          return (
            <li
              key={i}
              data-trail={i + 1}
              className={`flex h-14 w-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-pip border bg-surface ${card.kind === "hazard" ? "border-warning text-warning-text" : "border-line-2"} ${last ? "border-2" : ""} ${last && fresh ? "animate-[card-in_0.35s_ease-out]" : ""}`}
              style={last && card.kind === "treasure" ? { borderColor: "var(--color-fg)" } : undefined}
            >
              <Icon size={16} aria-hidden="true" />
              {card.kind === "treasure" && <span className="font-mono text-xs font-semibold tabular-nums" aria-hidden="true">{card.value}</span>}
              <span className="sr-only">{cardName(card)}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

type Expedition = WyprawaView["history"][number];

/** Powód końca wyprawy, z zapisu wyprawy. */
function endText(record: Expedition) {
  if (record.end === "hazard" && record.hazard) return `Drugie ${HAZARD[record.hazard].name}: wyprawa się kończy. Kto został na szlaku, traci zdobycz.`;
  if (record.end === "empty") return "Talia wyczerpana: pozostali wracają razem i dzielą resztki.";
  return "Wszyscy wrócili do obozu. Nikt nic nie traci.";
}

function Trail({ cards }: { cards: Card[] }) {
  return (
    <ol className="flex flex-col gap-1 text-sm">
      {cards.map((card, i) => {
        const Icon = card.kind === "treasure" ? Coins : HAZARD[card.hazard].icon;
        return (
          <li key={i} data-trail={i + 1} className="flex items-center gap-2">
            <span className="w-5 text-right font-mono tabular-nums text-fg-muted">{i + 1}.</span>
            <Icon size={14} aria-hidden="true" />
            {cardName(card)}
          </li>
        );
      })}
    </ol>
  );
}

/** Przycisk „Dalej” albo informacja, na kogo czekamy; widz nie ma nic. Bez hooków, żeby dało się go sprawdzić bez DOM. */
export function NextBar({ view, me, waitingFor, color, nick, onMove }: { view: WyprawaView; me: string; waitingFor: string[]; color: string; nick: (id: string) => string; onMove: (move: WyprawaMove) => void }) {
  if (view.phase !== "summary" || !view.players.includes(me) || waitingFor.length === 0) return null;
  if (!waitingFor.includes(me)) {
    return (
      <StickyBar className="mt-auto">
        <p className="flex min-h-12 w-full items-center justify-center gap-1.5 text-sm font-medium">
          <Check size={16} weight="bold" aria-hidden="true" />
          Czekamy na: {waitingFor.map(nick).join(", ")}…
        </p>
      </StickyBar>
    );
  }
  return (
    <StickyBar className="mt-auto">
      <button type="button" className="btn btn-player w-full" style={{ backgroundColor: color }} onClick={() => onMove(moves(view).next)}>
        Dalej
      </button>
    </StickyBar>
  );
}

/** Odsłona: wiersz na gracza ze zyskiem, stratą i bankiem, powód końca i szlak tej wyprawy. */
function Reveal({ view, record, nick, players }: { view: WyprawaView; record: Expedition; nick: (id: string) => string; players: LobbyPlayer[] }) {
  const rows = [...view.players].sort((a, b) => view.bank[b] - view.bank[a]);
  return (
    <>
      <p className="text-sm">{endText(record)}</p>
      <ul className="flex flex-col gap-2">
        {rows.map((id) => (
          <li key={id} data-player={id} className="flex flex-col gap-0.5 rounded-chip bg-surface px-3 py-2">
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: players.find((p) => p.id === id)?.color }} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{nick(id)}</span>
              <span className="text-sm">
                bank <span className="font-mono font-semibold tabular-nums">{view.bank[id]}</span>
              </span>
            </span>
            {/* Tylko niezerowe zmiany: wiersz bez zmian to sam nick i bank (22-07, X02). */}
            {(record.gain[id] > 0 || record.lost[id] > 0) && (
              <span className="flex gap-x-3 text-xs text-fg-muted">
                {record.gain[id] > 0 && (
                  <span>
                    zdobyte <span className="font-mono tabular-nums">+{record.gain[id]}</span>
                  </span>
                )}
                {record.lost[id] > 0 && (
                  <span>
                    utracone <span className="font-mono tabular-nums">−{record.lost[id]}</span>
                  </span>
                )}
              </span>
            )}
          </li>
        ))}
      </ul>
      {record.discarded > 0 && <p className="text-sm text-fg-muted">Przepadło na szlaku: {record.discarded}.</p>}
      <span className="label">Szlak tej wyprawy</span>
      <Trail cards={record.trail} />
    </>
  );
}

/** Koniec partii: banki i zyski z pięciu wypraw, potem ostatnia wyprawa i wcześniejsze do rozwinięcia. */
function Final({ view, nick, players, places }: { view: WyprawaView; nick: (id: string) => string; players: LobbyPlayer[]; places?: Props["places"] }) {
  const rows = [...view.players].sort((a, b) => view.bank[b] - view.bank[a]);
  const last = view.history[view.history.length - 1];
  const earlier = view.history.slice(0, -1);
  return (
    <>
      <div className="tile p-3">
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="label">
              <th className="text-left font-normal">Gracz</th>
              {view.history.map((record, i) => (
                <th key={i} className={`w-7 text-right font-normal ${record.end === "hazard" ? "text-warning-text" : ""}`} aria-label={`Wyprawa ${i + 1}${record.end === "hazard" ? ", przerwana zagrożeniem" : ""}`}>
                  {i + 1}
                </th>
              ))}
              <th className="w-10 text-right font-normal">Bank</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((id) => (
              <tr key={id} data-player={id} className="min-h-8">
                <td className="py-1 pr-2 wrap-anywhere">
                  <span className="mr-1.5 inline-block size-2.5 rounded-full align-middle" style={{ backgroundColor: players.find((p) => p.id === id)?.color }} aria-hidden="true" />
                  {places ? `${places[id]}. ` : ""}
                  {nick(id)}
                </td>
                {view.history.map((record, i) => (
                  <td key={i} data-expedition={i + 1} className={`py-1 text-right font-mono text-xs tabular-nums ${record.lost[id] > 0 ? "text-warning-text" : "text-fg-muted"}`}>
                    {record.gain[id]}
                  </td>
                ))}
                <td className="py-1 text-right font-mono font-semibold tabular-nums">{view.bank[id]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {view.history.some((record) => record.end === "hazard") && (
          <p className="mt-2 text-xs text-fg-muted">
            <span className="text-warning-text">Kolorem ostrzeżenia</span>: wyprawa przerwana zagrożeniem i zdobycz, która na niej przepadła.
          </p>
        )}
      </div>
      {last && (
        <>
          <span className="label">Wyprawa {view.history.length}: ostatnia</span>
          <Reveal view={view} record={last} nick={nick} players={players} />
        </>
      )}
      {earlier.map((record, i) => (
        <details key={i} className="rounded-chip bg-surface px-3">
          <summary className="flex min-h-12 cursor-pointer items-center text-sm">Wyprawa {i + 1}</summary>
          <div className="flex flex-col gap-2 pb-3">
            <p className="text-sm">{endText(record)}</p>
            <ul className="flex flex-col gap-0.5 text-sm text-fg-muted">
              {view.players.map((id) => (
                <li key={id} data-lost={id}>
                  {nick(id)}: <span className="font-mono tabular-nums">+{record.gain[id]}</span>, <span className="font-mono tabular-nums">-{record.lost[id]}</span>
                </li>
              ))}
            </ul>
            {record.discarded > 0 && <p className="text-sm text-fg-muted">Przepadło na szlaku: {record.discarded}.</p>}
            <Trail cards={record.trail} />
          </div>
        </details>
      ))}
    </>
  );
}

function AfterExpedition({ view, me, nick, players, waitingFor, onMove, places, color, header }: Props & { nick: (id: string) => string; color: string; header: ReactNode }) {
  const record = view.history[view.history.length - 1];
  return (
    <div className="flex flex-1 flex-col gap-3">
      {header}
      {view.phase === "over" ? <Final view={view} nick={nick} players={players} places={places} /> : record && <Reveal view={view} record={record} nick={nick} players={players} />}
      <NextBar view={view} me={me} waitingFor={waitingFor} color={color} nick={nick} onMove={onMove} />
    </div>
  );
}

/**
 * Gracz na szlaku: to, co może stracić. Z łupem duża liczba w kolorze gracza, bez łupu kafel w jednej linii (22-07, X03).
 * Bank i resztki szlaku obok, mniejsze.
 */
function Haul({ view, me, color }: { view: WyprawaView; me: string; color: string }) {
  const carried = view.carried[me];
  const side = (
    <>
      <div className="flex items-baseline gap-2">
        <dt className="text-fg-muted">W banku</dt><dd className="font-mono font-semibold tabular-nums">{view.bank[me]}</dd>
      </div>
      <div className="flex items-baseline gap-2">
        <dt className="text-fg-muted">Resztki szlaku</dt><dd className="font-mono font-semibold tabular-nums">{view.loose}</dd>
      </div>
    </>
  );
  if (carried === 0) {
    return (
      <dl className="tile flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
        <div className="flex items-baseline gap-2">
          <dt className="text-fg-muted">Niesiesz</dt><dd className="font-mono font-semibold tabular-nums">0</dd>
        </div>
        {side}
      </dl>
    );
  }
  // Jeden rząd (22-12): etykieta, duża liczba w moim kolorze i obok bank z resztkami; przy 6 osobach liczniki zagrożeń mieszczą się nad przyciskami.
  return (
    <dl className="tile flex items-center justify-between gap-3 px-4 py-2.5">
      <div className="flex items-center gap-2">
        <dt className="label">Niesiesz</dt>
        <dd className="font-mono text-4xl leading-none font-semibold tabular-nums" style={{ color }}>{carried}</dd>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5 text-sm">{side}</div>
    </dl>
  );
}

export function WyprawaBoard({ view, me, players, waitingFor, onMove, places }: Props) {
  // Zastane po wejściu albo odświeżeniu leży od razu; animuje się tylko to, co stało się przy graczu.
  const { isNew } = useFresh([...view.trail.map((_, i) => `card:${view.expedition}:${i}`), ...(view.last ? [`last:${view.expedition}:${view.last.reveal}`] : [])]);
  const nick = (id: string) => players.find((p) => p.id === id)?.nick ?? "?";
  const color = players.find((p) => p.id === me)?.color ?? "var(--color-fg-muted)";
  const opts = options(view, me, waitingFor);
  const header = <ExpeditionHeader view={view} />;
  if (view.phase !== "decision") return <AfterExpedition view={view} me={me} nick={nick} players={players} waitingFor={waitingFor} onMove={onMove} places={places} color={color} header={header} />;

  const current = view.trail[view.trail.length - 1];
  const stats = opts.seated
    ? [
        { label: "W banku", value: view.bank[me] },
        { label: "Niesiesz", value: view.carried[me] },
        { label: "Resztki szlaku", value: view.loose },
      ]
    : [
        { label: "Na szlaku", value: view.onTrail.length },
        { label: "Resztki szlaku", value: view.loose },
      ];

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        {header}
        <span className="text-sm text-fg-muted">
          Zostało kart: <span className="font-mono tabular-nums">{view.deckLeft}</span>
        </span>
      </div>
      {opts.camp && <p className="text-sm">Jesteś w obozie. Czekasz na koniec wyprawy.</p>}
      {!opts.seated && <p className="text-sm text-fg-muted">Oglądasz wyprawę.</p>}
      {opts.onTrail ? <Haul view={view} me={me} color={color} /> : <Stats items={stats} />}
      <TrailStrip view={view} fresh={isNew(`card:${view.expedition}:${view.trail.length - 1}`)} />
      {current && <CurrentCard card={current} view={view} fresh={isNew(`card:${view.expedition}:${view.trail.length - 1}`)} />}
      <Hazards view={view} />
      <LastResolution view={view} me={me} nick={nick} fresh={!!view.last && isNew(`last:${view.expedition}:${view.last.reveal}`)} />
      <Roster view={view} me={me} players={players} />
      <DecisionControls view={view} me={me} waitingFor={waitingFor} color={color} onMove={onMove} />
    </div>
  );
}

/** Wybór idzie od razu na serwer, więc ekran nie trzyma szkicu. */
export const Wyprawa = WyprawaBoard;
