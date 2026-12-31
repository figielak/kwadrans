import { type LobbyPlayer, MAFIA_ACTIONS, type MafiaRole, type MafiaView as View, mafiaBestNose, mafiaCardCount, mafiaCount, mafiaPlayed } from "@kwadrans/games";
import { Barricade, Bell, BellSlash, Cards, Check, FirstAidKit, Fingerprint, House as HouseIcon, type Icon, Knife, MagnifyingGlass, NumberCircleTwo, ShieldCheck, SignOut, SpeakerSlash, Sun, X } from "@phosphor-icons/react";
import { type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { plural } from "../screens/format.ts";
import { useAwake } from "../screens/awake.ts";
import { calm } from "../screens/motion.ts";
import { Sheet, StickyBar, TrayNote } from "../screens/ui.tsx";
import { useHarm, VIBRATE } from "../vibrate.ts";
import { MAFIA_SKY as sky } from "./colors.ts";
import { announce, KARTY, resultText } from "./mafiaKarty.ts";
import { play, setSound, soundOn, unlockSound } from "./mafiaSound.ts";
import { hourOf, nameSize, Sky, Town } from "./MafiaTown.tsx";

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
  /** Trwa odsłona i nikt jeszcze nie wie, kto odpadł: wibracja czeka razem z imieniem. */
  hush?: boolean;
  /** Czas z ostatniej wiadomości serwera; w rozmowie jest największą rzeczą na ekranie. */
  clock: { msLeft: number | null };
}

/** Karta odkryta tylko pod palcem: puszczenie, wyjście z aplikacji i zmiana karty przeglądarki od razu ją zakrywają. */
export function usePeek() {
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
    close,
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

export function Mafia({ view: v, me, players, canMove, onMove, hush = false, clock }: Props) {
  const nick = (id: string) => players.find((p) => p.id === id)?.nick ?? "Gracz";
  const mine = players.find((p) => p.id === me)?.color;
  const send = (type: string, extra = {}) => {
    navigator.vibrate?.(VIBRATE.ready);
    onMove({ type, ...extra, nonce: v.nonce, rev: v.rev });
  };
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
  useHarm(seated && !alive && !(hush && v.log.at(-1)?.out === me) ? "out" : null);
  // Karta zagrana na mnie: raz, u poszkodowanej osoby, a cały stół i tak widzi ogłoszenie.
  const hit = v.plays.findLast((p) => (p.card === "steal" || p.card === "silence") && p.targets.includes(me));
  useHarm(hit ? `${hit.day}:${hit.card}` : null);
  const cardSheet = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (v.phase !== "day" || !alive) cardSheet.current?.close();
  }, [v.phase, alive]);
  useAwake(v.phase !== "over");
  const heard = useRef(v.rev);
  useEffect(() => {
    if (heard.current === v.rev) return;
    heard.current = v.rev;
    if (v.phase === "night") play("night");
  }, [v.rev]);
  const cards = useRef(v.plays.length);
  useEffect(() => {
    if (v.plays.length > cards.current) play("card");
    cards.current = v.plays.length;
  }, [v.plays.length]);

  if (v.phase === "over") return <History v={v} nick={nick} />;

  if (v.phase === "deal") {
    return (
      <>
        <Sky hour="night" />
        <Heading v={v} nick={nick} />
        {seated ? (
          <button type="button" className="relative mx-auto mt-auto h-72 w-64 touch-none rounded-tile border-2 border-line-2 bg-raised select-none" aria-label="Przytrzymaj, żeby zobaczyć swoją kartę" {...peek.props}>
            {peek.open ? <Role v={v} nick={nick} className="absolute inset-x-0 top-0 p-4" /> : <span className="absolute inset-x-0 top-10 px-6 text-lg leading-snug font-bold">Osłoń kartę dłonią i przytrzymaj</span>}
            <Fingerprint size={64} className="absolute inset-x-0 bottom-5 mx-auto text-fg-muted" aria-hidden />
          </button>
        ) : <p className="py-8 text-center">Gracze sprawdzają swoje karty.</p>}
        <StickyBar>
          {canMove && seen ? (
            <button type="button" className="btn w-full" style={primary} onClick={() => send("ready")}>Znam swoją rolę</button>
          ) : (
            seated && !canMove ? <Sealed>Czekamy, aż wszyscy zajrzą</Sealed> : <TrayNote>{seated ? "Najpierw zajrzyj do karty" : "Oglądasz. Ról nie widać"}</TrayNote>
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
  const voting = v.phase === "vote" || v.phase === "runoff";
  const today = (card: "silence" | "immunity" | "double" | "barricade", day = v.day) => mafiaPlayed(v, card, day);
  const muted = voting && !!today("silence")?.targets.includes(me);
  const immune = today("immunity")?.by;
  /** Jawne skutki kart: dzisiejsze w dzień, a Barykada przez najbliższą noc. */
  const effects = (id: string): [Icon, string][] => {
    const marks: [Icon, string][] = [];
    if (v.gone.includes(id) && v.alive.includes(id)) marks.push([SignOut, "poza stołem"]);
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
      <Sky hour={hourOf(v.phase)} mute={seated && !alive} />
      <Heading v={v} nick={nick} />
      {v.phase === "day" && <Clock clock={clock} />}
      <Town v={v} me={me} players={players} hour={hourOf(v.phase)} tally={tally} className={`${v.phase === "day" ? "mx-auto w-full max-w-80" : ""} ${seated && !alive ? "brightness-75 grayscale" : ""}`}
        dim={(id) => (voting && id === immune) || (v.phase === "runoff" && !v.tied.includes(id))}
        signal={(id) => `${v.phase !== "night" && v.done.includes(id)}|${v.plays.filter((p) => p.by === id || p.targets.includes(id)).length}`}
        pick={picking ? {
          open: (id) => v.alive.includes(id) && (v.phase !== "runoff" || v.tied.includes(id)) && !(voting && id === immune),
          chosen,
          onPick: (id) => {
            navigator.vibrate?.(VIBRATE.place);
            setChoice(chosen === id ? null : { rev: v.rev, id });
          },
        } : undefined}
        marks={(id) => (
          <>
            {effects(id).length > 0 && (
              <span className="absolute top-0 left-0 flex flex-col gap-0.5">
                {effects(id).map(([Mark, label]) => <Mark key={label} size={18} weight="fill" className="animate-[stone-pop_0.35s_ease-out] rounded-full bg-bg p-0.5 text-fg" aria-label={label} />)}
              </span>
            )}
            {!tally && v.phase !== "night" && v.done.includes(id) && v.alive.includes(id) && <Check size={18} weight="bold" className="animate-[stone-pop_0.35s_ease-out] absolute top-0 right-0 rounded-full bg-bg p-0.5 text-success" aria-label="gotowe" />}
          </>
        )} />
      <StickyBar className="mt-auto">
        {/* Rola uchyla się tuż nad kciukiem, ciemna i drobna: drugą dłonią da się ją osłonić, a z boku nie świeci. */}
        {peek.open && <Role v={v} nick={nick} className="pointer-events-none absolute bottom-full left-4 z-20 mb-2 w-60 rounded-tile border border-line-2 bg-bg p-4" />}
        {seated && (
          <button type="button" className="grid h-13.5 w-13.5 shrink-0 touch-none place-items-center rounded-btn border-2 border-line-2 bg-raised select-none" aria-label="Przytrzymaj, żeby zobaczyć swoją kartę" {...peek.props}>
            <Fingerprint size={28} className="text-fg-muted" aria-hidden />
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
            : !alive ? <TrayNote>Poza grą. Nie zdradzaj roli</TrayNote>
            : muted ? <TrayNote>Uciszenie: dziś nie głosujesz</TrayNote>
            : !canMove ? <Sealed>{v.phase === "day" ? "Czekamy, aż reszta będzie gotowa" : v.phase === "verdict" ? "Zaraz zapadnie noc" : "Wybór oddany"}</Sealed>
            : v.phase === "day" ? <button type="button" className="btn w-full" style={primary} onClick={() => send("ready")}>Możemy głosować</button>
            : v.phase === "verdict" ? <button type="button" className="btn w-full" style={primary} onClick={() => send("ready")}>Dalej</button>
            : chosen === null ? <TrayNote>Wskaż jedną osobę</TrayNote>
            : blocked ? <TrayNote>Tej osoby teraz nie możesz wskazać</TrayNote>
            : <button type="button" className="btn w-full" style={primary} aria-label={`Potwierdź: ${nick(chosen)}`} onClick={() => send("pick", { target: chosen })}>Potwierdź</button>}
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

/** Dzwon miasteczka: domyślnie milczy. Na stole wystarczy jeden telefon z dźwiękiem. */
function SoundBell() {
  const [on, setOn] = useState(soundOn);
  // Po odświeżeniu przeglądarka znowu czeka na dotknięcie, zanim wpuści dźwięk.
  useEffect(() => {
    if (!on) return;
    addEventListener("click", unlockSound, { once: true });
    return () => removeEventListener("click", unlockSound);
  }, [on]);
  const Mark = on ? Bell : BellSlash;
  return (
    <button type="button" className="tap -mt-1 -mr-2 grid size-12 shrink-0 place-items-center" aria-label="Dźwięk" aria-pressed={on}
      onClick={() => {
        if (!on) unlockSound();
        setSound(!on);
        setOn(!on);
      }}>
      <Mark size={22} weight={on ? "fill" : "regular"} aria-hidden />
    </button>
  );
}

/** Co się właśnie stało i co teraz robić. Ten sam tekst u wszystkich, więc nie zdradza roli. */
function Heading({ v, nick }: { v: View; nick: (id: string) => string }) {
  const last = v.log.at(-1);
  const out = last?.out ? nick(last.out) : null;
  const n = v.players.length;
  const today = v.plays.filter((p) => p.day === v.day);
  const amnesty = v.phase === "night" ? mafiaPlayed(v, "amnesty", v.day - 1) : undefined;
  const event = v.phase === "day" || v.phase === "verdict";
  const [small, title, text] = {
    deal: ["", "Kto jest kim?", `W grze: ${mafiaCount(n)} z mafii, detektyw, lekarz i ${plural(n - mafiaCount(n) - 2, "mieszkaniec", "mieszkańców", "mieszkańców")}. Kart akcji: ${mafiaCardCount(n)}.`],
    night: ["", `Noc ${v.day}`, amnesty ? `${announce(amnesty, nick)}, bez głosowania. Każdy wskazuje jedną osobę.` : "Cisza. Każdy wskazuje jedną osobę. Po co, mówi twoja karta."],
    day: [out ? "Tej nocy odpada" : `Noc ${v.day}`, out ?? "Wszyscy przeżyli", today.length ? today.slice(-3).map((p) => announce(p, nick)).join(" · ") : "Rozmawiajcie na głos."],
    vote: ["", "Kto jest w mafii?", "Głosujecie tajnie, zobaczycie tylko liczby głosów."],
    runoff: ["", "Remis", `Jeszcze raz, tylko: ${v.tied.map(nick).join(", ")}`],
    verdict: [out ? "Miasto usuwa" : `Dzień ${v.day}`, out ?? "Nikt nie odpada", out ? "Rola zostaje tajemnicą do końca." : "Głosy się nie rozstrzygnęły."],
    over: ["", "", ""],
  }[v.phase];
  return (
    <section className="flex items-start gap-2">
      <div role="status" key={v.rev} className="min-w-0 flex-1 animate-[row-in_0.22s_var(--ease-settle)]">
        {small && <p className="font-semibold">{small}</p>}
        <h2 className={`leading-none font-extrabold tracking-[-0.03em] wrap-anywhere ${event && out ? nameSize(out) : "text-[32px]"}`}>{title}</h2>
        <p className="mt-1.5 text-sm leading-snug wrap-anywhere">{text}</p>
      </div>
      <SoundBell />
    </section>
  );
}

/** Zegar rozmowy: czytelny z drugiego końca stołu. */
/** `quiet`: bez dźwięku Mafii (Pod przykrywką). */
export function Clock({ clock, quiet = false }: { clock: { msLeft: number | null }; quiet?: boolean }) {
  const deadline = useMemo(() => (clock.msLeft === null ? null : Date.now() + clock.msLeft), [clock]);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  const left = deadline === null ? null : Math.max(0, Math.ceil((deadline - now) / 1000));
  // Ostatnie pięć sekund rozmowy odbija się w blacie na każdym telefonie.
  useEffect(() => {
    if (left === null || left < 1 || left > 5) return;
    if (!quiet) play("tick");
    navigator.vibrate?.(VIBRATE.count);
  }, [left]);
  if (left === null) return null;
  return (
    <p key={left <= 10 ? left : "calm"} role="timer" aria-label={`Do głosowania ${left} s`} className={`${left <= 10 ? "animate-[mafia-tick_0.3s_ease-out]" : ""} text-center font-mono text-[72px] leading-none font-bold tracking-[-0.06em] tabular-nums ${left <= 10 ? "text-warning-text" : ""}`}>
      {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
    </p>
  );
}

/** Potwierdzenie, że serwer przyjął mój wybór: ptaszek wskakuje, a na resztę czeka już tylko tekst. */
export function Sealed({ children }: { children: string }) {
  return (
    <p className="flex min-h-13.5 w-full items-center justify-center gap-2 rounded-btn bg-raised px-3.5 text-center text-sm text-fg-muted" role="status">
      <Check size={20} weight="bold" className="shrink-0 animate-[stone-pop_0.35s_ease-out] text-success" aria-hidden />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

/** Treść karty. Drobna i przygaszona w każdej roli: czyta ją tylko osoba, która trzyma telefon. */
function Role({ v, nick, className }: { v: View; nick: (id: string) => string; className: string }) {
  const role = ROLES[v.role!];
  return (
    <span role="status" className={`flex flex-col gap-1.5 text-left text-[13px] leading-snug text-fg-muted animate-[mafia-peek_0.16s_var(--ease-settle)] ${className}`}>
      <span className="flex items-center gap-2 text-base leading-none font-bold"><role.icon size={18} aria-hidden />{role.name}</span>
      <span>{role.task}</span>
      {v.partners && <b className="wrap-anywhere">Z tobą: {v.partners.map(nick).join(", ")}</b>}
      {v.guarded && <b className="wrap-anywhere">Ostatnio: {nick(v.guarded)}</b>}
      {v.checks?.slice(-3).map((c) => <b key={c.day} className="wrap-anywhere">{nick(c.target)}: {c.mafia ? "mafia" : "nie mafia"}</b>)}
      {v.known?.slice(-2).map((k) => <b key={`${k.day}${k.card}`} className="wrap-anywhere">{resultText(k, nick)}</b>)}
      {v.card && <span className="border-t border-line-2 pt-1.5"><b>{KARTY[v.card].name}.</b> {KARTY[v.card].text} Zagrasz raz, w dzień.</span>}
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

/** Wynik: która strona wygrała i dopiero teraz, kto kim był. `live`: koniec na moich oczach, role odsłaniają się grupami, mafia ostatnia, razem około 2,4 s. */
export function MafiaSummary({ view: v, me, nick, color, live, onDone }: { view: View; me: string; nick: (id: string) => string; color: (id: string) => string | undefined; live: boolean; onDone: () => void }) {
  const [show] = useState(() => live && !calm());
  useEffect(() => {
    const done = setTimeout(onDone, show ? 2400 : 0);
    if (live) play("end");
    return () => clearTimeout(done);
  }, []);
  const town = v.won === "town";
  const won = !!v.role && (v.role === "mafia") !== town;
  const groups = v.roles && (["citizen", "doctor", "detective", "mafia"] as const).map((role) => ({ role, ids: v.players.filter((id) => v.roles![id] === role) }));
  const nose = v.guesses && mafiaBestNose(v.guesses, v.gone);
  const enter = show ? "animate-[row-in_0.22s_var(--ease-settle)_both]" : "";
  const after = (i: number): CSSProperties | undefined => (show ? { animationDelay: `${i < 3 ? 500 + i * 300 : 2000}ms` } : undefined);
  return (
    <section className="flex flex-col gap-2" aria-label="Wynik partii">
      <div className="flex items-center gap-3 rounded-tile px-4 py-4" style={{ backgroundColor: town ? sky.day : sky.night }}>
        <div className="min-w-0 flex-1">
          <h1 className={`origin-left text-[28px] leading-none font-extrabold tracking-[-0.03em] ${show ? "animate-[mafia-name_0.5s_var(--ease-settle)]" : ""}`}>{won ? "Wygrywacie!" : town ? "Wygrywa miasto" : "Wygrywa mafia"}</h1>
          <p className="mt-1.5 text-sm font-semibold">{town ? "Miasto pozbyło się całej mafii." : "Mafii jest już co najmniej tylu, co reszty."}</p>
        </div>
        {town ? <Sun size={44} weight="fill" className="shrink-0 text-paper" aria-hidden /> : <Knife size={44} weight="fill" className="shrink-0 text-paper" aria-hidden />}
      </div>
      {groups ? (
        <ul className="tile flex flex-col divide-y divide-line px-4 py-1">
          {groups.map(({ role, ids }, i) => {
            const { icon: Mark, many } = ROLES[role];
            return (
              <li key={role} className={`flex origin-left gap-3 py-2.5 ${show && role === "mafia" ? "animate-[mafia-name_0.5s_var(--ease-settle)_both]" : enter}`} style={after(i)}>
                <Mark size={22} className="mt-0.5 shrink-0 text-fg-muted" aria-hidden />
                <div className="min-w-0 flex-1">
                  <h2 className="text-xs text-fg-muted">{many}</h2>
                  <p className={`flex flex-wrap gap-x-3 gap-y-0.5 ${role === "mafia" ? "text-lg font-extrabold" : "text-sm"}`}>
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
