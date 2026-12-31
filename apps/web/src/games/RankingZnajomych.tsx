import { POLL_ROUNDS, type RankingZnajomychView } from "@kwadrans/games";
import { Check, Crown } from "@phosphor-icons/react";
import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { Confetti } from "../screens/Confetti.tsx";
import { plural } from "../screens/format.ts";
import { calm } from "../screens/motion.ts";
import { VIBRATE } from "../vibrate.ts";
import { Frame, PAUSE_MS, type PollProps, Sealed } from "./Glosowanie.tsx";
import { Spy } from "./PodPrzykrywkaPostac.tsx";

/** Odsłona idzie od najniższego stopnia do pierwszego: rośnie stopień, a chwilę później wskakuje na niego osoba. Przed pierwszym miejscem reflektor szuka zwycięzcy. */
const STEP_MS = 450;
const SEEK_MS = 700;
const HOP_MS = 200;
const LAND_MS = 300;

/** Pierwsza osoba w środku, kolejne na zmianę po lewej i prawej: 2, 1, 3. */
const around = <T,>(sorted: T[]) => sorted.reduce<T[]>((row, item, i) => (i % 2 ? [item, ...row] : [...row, item]), []);

const VOTE_STEPS = ["", "h-14", "h-11", "h-8"];
/** Od czterech osób wszystko jest niższe, żeby wybór, czekanie i odsłona zmieściły się na 360×640 także z pytaniem na trzy linie. */
const TIGHT_STEPS = ["", "h-12", "h-9", "h-7"];
const RESULT_STEPS = ["", "h-18", "h-15", "h-12"];
const TIGHT_RESULT = ["", "h-15", "h-13", "h-11"];

/** Jedna osoba na stopniu: postać, nick, stopień z numerem miejsca. Bez osoby stopień jest pusty. `hop`: postać wskakuje, z `delay` razem ze stopniem w odsłonie. `crown`: korona spada na głowę po wskoczeniu. */
function Step({ place, stage = "h-14", figure, nick, fill, height, hop, crown, delay, children }: { place: number; stage?: string; figure?: ReactNode; nick?: string; fill?: string; height: string; hop?: boolean; crown?: boolean; delay?: number; children?: ReactNode }) {
  const at = (ms: number) => (delay === undefined ? undefined : { animationDelay: `${delay + ms}ms` });
  return (
    <>
      <span className={`relative flex ${stage} w-full items-end justify-center ${hop ? "origin-bottom animate-[rz-hop_0.45s_var(--ease-settle)_both]" : ""}`} style={at(HOP_MS)}>
        {figure}
        {crown && (
          <span className={`absolute inset-x-0 -top-3 flex justify-center text-gold ${delay === undefined ? "" : "animate-[rz-crown_0.4s_var(--ease-settle)_both]"}`} style={at(HOP_MS + LAND_MS)}>
            <Crown size={22} weight="fill" aria-hidden />
          </span>
        )}
      </span>
      <span className={`w-full truncate text-xs font-bold leading-4 ${delay === undefined ? "" : "animate-[row-in_0.22s_var(--ease-settle)_both]"}`} style={at(HOP_MS)}>
        {nick ?? "\u00a0"}
      </span>
      <span
        className={`rz-step flex w-full origin-bottom flex-col items-center justify-center leading-tight ${height} ${delay === undefined ? "" : "animate-[bar-grow_0.6s_var(--ease-settle)_both]"}`}
        style={{ ...(fill && { "--step": fill }), ...at(0) } as CSSProperties}
      >
        <span className="font-mono text-xl font-bold tabular-nums">{place}.</span>
        {children}
      </span>
    </>
  );
}

/** Światło nad kolumną `at` z `of`; zmiana kolumny przesuwa ten sam snop. `seek`: szuka zwycięzcy, wahając się od środka. */
type Light = { at: number; of: number; color: string };

/** Scena: runda i pytanie na zasłonie, pod nią podium w świetle reflektorów. Kurtyna rozsuwa się tylko na początku odsłony (`curtain`), poza tym stoi zebrana po bokach. */
function Stage({ v, ink, small, lights, seek, curtain, children }: { v: RankingZnajomychView; ink: string; small: boolean; lights: Light[]; seek?: boolean; curtain: boolean; children: ReactNode }) {
  return (
    <section className="rz-stage" style={{ "--pc": ink } as CSSProperties}>
      <header className="rz-valance relative z-1 flex flex-col gap-0.5 px-5 pt-2.5 pb-4">
        <p className="label">
          Runda {v.round} z {POLL_ROUNDS}
        </p>
        <h2 className={`text-balance font-extrabold tracking-tight ${v.prompt.length > 46 ? "text-lg leading-tight" : small ? "text-xl leading-tight" : "text-2xl leading-[1.15]"}`}>{v.prompt}</h2>
      </header>
      <div className="relative px-4 pt-2">
        <div className="absolute inset-x-4 -top-3 bottom-0 overflow-hidden" aria-hidden>
          {lights.map((l, i) => (
            <span key={i} className="rz-light" style={{ transform: `translateX(${((l.at + 0.5) / l.of - 0.5) * 100}%)` }}>
              <span key={String(seek)} className={`rz-beam ${seek ? "animate-[rz-seek_0.7s_ease-in-out]" : ""}`} style={{ "--beam": l.color } as CSSProperties} />
            </span>
          ))}
        </div>
        <div className="relative">{children}</div>
        <div key={String(curtain)} className="pointer-events-none absolute inset-x-0 -top-3 bottom-0" aria-hidden>
          <span className={`rz-curtain left-0 origin-left ${curtain ? "animate-[rz-curtain_0.6s_var(--ease-travel)]" : ""}`} />
          <span className={`rz-curtain right-0 origin-right ${curtain ? "animate-[rz-curtain_0.6s_var(--ease-travel)]" : ""}`} />
        </div>
      </div>
    </section>
  );
}

export function RankingZnajomych(props: PollProps & { view: RankingZnajomychView }) {
  const { view: v, me, nick, color, waiting, canMove } = props;
  const [order, setOrder] = useState<string[]>([]);
  // Pokaz tylko dla tych, którzy widzieli głosowanie; po odświeżeniu podium stoi od razu.
  const [live] = useState(() => v.phase === "vote" && !calm());
  const show = live && v.phase === "reveal";
  const result = v.result;
  const tight = v.players.length > 3;
  const paint = (id: string) => color(id) ?? "var(--color-fg-muted)";
  const ink = color(me) ?? "var(--color-fg)";
  const figure = (id: string, className: string, cheer = false) => <Spy shape={v.players.indexOf(id)} side="majority" talk={cheer} color={paint(id)} className={className} />;
  const small = v.prompt.length > 36;

  const placed = result ? [...v.players].sort((a, b) => result.places[a] - result.places[b]) : [];
  const top = placed.filter((id) => result!.places[id] <= 3);
  const rest = placed.slice(top.length);
  const winner = top.filter((id) => result!.places[id] === 1).length === 1 ? top[0] : undefined;
  const levels = [...new Set(top.map((id) => result!.places[id]))].reverse();
  const count = show ? levels.length : 0;
  const start = (level: number) => PAUSE_MS + level * STEP_MS + (level === levels.length - 1 ? SEEK_MS : 0);
  const delay = (place: number) => start(levels.indexOf(place));
  const end = start(levels.length - 1) + HOP_MS + 2 * LAND_MS;
  /** Który stopień właśnie oświetla reflektor; `seek`: szuka pierwszego miejsca, `won`: zwycięzca już stoi. Konfetti czeka na `won`, bo jego kolor zdradziłby wynik. */
  const [spot, setSpot] = useState<{ level: number; seek?: boolean; won?: boolean }>({ level: -1 });
  // Każdy telefon drga tak samo, gdy ktoś staje na stopniu; pierwsze miejsce mocniej.
  useEffect(() => {
    if (!count) return;
    const at = (level: number) => PAUSE_MS + level * STEP_MS + (level === count - 1 ? SEEK_MS : 0);
    const timers = Array.from({ length: count }, (_, i) => [
      setTimeout(() => setSpot({ level: i }), at(i)),
      setTimeout(() => {
        const last = i === count - 1;
        if (last) navigator.vibrate?.(VIBRATE.line);
        else navigator.vibrate?.(VIBRATE.place);
        if (last) setSpot({ level: i, won: true });
      }, at(i) + HOP_MS + LAND_MS),
    ]).flat();
    timers.push(setTimeout(() => setSpot({ level: -1, seek: true }), at(count - 1) - SEEK_MS));
    return () => timers.forEach(clearTimeout);
  }, [count]);

  /** Moje podium: przy wyborze stopnie są przyciskami, po oddaniu tylko je widać. */
  const mine = (picks: string[], remove?: (id: string) => void) => (
    <Stage
      v={v}
      ink={ink}
      small={small}
      curtain={false}
      lights={picks.length < 3 ? (remove ? [{ at: [1, 0, 2][picks.length], of: 3, color: ink }] : []) : [{ at: 1, of: 3, color: ink }]}
    >
      <ol className="flex items-end justify-center gap-2" aria-label="Twoje podium">
        {[2, 1, 3].map((place) => {
          const id = picks[place - 1];
          const next = remove && place === picks.length + 1;
          const step = (
            <Step
              key={id ?? "puste"}
              place={place}
              stage={tight ? "h-12" : undefined}
              figure={id && figure(id, tight ? "size-12" : "size-14", place === 1)}
              nick={id && nick(id)}
              hop={!!id && !!remove}
              fill={id || next ? `color-mix(in srgb, ${ink} ${next ? 38 : 24}%, var(--color-raised))` : undefined}
              height={(tight ? TIGHT_STEPS : VOTE_STEPS)[place]}
            />
          );
          return (
            <li key={place} data-step={id && place} data-who={id} className="min-w-0 flex-1" style={{ color: id || next ? undefined : "var(--color-fg-subtle)" }}>
              {id && remove ? (
                <button type="button" className="press flex w-full flex-col items-center" aria-label={`${nick(id)}, ${place}. miejsce, usuń z podium`} onClick={() => remove(id)}>
                  {step}
                </button>
              ) : (
                <div className="flex flex-col items-center">{step}</div>
              )}
            </li>
          );
        })}
      </ol>
    </Stage>
  );

  /** Mój typ przy osobie: ptaszek, gdy miejsce się zgadza. */
  const guess = (id: string) => {
    const place = (v.mine?.indexOf(id) ?? -1) + 1;
    if (!place) return null;
    const hit = place === result!.places[id];
    return (
      <span className="flex items-center justify-center gap-0.5 whitespace-nowrap text-xs font-semibold" style={{ color: hit ? undefined : "var(--color-fg-muted)" }}>
        {hit && <Check size={14} weight="bold" aria-label="trafione" />}
        {`typ ${place}.`}
      </span>
    );
  };

  let body: ReactNode;
  if (v.phase === "vote" && waiting.includes(me)) {
    const toggle = (id: string) => {
      navigator.vibrate?.(VIBRATE.hop);
      setOrder(order.includes(id) ? order.filter((p) => p !== id) : [...order.slice(0, 2), id]);
    };
    body = (
      <>
        {mine(order, toggle)}
        <div className="flex flex-wrap justify-center gap-2">
          {v.players.map((id) => {
            const place = order.indexOf(id) + 1;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={!!place}
                onClick={() => toggle(id)}
                className="press relative flex w-[calc((100%-16px)/3)] flex-col items-center rounded-chip border-2 border-transparent bg-surface px-1 pt-1 pb-0.5"
                style={place ? { borderColor: ink } : undefined}
              >
                {figure(id, `${tight ? "size-9" : "size-12"} transition-opacity duration-200 ${place ? "opacity-15" : ""}`)}
                <span className="w-full truncate text-sm font-semibold">{nick(id)}</span>
                {!!place && (
                  <span className="absolute top-1 right-1 grid size-6 place-items-center rounded-full font-mono text-sm font-bold text-bg tabular-nums" style={{ backgroundColor: ink }}>
                    {place}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </>
    );
  } else if (v.phase === "vote") {
    body = (
      <>
        {mine(v.mine ?? [])}
        <Sealed {...props} players={v.players} size={tight ? "size-10" : undefined} />
      </>
    );
  } else if (result) {
    const wide = top.length <= 3;
    const columns = around(top);
    const lit = show && spot.level < 0 ? [] : top.filter((id) => result.places[id] === (show ? levels[spot.level] : 1));
    const lights = lit.map((id) => ({ at: columns.indexOf(id), of: columns.length, color: paint(id) }));
    const late = show ? { className: "animate-[row-in_0.22s_var(--ease-settle)_both]", style: { animationDelay: `${end}ms` } } : { className: "", style: undefined };
    body = (
      <>
        <Stage v={v} ink={ink} small={small} seek={spot.seek} curtain={show} lights={spot.seek ? [{ at: 0, of: 1, color: "var(--color-fg)" }] : lights}>
          <ol className={`flex items-end justify-center ${wide ? "gap-2" : "gap-1"}`} aria-label="Podium stołu">
            {columns.map((id) => {
              const place = result.places[id];
              const votes = result.totals[id];
              return (
                <li key={id} data-step={place} data-who={id} className="relative flex min-w-0 flex-1 flex-col items-center">
                  <Step
                    place={place}
                    stage={tight ? "h-12" : undefined}
                    figure={figure(id, tight ? "size-12" : "size-14", place === 1)}
                    nick={nick(id)}
                    fill={`color-mix(in srgb, ${paint(id)} ${place === 1 ? 50 : 24}%, var(--color-raised))`}
                    height={(tight ? TIGHT_RESULT : RESULT_STEPS)[place]}
                    hop={show}
                    crown={place === 1}
                    delay={show ? delay(place) : undefined}
                  >
                    <span className="text-xs">{wide ? plural(votes, "głos", "głosy", "głosów") : `${votes} gł.`}</span>
                  </Step>
                  {show && spot.won && winner === id && <Confetti color={paint(id)} spread={0.85} />}
                </li>
              );
            })}
          </ol>
        </Stage>
        {v.mine && (
          <div className={`flex ${wide ? "gap-2" : "gap-1"} px-4 ${late.className}`} style={late.style}>
            {columns.map((id) => (
              <span key={id} className="min-h-4 min-w-0 flex-1">
                {guess(id)}
              </span>
            ))}
          </div>
        )}
        {rest.length > 0 && (
          <ul className={`flex justify-center gap-2 ${late.className}`} style={late.style}>
            {rest.map((id) => (
              <li key={id} className="flex min-w-0 max-w-28 flex-1 flex-col items-center text-xs">
                {figure(id, "size-8")}
                <span className="w-full truncate font-semibold">
                  {result.places[id]}. {nick(id)}
                </span>
                <span className="flex gap-1 whitespace-nowrap text-fg-muted">
                  {plural(result.totals[id], "głos", "głosy", "głosów")}
                  {v.mine?.includes(id) && <> · {guess(id)}</>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {v.mine && (
          <p className={`font-bold ${late.className}`} style={late.style}>
            {v.earned === 3 ? "Całe podium trafione · +3 pkt" : v.earned ? `Trafione miejsca: ${v.earned} · +${v.earned} pkt` : "Żadne miejsce się nie zgadza"}
          </p>
        )}
      </>
    );
  } else {
    body = (
      <>
        {mine([])}
        <p className="font-bold">Za mało głosów, by ułożyć podium</p>
        <p className="text-sm text-fg-muted">Potrzebne są co najmniej dwa typy.</p>
      </>
    );
  }
  // Po odsłonie wszystkie telefony barwią się kolorem samodzielnego zwycięzcy, a jego własny świeci najmocniej. Wynik jest jawny, więc niczego to nie zdradza.
  const first = v.phase === "reveal" && result?.places[me] === 1;
  const flood = first ? ink : v.phase === "reveal" && winner ? paint(winner) : null;
  return (
    <>
      {flood && (
        <div className={`bf-flood ${show ? "bf-flood-in" : ""}`} style={{ backgroundColor: `color-mix(in srgb, ${flood} ${first ? 30 : 14}%, var(--color-bg))`, ...(show && { animationDelay: `${end - 2 * LAND_MS}ms`, animationFillMode: "backwards" }) }} aria-hidden />
      )}
      <Frame {...props} bare submit={order.length === 3 ? { order } : null} todo={canMove && order.length < 3 ? `Wybierz ${order.length + 1}. miejsce` : undefined}>
        {body}
      </Frame>
    </>
  );
}
