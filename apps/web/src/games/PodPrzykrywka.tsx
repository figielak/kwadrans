import { type LobbyPlayer, POD_PRZYKRYWKA_GUESS_MAX, POD_PRZYKRYWKA_ROUNDS, type PodPrzykrywkaRole, type PodPrzykrywkaView as View } from "@kwadrans/games";
import { Check, Fingerprint, SignOut } from "@phosphor-icons/react";
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useState } from "react";
import { useAwake } from "../screens/awake.ts";
import { plural } from "../screens/format.ts";
import { calm } from "../screens/motion.ts";
import { looksOf } from "../screens/Bust.tsx";
import { StickyBar, TrayNote, useKeyboardOpen } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { Clock, Sealed, usePeek } from "./Mafia.tsx";
import { nameSize } from "./MafiaTown.tsx";
import { Spy } from "./PodPrzykrywkaPostac.tsx";

const SIDES: Record<PodPrzykrywkaRole, { one: string; many: string }> = {
  majority: { one: "większość", many: "Większość" },
  agent: { one: "agent", many: "Agenci" },
  blank: { one: "Pusty", many: "Pusty" },
};
const NO_COLOR = "var(--color-fg-subtle)";
/** Tyle trwa odsłona wyniku: słowa, potem role od dołu, agenci na końcu i na samej górze. */
const SUMMARY_MS = 1600;

interface Props {
  view: View;
  me: string;
  /** Razem z osobami, które wyszły: dalej można na nie głosować. */
  players: LobbyPlayer[];
  canMove: boolean;
  /** Czas fazy: w rozmowie stoi wielki na środku stołu. */
  clock: { msLeft: number | null };
  onMove: (move: object) => void;
}

export function PodPrzykrywka({ view: v, me, players, canMove, clock, onMove }: Props) {
  const nick = (id: string) => players.find((p) => p.id === id)?.nick ?? "Gracz";
  const send = (type: string, extra = {}) => {
    navigator.vibrate?.(VIBRATE.ready);
    onMove({ type, ...extra, nonce: v.nonce, rev: v.rev });
  };
  const primary = { backgroundColor: players.find((p) => p.id === me)?.color };
  // Wybór dotyczy jednej fazy; po potwierdzeniu znika z ekranu, żeby sąsiad nic nie zobaczył.
  const [choice, setChoice] = useState<{ rev: number; id: string } | null>(null);
  const chosen = canMove && choice?.rev === v.rev ? choice.id : null;
  const peek = usePeek();
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (peek.open) setSeen(true);
  }, [peek.open]);
  // Nowa faza może zabrać przycisk spod palca, a wtedy puszczenie nie zakryłoby słowa.
  useLayoutEffect(peek.close, [v.phase]);
  useAwake(v.phase !== "over");
  // Zdjęcie okularów widać raz; po odświeżeniu w trakcie werdyktu wszystko już stoi.
  const [firstRev] = useState(v.rev);
  const seated = v.word !== undefined;
  const alive = v.alive.includes(me);
  const lookOf = looksOf(players);
  const person = (id: string) => ({ color: players.find((p) => p.id === id)?.color ?? NO_COLOR, look: lookOf(id) });

  if (v.phase === "over") return <History v={v} nick={nick} />;

  if (v.phase === "deal") {
    return (
      <>
        <Heading v={v} nick={nick} />
        {seated ? (
          <button type="button" className="relative mx-auto my-auto h-64 w-full max-w-72 touch-none overflow-hidden rounded-tile border-2 border-line-2 bg-raised select-none" aria-label="Przytrzymaj, żeby zobaczyć swoje słowo" {...peek.props}>
            {peek.open ? <Word word={v.word!} role={v.role} className="absolute inset-x-0 top-0 p-5" /> : (
              <>
                <span className="absolute inset-x-0 top-5 px-6 text-lg leading-snug font-bold">Osłoń kartę dłonią i przytrzymaj</span>
                <Spy {...person(me)} className="absolute inset-x-0 bottom-0 mx-auto h-40 w-40" />
              </>
            )}
            <Fingerprint size={36} className="absolute right-4 bottom-4 text-fg-muted" aria-hidden />
          </button>
        ) : <p className="py-8 text-center">Gracze sprawdzają swoje słowa.</p>}
        <StickyBar className="mt-auto">
          {canMove && seen ? (
            <button type="button" className="btn btn-player w-full" style={primary} onClick={() => send("ready")}>Pamiętam</button>
          ) : (
            seated && !canMove ? <Sealed>Czekamy, aż wszyscy zajrzą</Sealed> : <TrayNote>{seated ? "Najpierw zajrzyj do karty" : "Oglądasz. Słów nie widać"}</TrayNote>
          )}
        </StickyBar>
      </>
    );
  }

  const picking = canMove && (v.phase === "vote" || v.phase === "runoff");
  if (v.phase === "guess" && canMove && seated) return <Guess v={v} nick={nick} color={primary.backgroundColor} onGuess={(word) => send("guess", { word })} />;

  const queue = v.phase === "clues" ? v.order.slice(v.at + 1).filter((id) => !v.gone.includes(id)) : [];
  const next = queue[0];
  const wait = queue.indexOf(me);
  const unmask = v.phase === "verdict" && !!v.log.at(-1)?.side && v.rev !== firstRev && !calm();
  return (
    <>
      {v.phase === "clues" ? <Turn key={v.rev} v={v} me={me} nick={nick} person={person} queue={queue} /> : (
        <>
          <Heading v={v} nick={nick} late={unmask} />
          {v.phase === "talk" && <Clock clock={clock} quiet />}
          {(v.phase === "verdict" || v.phase === "guess") && <Unmasked v={v} person={person} show={unmask} />}
          <Lineup v={v} me={me} nick={nick} person={person} chosen={chosen} onPick={picking ? (id) => {
            navigator.vibrate?.(VIBRATE.place);
            setChoice(chosen === id ? null : { rev: v.rev, id });
          } : undefined} />
        </>
      )}
      <StickyBar className="mt-auto">
        {/* Słowo uchyla się tuż nad kciukiem, ciemne i nieduże: drugą dłonią da się je osłonić. */}
        {peek.open && <Word word={v.word!} role={v.role} className="pointer-events-none absolute bottom-full left-4 z-20 mb-2 w-60 rounded-tile border border-line-2 bg-bg p-4" />}
        {seated && (
          <button type="button" className="grid h-13.5 w-13.5 shrink-0 touch-none place-items-center rounded-btn border-2 border-line-2 bg-raised select-none" aria-label="Przytrzymaj, żeby zobaczyć swoje słowo" {...peek.props}>
            <Fingerprint size={28} className="text-fg-muted" aria-hidden />
          </button>
        )}
        <div className="min-w-0 flex-1">
          {!seated ? <TrayNote>Oglądasz. Słów nie widać</TrayNote>
            : !alive ? <TrayNote>Poza grą. Nie zdradzaj słowa</TrayNote>
            : v.phase === "clues" ? (
              canMove ? <button type="button" className="btn btn-player w-full" style={primary} onClick={() => send("ready")}>Powiedziane</button>
                : next === me ? <TrayNote><b>Zaraz ty.</b> Przygotuj skojarzenie</TrayNote>
                : <TrayNote>{wait > 0 ? <>Mówisz za <b>{plural(wait + 1, "osobę", "osoby", "osób")}</b></> : "Masz to za sobą. Słuchaj"}</TrayNote>
            )
            : v.phase === "guess" ? <TrayNote>{v.log.at(-1)?.side === "agent" ? "Agent" : "Pusty"} wpisuje słowo</TrayNote>
            : !canMove ? <Sealed>{v.phase === "talk" ? "Czekamy, aż reszta będzie gotowa" : v.phase === "verdict" ? "Zaraz następna runda" : "Głos oddany"}</Sealed>
            : v.phase === "talk" ? <button type="button" className="btn btn-player w-full" style={primary} onClick={() => send("ready")}>Możemy głosować</button>
            : v.phase === "verdict" ? <button type="button" className="btn btn-player w-full" style={primary} onClick={() => send("ready")}>Dalej</button>
            : chosen === null ? <TrayNote>Wskaż jedną osobę</TrayNote>
            : <button type="button" className="btn btn-player w-full" style={primary} aria-label={`Potwierdź: ${nick(chosen)}`} onClick={() => send("pick", { target: chosen })}>Potwierdź</button>}
        </div>
      </StickyBar>
    </>
  );
}

const ROLE_HINT: Record<PodPrzykrywkaRole, string> = {
  majority: "Jesteś w większości. Znajdź agentów.",
  agent: "Jesteś agentem. Większość ma inne słowo, ale z czymś wspólnym. Gdy odpadniesz, raz spróbujesz je zgadnąć.",
  blank: "Grasz jako Pusty. Udawaj, że masz słowo. Gdy odpadniesz, raz spróbujesz je zgadnąć.",
};

/** Treść karty: słowo, a w trybie „Agent wie” też strona; bez niego tylko Pusty wie, kim jest. Układ i kolory są u wszystkich takie same, żeby strony nie było widać z daleka. */
function Word({ word, role, className }: { word: string | null; role?: PodPrzykrywkaRole; className: string }) {
  return (
    <span role="status" className={`flex flex-col gap-1.5 text-left text-[13px] leading-snug text-fg-muted animate-[mafia-peek_0.16s_var(--ease-settle)] ${className}`}>
      <b className="text-2xl leading-none font-extrabold text-fg wrap-anywhere">{word ?? "Nie masz słowa"}</b>
      <span>{role ? ROLE_HINT[role] : word === null ? ROLE_HINT.blank : "Nie wiesz, czy to słowo większości, czy agentów."}</span>
    </span>
  );
}

/** Jawny skład, ten sam u wszystkich. */
const cast = (v: View) => `${plural(v.agents, "agent", "agentów", "agentów")}${v.blank ? " i Pusty" : ""}`;

/** Co się właśnie stało i co teraz robić. Ten sam tekst u wszystkich, więc nie zdradza strony. */
function Heading({ v, nick, late = false }: { v: View; nick: (id: string) => string; late?: boolean }) {
  const last = v.log.at(-1);
  const verdict = v.phase === "verdict" || v.phase === "guess";
  const out = verdict && last?.out ? nick(last.out) : null;
  const [small, title, text] = {
    deal: ["", "Zapamiętaj słowo", `W grze: ${cast(v)}. Agenci mają inne słowo niż reszta i ${v.aware ? "wiedzą o tym" : "o tym nie wiedzą"}.`],
    clues: ["", "", ""],
    talk: ["", "Kto ma inne słowo?", "Rozmawiajcie na głos."],
    vote: ["", "Kto odpada?", "Głosujecie tajnie, zobaczycie tylko liczby głosów."],
    runoff: ["", "Remis", `Jeszcze raz, tylko: ${v.tied.map(nick).join(", ")}`],
    guess: [last?.side === "agent" ? "Odpada agent" : "Odpada Pusty", out, "Ma jeden strzał w słowo większości. Nie podpowiadajcie."],
    verdict: [out ? "Odpada" : "", out ?? "Nikt nie odpada", !last?.side ? "Głosy się nie rozstrzygnęły." : last.side === "agent" ? `To był agent.${v.aware ? " Nie trafił w słowo większości." : ""}` : last.side === "blank" ? "To był Pusty. Nie trafił w słowo większości." : "To była osoba z większości."],
    over: ["", "", ""],
  }[v.phase];
  return (
    <section role="status" key={v.rev} className={verdict ? "animate-[card-in_0.35s_ease-out]" : "animate-[row-in_0.22s_var(--ease-settle)]"}>
      <p className="label">{v.phase === "deal" ? "Do karty zajrzysz też później" : `Runda ${v.round} z ${POD_PRZYKRYWKA_ROUNDS}`}{small && <span className="text-fg"> · {small}</span>}</p>
      <h2 className={`leading-none font-extrabold tracking-[-0.03em] wrap-anywhere ${out ? nameSize(out) : "text-[28px]"}`}>{title}</h2>
      {/* Strona pada dopiero wtedy, gdy schodzą okulary. */}
      <p key={`t${v.rev}`} className={`mt-1.5 leading-snug wrap-anywhere ${verdict ? "text-lg font-bold" : "text-sm"} ${late ? "animate-[row-in_0.22s_var(--ease-settle)_0.9s_both]" : ""}`}>{text}</p>
    </section>
  );
}

type Person = (id: string) => { color: string; look: string };

/** Światło w kolorze osoby na całym ekranie: ze stołu widać, o kim mowa. `full` tylko na telefonie tej osoby. */
const Wash = ({ color, full = false }: { color: string; full?: boolean }) => (
  <div className={`bf-flood ${full ? "bf-flood-in" : ""}`} style={{ backgroundColor: full ? color : `color-mix(in srgb, ${color} 20%, var(--color-bg))` }} aria-hidden />
);

/**
 * Kolejka skojarzeń. Telefon mówiącego świeci jego kolorem, więc cały stół widzi, kto mówi;
 * pozostałe pokazują jego imię w dymku, następną osobę i resztę kolejki po kolei.
 */
function Turn({ v, me, nick, person, queue }: { v: View; me: string; nick: (id: string) => string; person: Person; queue: string[] }) {
  const speaker = v.order[v.at];
  const { color, look } = person(speaker);
  const [next, ...later] = queue;
  const spoken = v.order.slice(0, v.at).filter((id) => !v.gone.includes(id));
  const round = `Runda ${v.round} z ${POD_PRZYKRYWKA_ROUNDS}`;

  if (speaker === me) {
    return (
      <section role="status" className="flex flex-1 flex-col text-bg">
        <Wash color={color} full />
        <p className="text-sm font-semibold">{round}</p>
        <h2 className="text-[72px] leading-[0.95] font-extrabold tracking-[-0.04em]">Mówisz</h2>
        <p className="mt-2 text-lg leading-snug font-semibold">Jedno skojarzenie na głos, bez samego słowa.</p>
        <div className="relative min-h-36 flex-1">
          <Spy color={`color-mix(in srgb, ${color} 55%, var(--color-bg))`} look={look} talk className="absolute inset-0 size-full animate-[card-in_0.35s_ease-out]" />
        </div>
        <p className="-mb-1 text-center text-lg font-bold wrap-anywhere">{next ? `Potem ${nick(next)}` : "Potem rozmowa"}</p>
      </section>
    );
  }

  const mine = next === me;
  const rest = later.length + spoken.length;
  const crowd = rest > 8;
  return (
    <section className={`flex flex-1 flex-col ${crowd ? "gap-2" : "gap-3"}`}>
      <Wash color={color} />
      <div role="status" className="relative rounded-tile px-4 pt-3 pb-4 text-bg animate-[card-in_0.35s_ease-out]" style={{ backgroundColor: color }} aria-current="true">
        <p className="text-sm font-semibold">{round} · Mówi</p>
        <h2 className={`leading-none font-extrabold tracking-[-0.03em] wrap-anywhere ${nameSize(nick(speaker))}`}>{nick(speaker)}</h2>
        <svg viewBox="0 0 24 16" className="absolute top-full left-20 -mt-px h-4 w-6" style={{ fill: color }} aria-hidden><path d="M0 0 H24 L2 16 Z" /></svg>
      </div>
      <div className="flex items-end gap-3">
        <Spy color={color} look={look} talk className={`shrink-0 ${crowd ? "-mb-2 size-24 [@media(min-height:760px)]:size-36" : "-mb-3 size-28 [@media(min-height:760px)]:size-44"}`} />
        {/* Następna osoba: na jej telefonie ten kafel już świeci. */}
        <div className={`mb-1 flex min-h-20 min-w-0 [@media(min-height:760px)]:min-h-28 flex-1 items-center gap-2 overflow-hidden rounded-tile pr-3 pl-2 ${mine ? "text-bg" : "bg-surface"}`} style={mine ? { backgroundColor: person(me).color } : undefined}>
          {next && !mine && <Spy {...person(next)} className="size-14 shrink-0 self-end [@media(min-height:760px)]:size-20" />}
          <p className={`min-w-0 flex-1 py-2 leading-tight ${mine || !next ? "pl-2" : ""}`}>
            <span className={`block text-sm ${mine ? "font-semibold" : "text-fg-muted"}`}>Potem</span>
            <b className={`line-clamp-2 font-extrabold tracking-[-0.02em] wrap-anywhere ${mine ? "text-[28px]" : next && nick(next).length > 9 ? "text-base" : "text-[22px]"}`}>{mine ? "ty" : next ? nick(next) : "rozmowa"}</b>
          </p>
        </div>
      </div>
      <ol className={`grid border-t-2 ${crowd ? "grid-cols-5 gap-x-1.5 gap-y-0.5 pt-2" : "grid-cols-4 gap-x-2 gap-y-3 pt-3"}`} style={{ borderColor: color }} aria-label="Dalsza kolejność">
        {[...later, ...spoken].map((id) => {
          const place = later.indexOf(id);
          return (
            <li key={id} className="flex min-w-0 flex-col items-center">
              <span className="relative">
                <Spy {...person(id)} className={`${crowd ? "size-9 [@media(min-height:760px)]:size-15" : rest > 4 ? "size-14 [@media(min-height:760px)]:size-19" : "size-17 [@media(min-height:760px)]:size-20"} ${place < 0 ? "opacity-40" : ""}`} />
                {place < 0
                  ? <Mark><Check size={12} weight="bold" className="text-success" aria-label="powiedziane" /></Mark>
                  : <Mark label={`${place + 3}. od teraz`}>{place + 3}</Mark>}
              </span>
              <span className={`max-w-full truncate leading-4 ${crowd ? "text-[11px]" : "text-[13px]"} ${id === me ? "font-extrabold" : place < 0 ? "text-fg-muted" : "font-semibold"}`}>{id === me ? "Ty" : nick(id)}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Znak na rogu postaci: numer w kolejce, ptaszek albo liczba głosów. */
const Mark = ({ children, label }: { children: ReactNode; label?: string }) => (
  <span role={label ? "img" : undefined} aria-label={label} className="pointer-events-none absolute -top-0.5 -right-1.5 z-1 grid h-5 min-w-5 place-items-center rounded-full bg-bg px-1 font-mono text-[11px] font-bold tabular-nums">{children}</span>
);

/** Kto odpadł, duży i w swoim świetle. Najpierw w okularach jak wszyscy, potem widać, kim był. */
function Unmasked({ v, person, show }: { v: View; person: Person; show: boolean }) {
  const last = v.log.at(-1);
  if (!last?.out || !last.side) return null;
  const { color, look } = person(last.out);
  return (
    <div className="relative min-h-24 flex-2">
      <Wash color={color} />
      <Spy key={v.rev} color={color} look={look} side={last.side} show={show} className="absolute inset-0 size-full" />
    </div>
  );
}

/** Wszyscy ustawieni jak na okazaniu, w kolejności miejsc: gotowość, głosy i kto odpadł. */
function Lineup({ v, me, nick, person, chosen, onPick }: { v: View; me: string; nick: (id: string) => string; person: Person; chosen: string | null; onPick?: (id: string) => void }) {
  const last = v.log.at(-1);
  const result = v.phase === "verdict" || v.phase === "guess";
  const tally = v.phase === "verdict" ? last?.tally : undefined;
  // Osoba, która właśnie odpadła, stoi duża nad rzędem.
  const ids = v.players.filter((id) => !(result && last?.out === id));
  const cols = ids.length > 8 ? "grid-cols-5 gap-1.5" : ids.length > 4 && (ids.length > 6 || result) ? "grid-cols-4 gap-2" : ids.length > 4 || result ? "grid-cols-3 gap-2" : "grid-cols-2 gap-2";
  return (
    <ul className={`pp-wall -mx-4 grid flex-3 auto-rows-fr px-4 ${cols}`} aria-label="Gracze">
      {ids.map((id) => {
        const side = v.log.find((e) => e.out === id)?.side ?? undefined;
        const open = !!onPick && id !== me && (v.phase === "runoff" ? v.tied : v.alive).includes(id);
        const picked = chosen === id;
        const mark = v.gone.includes(id) && !side ? <Mark><SignOut size={12} className="text-fg-muted" aria-label="poza stołem" /></Mark>
          : tally ? !!tally[id] && <Mark label={plural(tally[id], "głos", "głosy", "głosów")}>{tally[id]}</Mark>
          : v.done.includes(id) && <Mark><Check size={12} weight="bold" className="animate-[stone-pop_0.35s_ease-out] text-success" aria-label="gotowe" /></Mark>;
        const content = (
          <>
            <span className={`relative block w-full flex-1 ${result ? "min-h-7" : "min-h-10"}`}>
              <Spy {...person(id)} side={side} className="absolute inset-0 size-full" />
              <span className="absolute bottom-6 left-1/2 h-0 w-9">{mark}</span>
            </span>
            {/* Wskazana osoba ma tylko neutralny pasek: kolor zobaczyłby sąsiad. */}
            <span className={`block w-full truncate rounded-pip px-1 text-center ${ids.length > 8 ? "text-[11px] leading-4" : "text-[13px] leading-5"} ${picked ? "bg-fg-muted font-extrabold text-bg" : "font-semibold"} ${side ? "line-through" : ""}`}>{id === me ? "Ty" : nick(id)}</span>
            {side && <span className="block text-[11px] leading-tight text-fg-muted">{SIDES[side].one}</span>}
          </>
        );
        const look = `flex ${open ? "min-h-16" : ""} w-full flex-1 flex-col items-center ${side || (v.phase === "runoff" && !v.tied.includes(id)) ? "opacity-40" : ""}`;
        return (
          <li key={id} className={`my-auto flex h-full min-w-0 ${ids.length > 8 ? "max-h-28" : "max-h-40"}`}>
            {open ? <button type="button" className={`${look} press`} aria-pressed={picked} onClick={() => onPick(id)}>{content}</button> : <div className={look}>{content}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/** Jedyny strzał osoby, która odpadła. Z otwartą klawiaturą przycisk stoi pod polem, bo tacę zasłoniłaby na iOS klawiatura. */
function Guess({ v, nick, color, onGuess }: { v: View; nick: (id: string) => string; color?: string; onGuess: (word: string) => void }) {
  const [word, setWord] = useState("");
  const keyboard = useKeyboardOpen();
  const action = <button type="submit" className="btn btn-player w-full" style={{ backgroundColor: color }} disabled={!word.trim()}>Strzelam</button>;
  return (
    <form className="flex flex-1 flex-col gap-3" onSubmit={(e) => {
      e.preventDefault();
      if (word.trim()) onGuess(word);
    }}>
      <Heading v={v} nick={nick} />
      <label className="flex flex-col gap-1.5">
        <span className="label">Jakie słowo miała większość?</span>
        <input className="field text-lg" value={word} maxLength={POD_PRZYKRYWKA_GUESS_MAX} autoFocus autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="done" onChange={(e) => setWord(e.target.value)} />
      </label>
      <p className="text-sm text-fg-muted">Masz jedną próbę. Trafienie to twoja samodzielna wygrana. Nie mów strzału na głos.</p>
      {keyboard ? action : <StickyBar className="mt-auto">{action}</StickyBar>}
    </form>
  );
}

function History({ v, nick }: { v: View; nick: (id: string) => string }) {
  return (
    <section className="tile p-4">
      <h2 className="label mb-2">Przebieg</h2>
      <ol className="flex flex-col gap-1.5 text-sm">
        {v.log.map((e) => (
          <li key={e.round} className="flex items-baseline gap-2">
            <span className="w-16 shrink-0 text-fg-muted">Runda {e.round}</span>
            <span className="min-w-0 flex-1 wrap-anywhere">
              {e.out ? nick(e.out) : "nikt"}
              {e.side && <span className="text-fg-muted"> · {SIDES[e.side].one}</span>}
              {e.runoff && <span className="text-fg-muted"> · po dogrywce</span>}
            </span>
            {e.out && <span className="shrink-0 text-xs text-fg-muted">{plural(e.tally[e.out], "głos", "głosy", "głosów")}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Wynik: kto wygrał, oba słowa i dopiero teraz, kto był kim. `live`: koniec na moich oczach. */
export function PodPrzykrywkaSummary({ view: v, me, nick, color, look, live, onDone }: { view: View; me: string; nick: (id: string) => string; color: (id: string) => string | undefined; look: (id: string) => string; live: boolean; onDone: () => void }) {
  const [show] = useState(() => live && !calm());
  useEffect(() => {
    const done = setTimeout(onDone, show ? SUMMARY_MS : 0);
    return () => clearTimeout(done);
  }, []);
  const mine = v.roles?.[me];
  const shooter = v.won === "guess" ? v.log.at(-1)! : null;
  const won = !!mine && (shooter ? shooter.out === me : (mine === "majority") === (v.won === "majority"));
  const few = v.blank ? "agenci i Pusty" : v.agents > 1 ? "agenci" : "agent";
  const title = shooter ? (won ? "Wygrywasz!" : shooter.side === "agent" ? "Wygrywa agent" : "Wygrywa Pusty") : won ? (v.won === "minority" && !v.blank && v.agents === 1 ? "Wygrywasz!" : "Wygrywacie!") : v.won === "majority" ? "Wygrywa większość" : `${few === "agent" ? "Wygrywa" : "Wygrywają"} ${few}`;
  const reason = shooter ? `${shooter.side === "agent" ? "Agent" : "Pusty"} trafił w słowo większości.`
    : v.won === "majority" ? "Odpadła cała mniejszość."
    : v.round >= POD_PRZYKRYWKA_ROUNDS ? `Większość nie zdążyła w ${POD_PRZYKRYWKA_ROUNDS} rund.` : "Większość nie ma już przewagi przy stole.";
  const groups = v.roles && (["agent", "blank", "majority"] as const).map((role) => ({ role, ids: v.players.filter((id) => v.roles![id] === role) })).filter((g) => g.ids.length > 0);
  const enter = show ? "animate-[row-in_0.22s_var(--ease-settle)_both]" : "";
  const after = (step: number): CSSProperties | undefined => (show ? { animationDelay: `${step * 300}ms` } : undefined);
  return (
    <section className="flex flex-col gap-2" aria-label="Wynik partii">
      <div>
        <h1 className="screen-title">{title}</h1>
        <p className="mt-1 text-sm">{reason}</p>
      </div>
      {v.words && (
        <div className={`grid grid-cols-2 gap-2 ${enter}`} style={after(1)}>
          {([["Większość", v.words.majority], ["Agenci", v.words.agent]] as const).map(([label, word]) => (
            <div key={label} className="min-w-0 rounded-tile bg-raised px-3 py-3">
              <p className="label">{label}</p>
              <p className="text-xl leading-tight font-extrabold tracking-[-0.02em] wrap-anywhere">{word}</p>
            </div>
          ))}
        </div>
      )}
      {groups ? (
        <ul className="tile flex flex-col divide-y divide-line px-4 py-1">
          {groups.map(({ role, ids }, i) => {
            const { many } = SIDES[role];
            return (
              <li key={role} className={`flex gap-3 py-2.5 ${enter}`} style={after(1 + groups.length - i)}>
                <div className="min-w-0 flex-1">
                  <h2 className="text-xs text-fg-muted">{role === "agent" && ids.length === 1 ? "Agent" : many}</h2>
                  <div className={`flex flex-wrap ${role === "majority" ? "gap-x-3 gap-y-1.5 pt-1" : "gap-x-4"}`}>
                    {ids.map((id) => (
                      <span key={id} className={`flex min-w-0 items-center gap-1.5 ${role === "majority" ? "text-sm" : "text-lg font-extrabold"} ${id === me ? "font-bold" : ""}`}>
                        <Spy color={color(id) ?? NO_COLOR} look={look(id)} side={role} className={`shrink-0 ${role === "majority" ? "size-7" : "size-14"}`} />
                        <span className={`wrap-anywhere ${v.alive.includes(id) ? "" : "line-through"}`}>{nick(id)}{id === me && " (ty)"}</span>
                      </span>
                    ))}
                  </div>
                  {ids.map((id) => v.guesses?.[id] && (
                    <p key={id} className="text-sm text-fg-muted wrap-anywhere">{ids.length > 1 ? `Strzał, ${nick(id)}` : "Strzał"}: „{v.guesses[id]}”{shooter?.out !== id && ", pudło"}</p>
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="px-1 text-sm text-fg-muted">Słowa i role poznają tylko grający.</p>}
    </section>
  );
}
