import { ArrowUpRight, HandSwipeRight } from "@phosphor-icons/react";
import {
  initials, KAPSLE_CAP_RADIUS, KAPSLE_GAP_DEGREES, KAPSLE_GOALS, KAPSLE_MAX_POWER, KAPSLE_RINGS, KAPSLE_TABLE_RADIUS,
  kapsleGapAngles, kapslePointsIn, kapsleShotFromDrag,
  type KapsleLayout, type KapsleMove, type KapslePoint, type KapsleReplay, type KapsleShot, type KapsleView, type LobbyPlayer,
} from "@kwadrans/games";
import { type CSSProperties, type PointerEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createMomentStore } from "../moments.ts";
import { Moment, RoundTable, StickyBar, TrayNote, WaitingNote } from "../screens/ui.tsx";
import { useHarm } from "../vibrate.ts";
import { impacts, jolts, knockedOut, LEAD_MS, showMs, strongestFor, travelMs } from "./kapsleShow.ts";

interface Props {
  view: KapsleView;
  me: string;
  players: LobbyPlayer[];
  waitingFor: string[];
  dropped?: boolean;
  onMove: (move: KapsleMove) => void;
  /** Powtórka trwa: nagłówek trzyma jeszcze punkty sprzed rundy. */
  onReplay?: (playing: boolean) => void;
  /** Po powtórce, w której ktoś wypadł. */
  onKnockout?: () => void;
}

type Pointer = PointerEvent<SVGSVGElement>;
export type Drag = { id: number; x: number; y: number; side: number };

/** Wspólne z Minigolfem (`shotFrom`). Przechwycony palec może wyjść poza stół. Koniec gestu zapisuje tylko lokalny wybór. */
export function aimHandlers(drag: { current: Drag | null }, change: (shot: KapsleShot | null, commit: boolean) => void, shotFrom = kapsleShotFromDrag) {
  function update(e: Pointer, end: boolean) {
    const start = drag.current;
    if (!start || start.id !== e.pointerId) return;
    const shot = shotFrom(e.clientX - start.x, e.clientY - start.y, start.side);
    if (end) drag.current = null;
    change(shot, end && shot !== null);
  }
  function cancel(e: Pointer) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    change(null, false);
  }
  return {
    onPointerDown(e: Pointer) {
      if (drag.current || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, side: e.currentTarget.getBoundingClientRect().width };
    },
    onPointerMove: (e: Pointer) => update(e, false),
    onPointerUp: (e: Pointer) => update(e, true),
    onPointerCancel: cancel,
    onLostPointerCapture: cancel,
  };
}

const R = KAPSLE_TABLE_RADIUS;
const CAP = KAPSLE_CAP_RADIUS;
const EDGE = R + 6;
/** Drgnięcie stołu, około 2,5 px na telefonie, i droga kapsla za lukę, w jednostkach stołu. */
const JOLT = 1.6;
const FLY = 16;
const rad = (angle: number) => angle * Math.PI / 180;
const polar = (a: number, r: number) => [Math.cos(rad(a)) * r, Math.sin(rad(a)) * r];

export const LAYOUT_NAMES: Record<KapsleLayout["id"], string> = { tarcza: "Tarcza", pierscien: "Pierścień", wyspy: "Wyspy" };
const OPACITY: Record<number, number> = { 5: 1, 3: 0.19, 2: 0.1, 1: 0.06 };
/** Podpisy pól: odległość od środka układu w poziomie, po obu stronach. */
const LABELS: Record<KapsleLayout["id"], [points: number, at: number][]> = {
  tarcza: [[5, 0], [3, 19], [2, 35], [1, 52.5]],
  pierscien: [[1, 0], [5, 29], [3, 37], [2, 46], [1, 56]],
  wyspy: [[5, 0], [3, 17.5]],
};

/** Pola punktowane. Te same w dużym stole i w miniaturze następnej rundy, tam bez podpisów. */
function Fields({ layout, labels = true }: { layout: KapsleLayout; labels?: boolean }) {
  return layout.centers.map((at) => (
    <g key={String(at)} data-field={layout.id} transform={`translate(${at})`}>
      {KAPSLE_GOALS[layout.id].toReversed().map(({ inner = 0, radius, points }) => (
        <g key={points} className="stroke-accent" fill="none">
          <circle r={(inner + radius) / 2} strokeWidth={radius - inner} strokeOpacity={OPACITY[points]} />
          <circle r={radius} strokeOpacity="0.55" strokeWidth="0.65" />
          {inner > 0 && <circle r={inner} strokeOpacity="0.55" strokeWidth="0.65" />}
        </g>
      ))}
      {labels && (
        <g textAnchor="middle" dominantBaseline="central" className="font-mono font-semibold tabular-nums">
          {LABELS[layout.id].map(([points, x]) => (x ? [-x, x] : [0]).map((side) => (
            <text key={side} x={side} fontSize={points === 5 ? 10 : 8} className={points === 5 ? "fill-accent-ink" : "fill-fg"}>{points}</text>
          )))}
        </g>
      )}
    </g>
  ));
}

/** Miniatura w rogu, poza stołem: róg kwadratu jest zawsze wolny. */
function NextFields({ layout }: { layout: KapsleLayout }) {
  return (
    <g data-next={layout.id} role="img" aria-label={`Następna runda: ${LAYOUT_NAMES[layout.id]}`} transform="translate(90 -84)">
      <text y="-17.5" fontSize="7.5" textAnchor="middle" className="fill-fg-muted">Potem</text>
      <circle r="14" className="fill-surface stroke-line-2" strokeWidth="0.8" />
      <g transform="scale(0.14)"><Fields layout={layout} labels={false} /></g>
    </g>
  );
}

function Target({ n, layout, fresh }: { n: number; layout: KapsleLayout; fresh: boolean }) {
  const half = KAPSLE_GAP_DEGREES / 2;
  const span = 360 / n - 2 * half;
  const rail = R + 1.5;
  return (
    <g aria-hidden="true">
      <circle r={R} className="fill-surface" />
      {kapsleGapAngles(n).map((angle) => (
        <g key={angle} data-gap={angle} transform={`rotate(${angle})`}>
          <path d={`M${polar(half, rail)} A${rail} ${rail} 0 0 1 ${polar(half + span, rail)}`}
            fill="none" strokeWidth="3" className="stroke-fg-muted" />
          <path d={`M${polar(half, R - 2)} A${R - 2} ${R - 2} 0 0 1 ${polar(half + span, R - 2)}`}
            fill="none" strokeWidth="1" className="stroke-line-2" />
          <path d="M96 -4 L100 0 L96 4 M101 -4 L105 0 L101 4" fill="none" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="stroke-fg-muted" />
        </g>
      ))}
      <circle r="89" className="stroke-line-2" fill="none" strokeWidth="2" strokeDasharray="0.8 4.2" pathLength="560" />
      <g className={fresh ? "animate-[stone-pop_0.35s_ease-out]" : undefined}><Fields layout={layout} /></g>
    </g>
  );
}

function Arrow({ shot, at, color }: { shot: KapsleShot; at: KapslePoint; color: string }) {
  const [dx, dy] = polar(shot.angle, 1);
  // Długość pokazuje siłę, bez przewidywania toru. Grot zostaje widoczny także przy strzale za siebie.
  const forward = at[0] * dx + at[1] * dy;
  const edge = Math.sqrt((EDGE - 2) ** 2 - (at[0] * dy - at[1] * dx) ** 2) - forward;
  const end = Math.min(edge, 17 + 65 * shot.power / KAPSLE_MAX_POWER);
  return (
    <g data-arrow="" transform={`translate(${at}) rotate(${shot.angle})`} stroke={color} fill={color} strokeLinejoin="round">
      <path d={`M${CAP + 4} 0 H${end - 5}`} strokeWidth="2.2" strokeLinecap="round" />
      <path d={`M${end} 0 l-7 -4 1 4 -1 4 Z`} />
    </g>
  );
}

function Cap({ label, mine, color, nick }: { label: string; mine: boolean; color: string; nick: string }) {
  return (
    <g data-cap={nick} data-own={mine || undefined} role="img" aria-label={mine ? `${nick} (ty)` : nick}>
      {mine && <circle r={CAP + 2.5} fill="none" className="stroke-fg" strokeWidth="1.2" />}
      <circle r={CAP} className="stroke-bg" strokeWidth="1.5" fill={color} />
      <circle r={CAP - 0.4} fill="none" stroke={color} strokeWidth="1.3" strokeDasharray="1 1" pathLength="36" />
      <text className="fill-bg font-extrabold" fontSize={label.length > 1 ? 6 : 8} textAnchor="middle" dominantBaseline="central">{label}</text>
    </g>
  );
}

/** `jolts`: drgnięcia całego stołu. Osobna warstwa na każde, więc bliskie w czasie się składają zamiast przerywać. */
function Board({ n, layout, next, fresh = false, handlers, jolts = [], children }: { n: number; layout: KapsleLayout; next: KapsleLayout | null; fresh?: boolean; handlers?: ReturnType<typeof aimHandlers>; jolts?: CSSProperties[]; children: ReactNode }) {
  return (
    <svg viewBox={`-${EDGE} -${EDGE} ${EDGE * 2} ${EDGE * 2}`} aria-label="Stół do gry w kapsle"
      className={`mx-auto block aspect-square w-full max-w-[var(--board-limit)] select-none ${handlers ? "touch-none cursor-crosshair" : ""}`} {...handlers}>
      <g className={jolts[0] && "kapsle-jolt"} style={jolts[0]}>
        <g className={jolts[1] && "kapsle-jolt"} style={jolts[1]}>
          <Target n={n} layout={layout} fresh={fresh} />
          {children}
        </g>
      </g>
      {next && <NextFields layout={next} />}
    </svg>
  );
}

function Round({ round, count }: { round: number; count: number }) {
  return <span className="label">Runda <span className="font-mono tabular-nums">{round}/{count}</span></span>;
}

function Aim({ view, me, waitingFor, dropped, onMove, seats, fresh }: Props & { seats: Seats; fresh: boolean }) {
  // Cudze zatwierdzenie gasi `fresh`, a nowe pola mają pojawić się raz.
  const [appear] = useState(fresh);
  const [draft, setDraft] = useState<KapsleShot | null>(null);
  const [preview, setPreview] = useState<KapsleShot | null>(null);
  const drag = useRef<Drag | null>(null);
  const mine = seats.findIndex((s) => s.id === me);
  const color = seats[mine]?.color;
  const active = mine >= 0 && waitingFor.includes(me) && !dropped && !view.myShot;
  const shot = view.myShot ?? (active ? preview ?? draft : null);
  const { positions } = view;
  const here = mine >= 0 ? kapslePointsIn(view.layout, positions[mine]) : 0;
  const stamp = { nonce: view.nonce, round: view.round };
  const handlers = aimHandlers(drag, (value, commit) => {
    setPreview(commit ? null : value);
    if (commit) setDraft(value);
  });
  useEffect(() => {
    if (!active) {
      drag.current = null;
      setPreview(null);
    }
  }, [active]);
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <Round round={view.round} count={view.count} />
        {mine >= 0 && (
          <div className="flex items-center gap-2 text-sm text-fg-muted">
            Siła
            <div className="h-2 w-20 overflow-hidden rounded-full bg-line" aria-hidden>
              <div className="h-full rounded-full" style={{ width: `${shot?.power ?? 0}%`, backgroundColor: color }} />
            </div>
            <b className="w-8 text-right font-mono tabular-nums text-fg">{shot?.power ?? 0}</b>
          </div>
        )}
      </div>
      <Board n={seats.length} layout={view.layout} next={view.next} fresh={appear} handlers={active ? handlers : undefined}>
        {shot && mine >= 0 && <Arrow at={positions[mine]} shot={shot} color={color} />}
        {seats.map((s, i) => <g key={s.id} transform={`translate(${positions[i]})`}><Cap {...s} mine={i === mine} /></g>)}
      </Board>
      {active && (
        <p className="flex items-center justify-center gap-2 text-center text-sm text-fg-muted">
          <HandSwipeRight size={20} aria-hidden />
          {shot ? "Możesz jeszcze poprawić strzał." : `${LAYOUT_NAMES[view.layout.id]}: przeciągnij i celuj.${here ? ` Stoisz na ${here} pkt.` : ""}`}
        </p>
      )}
      <StickyBar className="mt-auto">
        {active ? (
          <div className="flex w-full gap-2">
            <button type="button" className="btn btn-ghost flex-1" disabled={!!preview} onClick={() => !drag.current && onMove({ type: "stay", ...stamp })}>
              Zostań
            </button>
            <button type="button" className="btn btn-player flex-[2]" style={{ backgroundColor: color }} disabled={!draft || !!preview}
              onClick={() => draft && !drag.current && onMove({ type: "shoot", ...stamp, ...draft })}>
              <ArrowUpRight size={20} weight="bold" aria-hidden /> Strzel
            </button>
          </div>
        ) : <TrayNote>{mine < 0 ? "Gracze celują" : dropped ? "Czekamy na połączenie" : view.myShot ? "Strzał zatwierdzony" : "Zostajesz na miejscu"}</TrayNote>}
      </StickyBar>
    </>
  );
}

function seatLabels(view: KapsleView, players: LobbyPlayer[]) {
  const seats = view.players.map((id) => players.find((p) => p.id === id));
  const labels = initials(seats.map((s) => s?.nick ?? "?"));
  return view.players.map((id, i) => ({ id, label: labels[i], nick: seats[i]?.nick ?? "?", color: seats[i]?.color ?? "var(--color-fg-muted)" }));
}

type Seats = ReturnType<typeof seatLabels>;

/** CSS linear() łączy próbki po osi w czasie serwera. Wspólna skala zachowuje chwile zderzeń i wyjść. */
export function track(replay: KapsleReplay, i: number, axis: 0 | 1) {
  const exit = replay.exits[i];
  const stops: string[] = [];
  for (const { t, at } of replay.frames) {
    const point = at[i];
    if (!point) break;
    stops.push(`${point[axis] / R} ${100 * t / replay.seconds}%`);
  }
  if (exit) stops.push(`${exit.at[axis] / R} ${100 * exit.t / replay.seconds}%`);
  return `linear(${stops.join(",")})`;
}

/** Zmienne CSS i opóźnienie: cały pokaz gra ze wspólnego zegara animacji. */
const timed = (ms: number, vars: Record<string, string | number> = {}) => ({ animationDelay: `${ms}ms`, ...vars }) as CSSProperties;

function Reveal({ view, me, seats, waitingFor, onMove, onReplay, onKnockout, dropped, fresh, replay }: Props & { seats: Seats; fresh: boolean; replay: KapsleReplay }) {
  const mine = seats.find((s) => s.id === me);
  const seat = seats.findIndex((s) => s.id === me);
  // Nowa wiadomość z gotowością ma nowy obiekt replay, a `fresh` gaśnie. Pokaz ustalamy raz na odsłonę.
  const [show] = useState(() => {
    const hits = impacts(replay);
    return { replay, fresh, hits, jolts: jolts(replay, hits), harmed: seat >= 0 && knockedOut(replay, hits, seat) };
  });
  const [playing, setPlaying] = useState(() => fresh && replay.seconds > 0 && !dropped &&
    typeof CSS !== "undefined" && CSS.supports("animation-timing-function", "linear(0, 1)") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches && !document.hidden);
  // Ruch zostaje na ekranie także po dojechaniu, żeby ostatnie uderzenie i wylot wybrzmiały. „Pomiń” od razu stawia koniec.
  const [animated, setAnimated] = useState(playing);
  const [elapsed, setElapsed] = useState(0);
  const [moments] = useState(createMomentStore);
  // Przed malowaniem, żeby nowy wynik nie mignął w nagłówku na pierwszej klatce.
  useLayoutEffect(() => {
    onReplay?.(playing);
    return () => onReplay?.(false);
  }, [playing]);
  useEffect(() => {
    if (!playing && show.fresh && show.replay.exits.some(Boolean)) onKnockout?.();
  }, [playing]);
  const finish = () => {
    setPlaying(false);
    setAnimated(false);
  };

  useEffect(() => {
    if (!playing) return;
    if (dropped) return finish();
    const timers = [setTimeout(() => setPlaying(false), showMs(show.replay, show.replay.seconds))];
    show.replay.exits.forEach((exit, i) => {
      if (exit) timers.push(setTimeout(() => {
        setElapsed((t) => Math.max(t, exit.t));
        moments.show({ text: i === seat ? "Wypadasz" : `${seats[i].nick} wypada`, playerId: seats[i].id });
      }, showMs(show.replay, exit.t)));
    });
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    motion.addEventListener("change", finish);
    document.addEventListener("visibilitychange", finish);
    return () => {
      timers.forEach(clearTimeout);
      motion.removeEventListener("change", finish);
      document.removeEventListener("visibilitychange", finish);
    };
  }, [playing, dropped, show]);

  // Wibracja raz, gdy na ekranie widać moje wypadnięcie. Klucz przychodzi po zamontowaniu, bo zastany by nie wibrował.
  const [harm, setHarm] = useState<string | null>(null);
  const out = show.fresh && show.harmed && (!playing || elapsed >= replay.exits[seat]!.t);
  useEffect(() => {
    if (out) setHarm("out");
  }, [out]);
  useHarm(harm);

  const last = replay.frames.at(-1)!;
  const gains = view.rounds.at(-1)!;
  const returns = seat >= 0 && view.round < view.count && !!replay.exits[seat];
  return (
    <>
      {animated && <Moment store={moments} color={(id) => seats.find((s) => s.id === id)?.color} />}
      <div className="flex items-center justify-between gap-3">
        <Round round={view.round} count={view.count} />
        <span className="text-sm text-fg-muted">{playing ? "Powtórka" : returns ? "Wracasz na start" : "Punkty za rundę"}</span>
      </div>
      <Board n={seats.length} layout={view.layout} next={view.next} jolts={animated ? show.jolts.map((j) => timed(showMs(replay, j.t), { "--jolt-x": `${j.dx * JOLT}px`, "--jolt-y": `${j.dy * JOLT}px` })) : []}>
        {animated && seats.map((s, i) => {
          const shot = replay.shots[s.id];
          return shot && <g key={s.id} className="kapsle-aim"><Arrow at={replay.frames[0].at[i]!} shot={shot} color={s.color} /></g>;
        })}
        {seats.map((s, i) => {
          const exit = replay.exits[i];
          const cap = <Cap {...s} mine={s.id === me} />;
          if (exit && (!playing || elapsed >= exit.t)) {
            const [x, y] = exit.at.map((v) => `${v / R * FLY}px`);
            return (
              <g key={i} transform={`translate(${exit.at})`}>
                <g role="img" aria-label={`Poza stołem, ${s.nick}`}>
                  <circle r={CAP} className="fill-bg" stroke={s.color} />
                  <path d="M-2.5 -2.5 L2.5 2.5 M-2.5 2.5 L2.5 -2.5" stroke={s.color} strokeWidth="1.6" strokeLinecap="round" />
                </g>
                {animated && <g className="kapsle-out" style={{ "--out-x": x, "--out-y": y } as CSSProperties} aria-hidden="true">{cap}</g>}
              </g>
            );
          }
          if (!animated) return <g key={i} transform={`translate(${last.at[i]})`}>{cap}</g>;
          const style = {
            "--lead": `${LEAD_MS}ms`, "--travel": `${travelMs(replay)}ms`, "--track-x": track(replay, i, 0), "--track-y": track(replay, i, 1),
          } as CSSProperties;
          const hit = strongestFor(show.hits, i);
          return (
            <g key={i} className="kapsle-x" style={style}>
              <g className="kapsle-y">
                {hit ? (
                  <g transform={`rotate(${hit.angle})`}>
                    <g className="kapsle-squash" style={timed(showMs(replay, hit.t))}><g transform={`rotate(${-hit.angle})`}>{cap}</g></g>
                  </g>
                ) : cap}
              </g>
            </g>
          );
        })}
        {animated && show.hits.map((hit, i) => (
          <g key={i} transform={`translate(${hit.at})`} aria-hidden="true">
            <circle r={6 + 8 * Math.min(1, hit.speed / 150)} fill="none" strokeWidth="2" className="kapsle-hit stroke-fg" style={timed(showMs(replay, hit.t))} />
          </g>
        ))}
        {!playing && show.fresh && seats.map((s, i) => {
          const best = gains[s.id] === KAPSLE_RINGS[0].points;
          return gains[s.id] > 0 && last.at[i] && (
            <g key={s.id} transform={`translate(${last.at[i]})`} aria-hidden="true">
              {best && animated && <circle r="18" fill="none" strokeWidth="2.5" stroke={s.color} className="kapsle-hit" />}
              <text y={-CAP - 5} fontSize={best ? 15 : 10} textAnchor="middle" strokeWidth="3" paintOrder="stroke" strokeLinejoin="round"
                className="animate-[float-up_1.6s_ease-out_forwards] fill-fg stroke-bg font-mono font-extrabold tabular-nums">+{gains[s.id]}</text>
            </g>
          );
        })}
      </Board>
      <div className="flex min-h-6 items-center justify-center gap-1" aria-live="polite">
        {!playing && seats.map((s, i) => (
          <span key={s.id} role="img" data-gain={gains[s.id]} title={s.nick}
            aria-label={`${s.nick}, ${gains[s.id]} pkt${replay.exits[i] ? ", poza stołem" : ""}`}
            className="flex min-w-0 items-center gap-1 px-0.5">
            <b className="flex size-5.5 items-center justify-center rounded-full text-xs text-bg" style={{ backgroundColor: s.color }}>{s.label}</b>
            <span className="font-mono text-xs font-semibold tabular-nums">{gains[s.id] ? `+${gains[s.id]}` : "0"}</span>
          </span>
        ))}
      </div>
      <StickyBar className="mt-auto">
        {playing ? (
          <button key="skip" type="button" className="btn btn-ghost w-full" onClick={finish}>Pomiń powtórkę</button>
        ) : dropped ? <TrayNote>Czekamy na połączenie</TrayNote> : !mine ? <TrayNote>Oglądasz odsłonę</TrayNote> : !waitingFor.includes(me) ? (
          <WaitingNote nicks={seats.filter((s) => waitingFor.includes(s.id)).map((s) => s.nick)} />
        ) : (
          <button key="next" type="button" className="btn btn-player w-full" style={{ backgroundColor: mine.color }}
            onClick={() => onMove({ type: "next", nonce: view.nonce, round: view.round })}>
            {view.round === view.count ? "Wyniki" : "Dalej"}
          </button>
        )}
      </StickyBar>
    </>
  );
}

export function Kapsle(props: Props) {
  const { view, me, players, dropped } = props;
  const key = `${view.nonce}:${view.round}:${view.phase}`;
  const seats = seatLabels(view, players);
  const previous = useRef<string | null>(null);
  const fresh = previous.current === (view.phase === "aim" ? `${view.nonce}:${view.round - 1}:reveal` : `${view.nonce}:${view.round}:aim`);
  useEffect(() => {
    previous.current = dropped ? null : key;
  }, [key, dropped]);

  if (view.phase === "over") {
    const rows = seats.toSorted((a, b) => view.score[b.id] - view.score[a.id]).map((s) => ({
      ...s, me: s.id === me, errors: view.rounds.map((points) => points[s.id]),
    }));
    return (
      <RoundTable heads={view.rounds.map((_, i) => i + 1)} rows={rows} perfect={0} close={0} unit="pkt" format={String} best={false}
        tone={(points, i) => ({ className: points ? "text-fg" : "text-fg-muted", label: `Runda ${i + 1}, ${points} pkt` })}
        caption="Punkty w każdej rundzie" />
    );
  }
  // Obserwator ma w nagłówku dodatkowy wiersz. Rozmiar stołu pozostaje stały w obu fazach.
  const boardLimit = view.players.includes(me) ? "calc(var(--view-h) * 0.51)" : "calc(var(--view-h) * 0.46)";
  return (
    <div className="flex flex-1 flex-col gap-2.5" style={{ "--board-limit": boardLimit } as CSSProperties}>
      {view.phase === "aim" && <Aim key={key} {...props} seats={seats} fresh={fresh} />}
      {view.phase === "reveal" && view.replay && <Reveal key={key} {...props} seats={seats} fresh={fresh} replay={view.replay} />}
    </div>
  );
}
