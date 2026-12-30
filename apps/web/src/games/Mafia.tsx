import { type LobbyPlayer, MAFIA_ACTIONS, type MafiaRole, type MafiaView as View, mafiaBestNose, mafiaCardCount, mafiaCount, mafiaPlayed } from "@kwadrans/games";
import { Barricade, Cards, Check, FirstAidKit, Fingerprint, House as HouseIcon, type Icon, Knife, MagnifyingGlass, MoonStars, NumberCircleTwo, Scales, ShieldCheck, SpeakerSlash, Sun, X } from "@phosphor-icons/react";
import { type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { plural } from "../screens/format.ts";
import { calm } from "../screens/motion.ts";
import { Sheet, StickyBar, TrayNote, useFresh } from "../screens/ui.tsx";
import { useHarm, VIBRATE } from "../vibrate.ts";
import { MAFIA_SKY as sky } from "./colors.ts";
import { announce, KARTY, resultText } from "./mafiaKarty.ts";

const ROLES: Record<MafiaRole, { name: string; many: string; icon: Icon; task: string }> = {
  mafia: { name: "Mafia", many: "Mafia", icon: Knife, task: "Nocą wskaż, kto ma odpaść. W dzień udawaj miasto." },
  detective: { name: "Detektyw", many: "Detektyw", icon: MagnifyingGlass, task: "Nocą wskaż, kogo sprawdzasz. Rano wynik będzie tutaj." },
  doctor: { name: "Lekarz", many: "Lekarz", icon: FirstAidKit, task: "Nocą wskaż, kogo chronisz. Możesz siebie, ale nikogo dwa razy z rzędu." },
  citizen: { name: "Mieszkaniec", many: "Mieszkańcy", icon: HouseIcon, task: "Nocą typuj, kto jest w mafii. Trafienia poznasz po partii." },
};
/** Tyle karta stoi odkryta po dotknięciu z czytnika ekranu, który nie umie przytrzymać. */
const PEEK_MS = 5000;

interface Props {
  view: View;
  me: string;
  players: LobbyPlayer[];
  canMove: boolean;
  onMove: (move: object) => void;
}

/** Karta odkryta tylko pod palcem: puszczenie, wyjście z aplikacji i zmiana karty przeglądarki od razu ją zakrywają. */
function usePeek() {
  const [open, setOpen] = useState(false);
  const touched = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const close = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };
  useEffect(() => {
    addEventListener("blur", close);
    addEventListener("pagehide", close);
    document.addEventListener("visibilitychange", close);
    return () => {
      clearTimeout(timer.current);
      removeEventListener("blur", close);
      removeEventListener("pagehide", close);
      document.removeEventListener("visibilitychange", close);
    };
  }, []);
  const hold = () => {
    touched.current = true;
    setOpen(true);
  };
  const isKey = (e: KeyboardEvent) => e.key === "Enter" || e.key === " ";
  return {
    open,
    props: {
      onPointerDown: (e: PointerEvent) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        hold();
      },
      onPointerUp: close,
      onPointerCancel: close,
      onLostPointerCapture: close,
      onKeyDown: (e: KeyboardEvent) => isKey(e) && hold(),
      onKeyUp: (e: KeyboardEvent) => isKey(e) && close(),
      onBlur: close,
      onContextMenu: (e: MouseEvent) => e.preventDefault(),
      onClick: () => {
        if (touched.current) {
          touched.current = false;
          return;
        }
        setOpen(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(close, PEEK_MS);
      },
    },
  };
}

export function Mafia({ view: v, me, players, canMove, onMove }: Props) {
  const nick = (id: string) => players.find((p) => p.id === id)?.nick ?? "Gracz";
  const mine = players.find((p) => p.id === me)?.color;
  const send = (type: string, extra = {}) => onMove({ type, ...extra, nonce: v.nonce, rev: v.rev });
  const primary = { backgroundColor: mine, color: "var(--color-bg)" };
  // Wybór dotyczy jednej fazy; po potwierdzeniu znika z ekranu, żeby sąsiad nic nie zobaczył.
  const [choice, setChoice] = useState<{ rev: number; id: string } | null>(null);
  const chosen = canMove && choice?.rev === v.rev ? choice.id : null;
  const peek = usePeek();
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (peek.open) setSeen(true);
  }, [peek.open]);
  const seated = !!v.role;
  const alive = v.alive.includes(me);
  useHarm(seated && !alive ? "out" : null);
  // Karta zagrana na mnie: raz, u poszkodowanej osoby, a cały stół i tak widzi ogłoszenie.
  const hit = v.plays.findLast((p) => (p.card === "steal" || p.card === "silence") && p.targets.includes(me));
  useHarm(hit ? `${hit.day}:${hit.card}` : null);
  const cardSheet = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (v.phase !== "day" || !alive) cardSheet.current?.close();
  }, [v.phase, alive]);
  const fresh = useFresh(v.players.filter((id) => !v.alive.includes(id)));

  if (v.phase === "over") return <History v={v} nick={nick} />;

  if (v.phase === "deal") {
    return (
      <>
        <Banner v={v} nick={nick} />
        {seated ? (
          <button type="button" className="relative mx-auto mt-2 min-h-72 w-64 touch-none select-none" aria-label="Przytrzymaj, żeby zobaczyć swoją kartę" {...peek.props}>
            {peek.open ? <Face v={v} nick={nick} /> : <Back label="Przytrzymaj, żeby zobaczyć" />}
          </button>
        ) : <p className="py-8 text-center text-fg-muted">Gracze sprawdzają swoje karty.</p>}
        <StickyBar className="mt-auto">
          {canMove && seen ? (
            <button type="button" className="btn w-full" style={primary} onClick={() => send("ready")}>Znam swoją rolę</button>
          ) : (
            <TrayNote>{!seated ? "Oglądasz. Ról nie widać" : canMove ? "Najpierw zajrzyj do karty, tak by nikt nie widział" : "Czekamy, aż wszyscy zajrzą"}</TrayNote>
          )}
        </StickyBar>
      </>
    );
  }

  const picking = canMove && (v.phase === "night" || v.phase === "vote" || v.phase === "runoff");
  const last = v.log.at(-1);
  const tally = v.phase === "verdict" && last?.type === "vote" ? last.tally : null;
  // Niedozwolony cel mówi o sobie dopiero po dotknięciu: przygaszone pole zdradzałoby wspólnika sąsiadowi.
  const blocked = chosen !== null && (v.phase === "night" ? (v.role === "doctor" ? chosen === v.guarded : chosen === me || !!v.partners?.includes(chosen)) : chosen === me);
  const big = v.players.length <= 9;
  const voting = v.phase === "vote" || v.phase === "runoff";
  const today = (card: "silence" | "immunity" | "double" | "barricade", day = v.day) => mafiaPlayed(v, card, day);
  const muted = voting && !!today("silence")?.targets.includes(me);
  const immune = today("immunity")?.by;
  /** Jawne skutki kart: dzisiejsze w dzień, a Barykada przez najbliższą noc. */
  const effects = (id: string): [Icon, string][] => {
    const marks: [Icon, string][] = [];
    if (v.phase === "day" || voting) {
      if (immune === id) marks.push([ShieldCheck, "Immunitet"]);
      if (today("double")?.by === id) marks.push([NumberCircleTwo, "Podwójny głos"]);
      if (today("silence")?.targets.includes(id)) marks.push([SpeakerSlash, "Uciszenie"]);
    }
    if (today("barricade", v.phase === "night" ? v.day - 1 : v.day)?.targets.includes(id)) marks.push([Barricade, "Barykada"]);
    return marks;
  };
  return (
    <>
      <Banner v={v} nick={nick} />
      <div className="relative">
        <ul className="grid grid-cols-3 gap-1.5" aria-label="Osoby w grze">
          {v.players.map((id) => {
            const living = v.alive.includes(id);
            const color = players.find((p) => p.id === id)?.color ?? "var(--color-line-2)";
            const open = picking && living && (v.phase !== "runoff" || v.tied.includes(id)) && !(voting && id === immune);
            const dim = !living || (voting && id === immune) || (v.phase === "runoff" && !v.tied.includes(id));
            const votes = tally?.[id];
            const done = v.phase !== "night" && v.done.includes(id);
            const body = (
              <>
                <Home color={color} lit={living} className={big ? "w-9" : "w-7"} />
                <span className={`min-w-0 leading-tight font-semibold wrap-anywhere ${big ? "line-clamp-1 text-sm" : "line-clamp-2 flex-1 text-xs"} ${living ? "" : "line-through"}`}>{nick(id)}{id === me && " (ty)"}</span>
                {!living && <span className={`text-[11px] text-fg-muted ${big ? "" : "sr-only"} ${fresh.isNew(id) ? "animate-[stone-pop_0.35s_ease-out]" : ""}`}>poza grą</span>}
                {effects(id).length > 0 && (
                  <span className="absolute top-1 left-1 flex flex-col gap-0.5">
                    {effects(id).map(([Mark, label]) => <Mark key={label} size={16} weight="fill" className="rounded-full bg-bg p-px text-fg" aria-label={label} />)}
                  </span>
                )}
                {votes !== undefined && (
                  <span role="img" aria-label={plural(votes, "głos", "głosy", "głosów")} className="absolute -top-1 -right-1 grid h-6 min-w-6 animate-[stone-pop_0.35s_ease-out] place-items-center rounded-full bg-fg px-1.5 font-mono text-xs font-bold text-bg tabular-nums">{votes}</span>
                )}
                {!tally && done && living && <Check size={14} weight="bold" className="absolute top-1 right-1 text-success" aria-label="gotowe" />}
              </>
            );
            const box = `relative flex h-full w-full items-center rounded-chip ${big ? "min-h-20 flex-col justify-center gap-1 px-1 py-1.5 text-center" : "min-h-13 gap-1.5 px-1.5 text-left"} ${living ? "bg-surface" : ""} ${dim ? "opacity-55" : ""}`;
            return (
              <li key={id} className="min-w-0">
                {open ? (
                  <button type="button" className={`${box} press`} aria-pressed={chosen === id} style={chosen === id ? { boxShadow: `0 0 0 3px ${mine}` } : undefined}
                    onClick={() => {
                      navigator.vibrate?.(VIBRATE.place);
                      setChoice(chosen === id ? null : { rev: v.rev, id });
                    }}>
                    {body}
                  </button>
                ) : <div className={box}>{body}</div>}
              </li>
            );
          })}
        </ul>
        {peek.open && (
          <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center">
            <div className="w-64"><Face v={v} nick={nick} /></div>
          </div>
        )}
      </div>
      <StickyBar className="mt-auto">
        {seated && (
          <button type="button" className="relative h-13.5 w-13.5 shrink-0 touch-none select-none" aria-label="Przytrzymaj, żeby zobaczyć swoją kartę" {...peek.props}>
            <Back small />
          </button>
        )}
        {/* Ten przycisk ma w rozmowie każdy żywy, także bez karty, więc nie zdradza, kto ją dostał. */}
        {seated && alive && v.phase === "day" && (
          <button type="button" className="grid h-13.5 w-13.5 shrink-0 place-items-center rounded-btn border-2 border-line-2 bg-raised press" aria-label="Karta akcji" onClick={() => cardSheet.current?.showModal()}>
            <Cards size={26} aria-hidden />
          </button>
        )}
        <div className="min-w-0 flex-1">
          {!seated ? <TrayNote>Oglądasz. Ról nie widać</TrayNote>
            : !alive ? <TrayNote>Jesteś poza grą. Patrz w ciszy i nie zdradzaj roli</TrayNote>
            : muted ? <TrayNote>Uciszenie: dziś nie głosujesz</TrayNote>
            : !canMove ? <TrayNote>{v.phase === "day" ? "Czekamy, aż reszta będzie gotowa" : v.phase === "verdict" ? "Zaraz zapadnie noc" : "Wybór oddany"}</TrayNote>
            : v.phase === "day" ? <button type="button" className="btn w-full" style={primary} onClick={() => send("ready")}>Możemy głosować</button>
            : v.phase === "verdict" ? <button type="button" className="btn w-full" style={primary} onClick={() => send("ready")}>Dalej</button>
            : chosen === null ? <TrayNote>Wskaż jedną osobę</TrayNote>
            : blocked ? <TrayNote>Tej osoby teraz nie możesz wskazać</TrayNote>
            : <button type="button" className="btn w-full" style={primary} onClick={() => send("pick", { target: chosen })}><span className="truncate">{v.phase === "night" ? "Wskazuję" : "Głosuję"}: {nick(chosen)}</span></button>}
        </div>
      </StickyBar>
      <Sheet dialogRef={cardSheet} label="Karta akcji">
        {seated && v.phase === "day" && <ActionCard key={`${v.day}:${v.card}`} v={v} me={me} nick={nick} primary={primary} onPlay={(targets) => send("play", { card: v.card, targets })} onClose={() => cardSheet.current?.close()} />}
      </Sheet>
    </>
  );
}

/** Okno karty akcji: moja karta z wyborem osób, wyniki zagranych i spis wszystkich dziesięciu. */
function ActionCard({ v, me, nick, primary, onPlay, onClose }: { v: View; me: string; nick: (id: string) => string; primary: CSSProperties; onPlay: (targets: string[]) => void; onClose: () => void }) {
  const [targets, setTargets] = useState<string[]>([]);
  const card = v.card ?? null;
  const need = card ? KARTY[card].pick : 0;
  const options = !card || !need ? [] : v.players.filter((id) =>
    card === "revive" ? !v.alive.includes(id) && !v.gone.includes(id) : card === "barricade" ? v.alive.includes(id) : id !== me && (card === "trace" || v.alive.includes(id)));
  const chosen = targets.filter((id) => options.includes(id));
  const toggle = (id: string) => setTargets(chosen.includes(id) ? chosen.filter((t) => t !== id) : [...chosen, id].slice(-need));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="section-title">Karta akcji</h2>
        <button type="button" className="btn-icon" aria-label="Zamknij" onClick={onClose}><X size={20} /></button>
      </div>
      {v.known?.map((k) => <p key={`${k.day}${k.card}`} className="rounded-chip bg-raised px-3 py-2 text-sm"><span className="text-fg-muted">{KARTY[k.card].name}</span> · <b className="wrap-anywhere">{resultText(k, nick)}</b></p>)}
      {card ? (
        <>
          <div className="paper-card bg-none px-4 py-3">
            <strong className="text-lg leading-none font-extrabold">{KARTY[card].name}</strong>
            <p className="mt-1 text-sm leading-snug">{KARTY[card].text}</p>
          </div>
          {need > 0 && (
            <div className="grid grid-cols-3 gap-1.5" role="group" aria-label={need === 2 ? "Wskaż dwie osoby" : "Wskaż osobę"}>
              {options.map((id) => (
                <button key={id} type="button" className="press min-h-12 rounded-chip bg-raised px-1.5 text-sm leading-tight font-semibold" aria-pressed={chosen.includes(id)}
                  style={chosen.includes(id) ? { boxShadow: `0 0 0 3px ${primary.backgroundColor}` } : undefined} onClick={() => toggle(id)}>
                  <span className="line-clamp-2 wrap-anywhere">{nick(id)}{id === me && " (ty)"}</span>
                </button>
              ))}
            </div>
          )}
          {options.length < need ? <TrayNote>Teraz nie ma kogo wskazać</TrayNote> : chosen.length < need ? <TrayNote>{need === 2 ? "Wskaż dwie osoby" : "Wskaż jedną osobę"}</TrayNote> : (
            <button type="button" className="btn w-full" style={primary} onClick={() => {
              onPlay(chosen);
              // Karta z wynikiem zostawia okno otwarte: wynik pojawi się na górze.
              if (!["peek", "trace", "compare", "steal"].includes(card)) onClose();
            }}>Zagraj: {KARTY[card].name}</button>
          )}
          <p className="text-center text-xs text-fg-muted">Wszyscy zobaczą, co i na kogo grasz. Wynik poznasz tylko ty.</p>
        </>
      ) : <p className="text-sm text-fg-muted">{v.plays.some((p) => p.by === me) ? "Twoja karta jest już zagrana." : "Nie masz karty akcji. Dostaje ją losowo około połowa osób."}</p>}
      <details>
        <summary className="flex min-h-12 cursor-pointer items-center text-sm font-semibold">Wszystkie karty</summary>
        <ul className="flex flex-col gap-2 pb-2 text-sm">
          {MAFIA_ACTIONS.map((id) => <li key={id}><b>{KARTY[id].name}.</b> <span className="text-fg-muted">{KARTY[id].text}</span></li>)}
        </ul>
      </details>
    </div>
  );
}

/** Pora dnia i to, co się właśnie stało. Ten sam tekst u wszystkich, więc nie zdradza roli. */
function Banner({ v, nick }: { v: View; nick: (id: string) => string }) {
  const last = v.log.at(-1);
  const out = last?.out ? `Odpada ${nick(last.out)}` : null;
  const n = v.players.length;
  const today = v.plays.filter((p) => p.day === v.day);
  const amnesty = v.phase === "night" ? mafiaPlayed(v, "amnesty", v.day - 1) : undefined;
  const [title, text] = {
    deal: ["Kto jest kim?", `W grze: ${mafiaCount(n)} z mafii, detektyw, lekarz i ${plural(n - mafiaCount(n) - 2, "mieszkaniec", "mieszkańców", "mieszkańców")}. Kart akcji: ${mafiaCardCount(n)}.`],
    night: [`Noc ${v.day}`, amnesty ? `${announce(amnesty, nick)}, głosowania nie było. Każdy wskazuje jedną osobę.` : "Cisza. Każdy wskazuje jedną osobę, a co to znaczy, mówi jego karta."],
    day: [out ?? "Nikt nie odpadł", today.length ? today.slice(-3).map((p) => announce(p, nick)).join(" · ") : `Dzień ${v.day}. Rozmawiajcie na głos. Kto sprawdzał w nocy, ma wynik na karcie.`],
    vote: ["Kto jest w mafii?", "Głosowanie jest tajne, zobaczycie tylko liczby głosów."],
    runoff: ["Remis", `Jeszcze raz, tylko: ${v.tied.map(nick).join(", ")}`],
    verdict: [out ?? "Nikt nie odpada", out ? "Rola zostaje tajemnicą do końca." : "Głosy się nie rozstrzygnęły."],
    over: ["", ""],
  }[v.phase];
  const Mark = v.phase === "deal" ? Fingerprint : v.phase === "night" ? MoonStars : v.phase === "day" ? Sun : Scales;
  return (
    <section role="status" className="-mt-2 flex min-h-20 items-center gap-3 rounded-tile px-4 py-2.5 transition-colors duration-180" style={{ backgroundColor: v.phase === "night" || v.phase === "deal" ? sky.night : sky.day }}>
      <div key={v.rev} className="min-w-0 flex-1 animate-[row-in_0.22s_var(--ease-settle)]">
        <h2 className="text-xl leading-tight font-extrabold tracking-[-0.02em] wrap-anywhere">{title}</h2>
        <p className="mt-0.5 text-sm leading-snug wrap-anywhere">{text}</p>
      </div>
      <Mark size={36} weight="fill" className="shrink-0 text-paper" aria-hidden />
    </section>
  );
}

/** Dom gracza w jego kolorze: w oknie pali się światło, dopóki ta osoba gra. */
function Home({ color, lit, className }: { color: string; lit: boolean; className: string }) {
  return (
    <svg viewBox="0 0 32 28" className={`shrink-0 ${className}`} aria-hidden>
      <path d="M16 1 L31 13 H27 V27 H5 V13 H1 Z" fill={lit ? color : "none"} stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="11" y="14" width="10" height="8" rx="1" className={lit ? "fill-paper" : "fill-bg"} />
      <path d="M16 14 V22 M11 18 H21" className="stroke-bg" strokeWidth="1.2" />
    </svg>
  );
}

function Back({ label, small = false }: { label?: string; small?: boolean }) {
  return (
    <span className={`absolute inset-0 flex flex-col items-center justify-center gap-3 border-2 border-line-2 bg-raised ${small ? "rounded-btn" : "rounded-tile"}`}>
      <Fingerprint size={small ? 28 : 72} className="text-fg-muted" aria-hidden />
      {label && <span className="px-4 text-sm font-semibold">{label}</span>}
    </span>
  );
}

/** Przód karty. Papier i układ są takie same w każdej roli: z daleka nie widać, kto co dostał. */
function Face({ v, nick }: { v: View; nick: (id: string) => string }) {
  const role = ROLES[v.role!];
  return (
    <span role="status" className="paper-card flex min-h-72 w-full flex-col items-center justify-center gap-2 p-4 text-center">
      <role.icon size={36} aria-hidden />
      <strong className="text-xl leading-none font-extrabold">{role.name}</strong>
      <span className="text-sm leading-snug">{role.task}</span>
      {v.partners && <span className="text-sm leading-snug font-bold wrap-anywhere">Z tobą: {v.partners.map(nick).join(", ")}</span>}
      {v.guarded && <span className="text-sm leading-snug font-bold wrap-anywhere">Ostatnio: {nick(v.guarded)}</span>}
      {v.checks?.slice(-3).map((c) => (
        <span key={c.day} className="text-sm leading-tight font-bold wrap-anywhere">{nick(c.target)}: {c.mafia ? "mafia" : "nie mafia"}</span>
      ))}
      {v.known?.slice(-2).map((k) => <span key={`${k.day}${k.card}`} className="text-sm leading-tight font-bold wrap-anywhere">{resultText(k, nick)}</span>)}
      {v.card && (
        <span className="mt-1 w-full border-t border-paper-edge pt-2 text-sm leading-snug">
          <b>Karta akcji: {KARTY[v.card].name}</b>
          <span className="block text-xs leading-snug">{KARTY[v.card].text} Zagrasz ją raz, w dzień.</span>
        </span>
      )}
    </span>
  );
}

function History({ v, nick }: { v: View; nick: (id: string) => string }) {
  const days = [...new Set([...v.log, ...v.plays].map((e) => e.day))].sort((a, b) => a - b);
  const entry = (type: "night" | "vote", day: number) => v.log.filter((e) => e.type === type && e.day === day);
  const rows = days.flatMap((day) => [...entry("night", day), ...v.plays.filter((p) => p.day === day), ...entry("vote", day)]);
  return (
    <section className="tile p-4">
      <h2 className="label mb-2">Przebieg</h2>
      <ol className="flex flex-col gap-1.5 text-sm">
        {rows.map((e) => "card" in e ? (
          <li key={`${e.card}${e.day}`} className="flex items-baseline gap-2">
            <span className="w-16 shrink-0 text-fg-muted">Karta</span>
            <span className="min-w-0 flex-1 wrap-anywhere">{announce(e, nick)}</span>
          </li>
        ) : (
          <li key={`${e.type}${e.day}`} className="flex items-baseline gap-2">
            <span className="w-16 shrink-0 text-fg-muted">{e.type === "night" ? "Noc" : "Dzień"} {e.day}</span>
            <span className="min-w-0 flex-1 wrap-anywhere">{e.out ? nick(e.out) : "nikt"}{e.type === "vote" && e.runoff && <span className="text-fg-muted"> · po dogrywce</span>}</span>
            {e.type === "vote" && e.out && <span className="shrink-0 text-xs text-fg-muted">{plural(e.tally[e.out], "głos", "głosy", "głosów")}</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Wynik: która strona wygrała i dopiero teraz, kto kim był. `live`: koniec na moich oczach, role odsłaniają się grupami, razem około 1,2 s. */
export function MafiaSummary({ view: v, me, nick, color, live, onDone }: { view: View; me: string; nick: (id: string) => string; color: (id: string) => string | undefined; live: boolean; onDone: () => void }) {
  const [show] = useState(() => live && !calm());
  useEffect(() => {
    const done = setTimeout(onDone, show ? 1200 : 0);
    return () => clearTimeout(done);
  }, []);
  const town = v.won === "town";
  const won = !!v.role && (v.role === "mafia") !== town;
  const groups = v.roles && (["mafia", "detective", "doctor", "citizen"] as const).map((role) => ({ role, ids: v.players.filter((id) => v.roles![id] === role) }));
  const nose = v.guesses && mafiaBestNose(v.guesses, v.gone);
  const enter = show ? "animate-[row-in_0.22s_var(--ease-settle)_both]" : "";
  const after = (i: number): CSSProperties | undefined => (show ? { animationDelay: `${300 + i * 200}ms` } : undefined);
  return (
    <section className="flex flex-col gap-2" aria-label="Wynik partii">
      <div className="flex items-center gap-3 rounded-tile px-4 py-4" style={{ backgroundColor: town ? sky.day : sky.night }}>
        <div className="min-w-0 flex-1">
          <h1 className="text-[28px] leading-none font-extrabold tracking-[-0.03em]">{won ? "Wygrywacie!" : town ? "Wygrywa miasto" : "Wygrywa mafia"}</h1>
          <p className="mt-1.5 text-sm font-semibold">{town ? "Miasto pozbyło się całej mafii." : "Mafii jest już co najmniej tylu, co reszty."}</p>
        </div>
        {town ? <Sun size={44} weight="fill" className="shrink-0 text-paper" aria-hidden /> : <Knife size={44} weight="fill" className="shrink-0 text-paper" aria-hidden />}
      </div>
      {groups ? (
        <ul className="tile flex flex-col divide-y divide-line px-4 py-1">
          {groups.map(({ role, ids }, i) => {
            const { icon: Mark, many } = ROLES[role];
            return (
              <li key={role} className={`flex gap-3 py-2.5 ${enter}`} style={after(i)}>
                <Mark size={22} className="mt-0.5 shrink-0 text-fg-muted" aria-hidden />
                <div className="min-w-0 flex-1">
                  <h2 className="text-xs text-fg-muted">{many}</h2>
                  <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-sm">
                    {ids.map((id) => (
                      <span key={id} className={`flex min-w-0 items-center gap-1.5 ${id === me ? "font-bold" : ""}`}>
                        <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color(id) ?? "var(--color-fg-subtle)" }} aria-hidden />
                        <span className={`wrap-anywhere ${v.alive.includes(id) ? "" : "line-through"}`}>{nick(id)}{id === me && " (ty)"}</span>
                      </span>
                    ))}
                  </p>
                </div>
              </li>
            );
          })}
          {nose && (
            <li className={`py-2.5 text-sm ${enter}`} style={after(3)}>
              Najlepszy nos: <b className="wrap-anywhere">{nose.ids.map(nick).join(", ")}</b>
              <span className="text-fg-muted"> · {plural(nose.hits, "trafienie", "trafienia", "trafień")} w {plural(nose.total, "typie", "typach", "typach")}</span>
            </li>
          )}
        </ul>
      ) : <p className="px-1 text-sm text-fg-muted">Role poznają tylko grający.</p>}
    </section>
  );
}
