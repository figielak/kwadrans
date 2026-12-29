import { Check, Crown, Eye, ClockCounterClockwise, Skull, X } from "@phosphor-icons/react";
import { normalize, TAJNIACY_CLUE_MAX, tajniacyTeamsReady, type LobbyPlayer, type TajniacyCard as Card, type TajniacyTeam as Team, type TajniacyView as View } from "@kwadrans/games";
import { useRef, useState } from "react";
import { Sheet } from "../screens/ui.tsx";
import { TAJNIACY_TEAMS as ink } from "./colors.ts";

const teams = ["red", "blue"] as const;
const names = { red: "Czerwoni", blue: "Niebiescy", neutral: "Neutralny", assassin: "Zabójca" };
const mark = { red: "▲", blue: "●", neutral: "◆", assassin: "×" };
const tone = (kind: Card) => kind === "neutral" ? "var(--color-fg-muted)" : kind === "assassin" ? "var(--color-fg)" : ink[kind];
const teamLabel = (t: Team) => <span className="font-bold" style={{ color: ink[t] }}><span aria-hidden>{mark[t]}</span> {names[t]}</span>;

interface Props {
  view: View;
  players: LobbyPlayer[];
  me: string;
  canMove: boolean;
  onMove: (move: object) => void;
}

export function Tajniacy({ view: v, me, players, canMove, onMove }: Props) {
  const mine = players.find(p => p.id === me);
  const own = v.teams[me];
  const send = (type: string, extra = {}) => onMove({ type, ...extra, nonce: v.nonce, rev: v.rev });
  const primary = { backgroundColor: mine?.color, color: "var(--color-bg)" };
  const history = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [word, setWord] = useState("");
  const [count, setCount] = useState(1);
  const roster = (team: Team) => v.players.filter(id => v.teams[id] === team && !v.gone.includes(id));
  const person = (id: string) => players.find(p => p.id === id);
  const captain = own && v.captains[own] === me;
  const help = !own ? "Oglądasz" : captain ? "Szef wywiadu" : "Agent w terenie";

  if (v.phase === "teams") {
    const enough = teams.every(t => roster(t).length >= 2);
    const valid = tajniacyTeamsReady(v);
    return (
      <section className="flex flex-col gap-3">
        <p className="text-center text-sm text-fg-muted">W każdej drużynie potrzeba szefa i co najmniej jednego agenta.</p>
        <div className="grid grid-cols-2 gap-2">
          {teams.map(t => (
            <section key={t} className="tile min-w-0 px-2.5 pb-3" style={own === t ? { boxShadow: `inset 0 0 0 2px ${ink[t]}` } : undefined}>
              <button type="button" className="min-h-12 w-full text-sm press" disabled={!own} aria-pressed={own === t} onClick={() => own !== t && send("team", { team: t })}>
                {teamLabel(t)}
              </button>
              <ul className="flex max-h-40 flex-col gap-1 overflow-y-auto">
                {roster(t).map(id => (
                  <li key={id} className="flex min-h-7 shrink-0 items-center gap-1 text-sm">
                    {v.captains[t] === id ? <Crown size={16} weight="fill" className="shrink-0 text-gold" aria-label="Szef" /> :
                      <span className="mx-1 size-2 shrink-0 rounded-full" style={{ backgroundColor: person(id)?.color }} />}
                    <span className="truncate" title={person(id)?.nick}>{person(id)?.nick}</span>
                    {me === id && <span className="text-xs text-fg-muted">(ty)</span>}
                    {v.ready.includes(id) && <Check size={14} weight="bold" className="ml-auto shrink-0 text-success" aria-label="Gotowe" />}
                  </li>
                ))}
              </ul>
              {!v.captains[t] && <p className="mt-1 text-center text-xs text-fg-muted">Brakuje szefa</p>}
            </section>
          ))}
        </div>
        {own && <p className="text-center text-sm text-fg-muted">Dotknij nazwy, żeby zmienić drużynę.</p>}
        {own && (!v.captains[own] || captain) && (
          <button type="button" className="btn btn-ghost w-full" onClick={() => send("captain")}>
            <Crown size={20} />{captain ? "Oddaj rolę szefa" : "Zostań szefem"}
          </button>
        )}
        {own && valid && !v.ready.includes(me) ?
          <button type="button" className="btn w-full" style={primary} onClick={() => send("ready")}>Potwierdź skład</button> :
          <p role="status" className="text-center text-sm font-semibold">{!own ? "Oglądasz" : !enough ? "Podzielcie się na dwie drużyny" : !valid ? "Wybierzcie szefów wywiadu" : "Skład potwierdzony"}</p>}
      </section>
    );
  }

  const hint = v.history.at(-1);
  const guessing = v.phase === "guess" && canMove;
  const writing = v.phase === "clue" && canMove;
  const repeated = v.words.some((w, i) => !v.revealed[i] && normalize(w) === normalize(word));
  const letters = /^[a-ząćęłńóśźż]+$/iu.test(word.trim());
  const last = hint?.picks.at(-1);
  const over = v.phase === "over";
  return (
    <section className="-mt-2 flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center justify-between gap-1">
        {teams.map(t => (
          <div key={t} className="flex h-10 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-chip bg-surface text-[13px]"
            style={!over && t === v.active ? { boxShadow: `inset 0 -3px ${ink[t]}` } : undefined}>
            {teamLabel(t)}<span role="img" className="font-mono tabular-nums text-lg font-bold" aria-label={`Pozostało ${v.remaining[t]}`}>{v.remaining[t]}</span>
          </div>
        ))}
        <button type="button" className="btn-icon" aria-label="Historia wskazówek i składy" onClick={() => history.current?.showModal()}><ClockCounterClockwise size={23} /></button>
      </div>
      <div className="flex items-center justify-between gap-1 text-xs text-fg-muted">
        <span>{help}{own && <> · {teamLabel(own)}</>}</span>
        {v.key && <span className="flex items-center gap-1"><Eye size={14} /> Tajny klucz</span>}
      </div>
      <div className="grid grid-cols-5 gap-1" role="group" aria-label="Plansza">
        {v.words.map((w, i) => {
          const revealed = v.revealed[i];
          const kind = revealed ?? v.key?.[i];
          const selected = picked === i;
          const label = kind ? `${w}, ${names[kind]}${revealed ? ", odkryte" : ""}` : w;
          const content = (
            <>
              {kind && (
                <span aria-hidden className="absolute top-0.5 left-1/2 -translate-x-1/2 text-[10px] leading-none">
                  {kind === "assassin" ? <Skull weight="fill" size={14} /> : mark[kind]}
                </span>
              )}
              <span className={`block px-0.5 leading-none font-bold wrap-anywhere ${w.length >= 8 ? "text-[11px]" : w.length >= 6 ? "text-xs" : "text-sm"}`}>{w}</span>
              {revealed && <Check aria-hidden className="absolute bottom-0.5 left-1/2 -translate-x-1/2" size={13} weight="bold" />}
            </>
          );
          const cls = `relative flex h-[clamp(48px,calc((100dvh-400px)/5),68px)] min-w-0 items-center justify-center rounded-chip text-center ${revealed ? "text-bg" : "bg-raised"}`;
          const style = {
            backgroundColor: revealed ? tone(revealed) : undefined,
            color: kind && !revealed ? tone(kind) : undefined,
            boxShadow: selected ? `inset 0 0 0 3px ${mine?.color}` : kind && !revealed ? `inset 0 0 0 1px ${tone(kind)}` : undefined,
          };
          return guessing && !revealed ?
            <button type="button" key={i} style={style} className={`${cls} press`} aria-label={label} aria-pressed={selected} onClick={() => setPicked(selected ? null : i)}>{content}</button> :
            <div key={i} style={style} className={cls} role="img" aria-label={label}>{content}</div>;
        })}
      </div>
      {writing ? (
        <form className="flex flex-col gap-2" onSubmit={e => { e.preventDefault(); if (letters && !repeated) send("clue", { word: word.trim(), count }); }}>
          <div className="flex items-center gap-2">
            <input className="field min-h-12 min-w-0 flex-1" aria-label="Wskazówka" placeholder="Jedno słowo" maxLength={TAJNIACY_CLUE_MAX} value={word} autoComplete="off" onChange={e => setWord(e.target.value)} />
            <select className="field min-h-12 w-20" aria-label="Liczba haseł" value={count} onChange={e => setCount(Number(e.target.value))}>
              {Array.from({ length: v.remaining[v.active] }, (_, i) => <option key={i}>{i + 1}</option>)}
            </select>
          </div>
          {word && (!letters || repeated) && <p role="alert" className="text-sm text-warning-text">{repeated ? "To słowo jest na planszy" : "Użyj tylko liter"}</p>}
          <button type="submit" className="btn min-h-12 w-full disabled:opacity-50" style={primary} disabled={!letters || repeated}>Podaj wskazówkę</button>
        </form>
      ) : (
        <>
          {v.phase === "guess" && hint && (
            <div role="status" className="flex items-center justify-between gap-2 rounded-chip bg-surface px-3 py-2">
              <strong className="min-w-0 text-lg wrap-anywhere">{hint.word} · {hint.count}</strong>
              <span className="shrink-0 text-xs text-fg-muted">Próby: {v.guessesLeft}</span>
            </div>
          )}
          {guessing && hint ? (
            <div className="flex items-center gap-2">
              {hint.picks.length > 0 && <button type="button" className="btn btn-ghost" onClick={() => send("pass")}>Pas</button>}
              {picked === null ? <p className="flex min-h-12 flex-1 items-center justify-center text-sm text-fg-muted">Wybierz hasło na planszy</p> :
                <button type="button" className="btn min-w-0 flex-1" style={primary} onClick={() => send("guess", { index: picked })}>Odkryj „{v.words[picked]}”</button>}
            </div>
          ) : !over && (
            <p className="text-center text-sm text-fg-muted" role="status">
              {v.phase === "clue" ? `Wskazówkę podaje ${person(v.captains[v.active]!)?.nick ?? "nieobecny szef"}` : `Zgadują ${names[v.active].toLowerCase()}`}
            </p>
          )}
          {last !== undefined && !guessing && <p className="text-center text-sm">Odkryto „{v.words[last]}” · {names[v.revealed[last]!]}</p>}
        </>
      )}
      <Sheet dialogRef={history} label="Historia wskazówek i składy">
        <div className="flex items-center justify-between">
          <h2 className="section-title">Wskazówki</h2>
          <button type="button" className="btn-icon" aria-label="Zamknij" onClick={() => history.current?.close()}><X size={20} /></button>
        </div>
        <ol className="flex flex-col gap-2 pb-4">
          {[...v.history].reverse().map((h,i) => (
            <li key={i} className="rounded-chip bg-raised p-3 text-sm wrap-anywhere">
              {teamLabel(h.team)} · <b>{h.word} {h.count}</b>
              <p>{h.picks.map(j => v.words[j]).join(", ") || "Bez strzału"}</p>
            </li>
          ))}
          {!hint && <li>Nie było jeszcze wskazówek.</li>}
        </ol>
        {teams.map(t => <p key={t} className="py-1 text-sm wrap-anywhere">{teamLabel(t)} · {roster(t).map(p => `${person(p)?.nick}${v.captains[t] === p ? " (szef)" : ""}`).join(", ")}</p>)}
      </Sheet>
    </section>
  );
}

export function TajniacySummary({ view: v, me, nick }: { view: View; me: string; nick: (id: string) => string }) {
  const team = v.won!;
  const last = v.history.at(-1)!;
  const index = last.picks.at(-1)!;
  const reason = v.revealed[index] === "assassin" ? "Zabójca" : last.team === team ? "Ostatni agent" : "Rywal odkrył ostatniego agenta";
  return (
    <section className="flex flex-col gap-2" aria-label="Wynik partii">
      <h1 className="text-3xl font-extrabold" style={{ color: ink[team] }}>{v.teams[me] === team ? "Wygrywacie!" : `Wygrywają ${names[team].toLowerCase()}`}</h1>
      <p className="text-sm text-fg-muted">{reason} · <strong className="text-fg">{v.words[index]}</strong></p>
      {[team, ...teams.filter(t => t !== team)].map(t => (
        <div key={t} className="tile p-3">
          <div className="flex items-center justify-between">
            {teamLabel(t)}
            <span className="font-mono tabular-nums text-xs">Pozostało {v.remaining[t]}</span>
          </div>
          <p className="mt-1 text-sm wrap-anywhere">
            {v.players.filter(p => v.teams[p] === t && !v.gone.includes(p)).map(id => nick(id) + (id === me ? " (ty)" : "")).join(", ")}
          </p>
        </div>
      ))}
    </section>
  );
}
