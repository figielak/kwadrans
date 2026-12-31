import { ArrowLeft, CaretRight, Crown, Fire, PencilSimple, Play, SmileySticker, Trophy } from "@phosphor-icons/react";
import { GAMES, type HistoryRow, initials, lookOr, SOLO_GAME_IDS, nickKey, type Profile as ProfileData, type RecordRow, standing } from "@kwadrans/games";
import { useEffect, useState } from "react";
import { fetchHistory, fetchProfile, fetchRecords, savedLook, saveLook } from "../net.ts";
import { Bust } from "./Bust.tsx";
import { Changelog, VERSION } from "./Changelog.tsx";
import { ICONS } from "./Lobby.tsx";
import { useLookEditor } from "./LookSheet.tsx";
import { highlight, historyLine, matchesWord, resultOf, since } from "./profile.ts";
import { formatBest, plural, ShowAll } from "./Records.tsx";
import { Screen } from "./ui.tsx";

const PAGE = 20;
const GAMES_SHOWN = 5;
/** Gra z wygranymi do policzenia; w pozostałych liczą się same partie. */
const isMain = (id: string) => (GAMES[id]?.minPlayers ?? 1) > 1;

/**
 * Profil gracza po nicku, publiczny jak rankingi. Rywala otwiera się z listy „Z kim grasz”, a „Wróć” cofa o jeden profil.
 * `me` to mój nick: przy własnym profilu pojawia się „Zmień nick” (o ile ekran ją obsługuje).
 */
/** `changelog`: stopka z wersją i „Co nowego”, tylko na własnym profilu. */
export function Profile({ nick, me, dropped = false, onBack, onEditNick, changelog = false }: { nick: string; me: string | null; dropped?: boolean; onBack: () => void; onEditNick?: () => void; changelog?: boolean }) {
  const [stack, setStack] = useState([nick]);
  const current = stack.at(-1)!;
  const own = !!me && nickKey(me) === nickKey(current);
  return (
    <ProfileView
      // Ten sam gracz może stać na ścieżce dwa razy (Bartek, Ola, Bartek), więc wizytę rozpoznaje też głębokość.
      key={`${stack.length}:${nickKey(current)}`}
      visit={`${stack.length}:${nickKey(current)}`}
      nick={current}
      dropped={dropped}
      onBack={() => (stack.length > 1 ? setStack(stack.slice(0, -1)) : onBack())}
      onEditNick={own ? onEditNick : undefined}
      changelog={own && changelog}
      onOpen={(next) => setStack([...stack, next])}
      own={own}
    />
  );
}

function ProfileView({ visit, nick, own, dropped, onBack, onEditNick, changelog, onOpen }: {
  visit: string;
  nick: string;
  own: boolean;
  dropped: boolean;
  onBack: () => void;
  onEditNick?: () => void;
  changelog: boolean;
  onOpen: (nick: string) => void;
}) {
  /** undefined do odpowiedzi, null: brak partii, false: serwer nie odpowiada. */
  const [profile, setProfile] = useState<ProfileData | null | false>();
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  /** undefined do odpowiedzi serwera, null, gdy nie odpowie. */
  const [records, setRecords] = useState<Record<string, RecordRow[]> | null>();
  const [allGames, setAllGames] = useState(false);
  const [allRecords, setAllRecords] = useState(false);
  /** „Co nowego” otwarte z profilu: dane i doczytana historia zostają na powrót. */
  const [news, setNews] = useState(false);
  const [look, setLook] = useState(() => lookOr(savedLook(), nick));
  // Kolor należy do pokoju, więc tutaj postać jest szara.
  const [editor, editLook] = useLookEditor(look, "var(--color-fg-muted)", (next) => {
    saveLook(next);
    setLook(next);
  });

  useEffect(() => {
    fetchProfile(nick).then(setProfile);
    fetchHistory(nick).then((rows) => {
      setHistory(rows ?? []);
      setMore(rows?.length === PAGE);
    });
    fetchRecords().then(setRecords);
  }, [nick]);

  async function older() {
    setLoading(true);
    const rows = await fetchHistory(nick, history.at(-1)?.id);
    setLoading(false);
    if (!rows) return;
    setHistory([...history, ...rows]);
    setMore(rows.length === PAGE);
  }

  if (news) return <Changelog onBack={() => setNews(false)} />;

  const shownNick = profile ? profile.nick : nick;
  const places = SOLO_GAME_IDS.flatMap((id) => {
    const at = records && standing(records[id] ?? [], shownNick, GAMES[id].record!);
    return at ? [{ id, ...at }] : [];
  }).sort((a, b) => a.place - b.place || b.of - a.of);
  const led = places.filter((p) => p.place === 1).map((p) => GAMES[p.id].name);
  const best = profile && highlight(profile, led, own);

  return (
    <Screen name={`profile:${visit}`} dropped={dropped}>
      <button type="button" className="-ml-2 flex min-h-12 items-center gap-1.5 self-start px-2 text-sm text-fg-muted" onClick={onBack}>
        <ArrowLeft size={16} weight="bold" aria-hidden />
        Wróć
      </button>
      <header className="flex items-center gap-3">
        {own ? (
          <span className="flex size-16 shrink-0 items-end justify-center overflow-hidden rounded-full bg-raised">
            <Bust look={look} color="var(--color-fg-muted)" className="size-14" />
          </span>
        ) : (
          <span className="grid size-16 shrink-0 place-items-center rounded-full bg-raised text-[28px] font-extrabold" aria-hidden>
            {initials([shownNick])[0]}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="screen-title wrap-anywhere">{shownNick}</h1>
          {profile && (
            <p className="flex flex-wrap gap-x-3 text-sm text-fg-muted">
              <span>Gra od {since(profile.firstAt)}</span>
              <span>{plural(profile.days, "dzień", "dni", "dni")} gry</span>
            </p>
          )}
        </div>
        {onEditNick && (
          <button type="button" className="btn btn-ghost size-12 min-h-12 shrink-0 self-start p-0" aria-label="Zmień nick" onClick={onEditNick}>
            <PencilSimple size={20} aria-hidden />
          </button>
        )}
      </header>
      {editor}
      {/* Tylko z ekranu głównego: w pokoju postać zmienia się w lobby, żeby reszta od razu ją widziała. */}
      {onEditNick && (
        <button type="button" className="btn btn-ghost w-full" onClick={editLook}>
          <SmileySticker size={20} aria-hidden />
          Zmień postać
        </button>
      )}

      {profile === undefined && (
        <p role="status" aria-busy className="text-fg-muted">
          Wczytywanie…
        </p>
      )}
      {profile === false && <p role="status" className="text-fg-muted">Nie udało się wczytać profilu. Spróbuj za chwilę.</p>}
      {profile === null && (
        <p className="text-sm text-fg-muted">{own ? "Nie masz jeszcze żadnej partii. Zagraj, a tu pojawi się twoja historia." : "Ten nick nie ma jeszcze żadnej partii."}</p>
      )}
      {/* Tylko z ekranu głównego (tam jest „Zmień nick”): powrót prowadzi wprost do wyboru gry. */}
      {profile === null && onEditNick && (
        <button type="button" className="btn btn-ghost w-full" onClick={onBack}>
          <Play size={18} weight="fill" aria-hidden />
          Wróć do wyboru gry
        </button>
      )}

      {profile && (
        <>
          {/* Rekordy dochodzą osobno: do ich odpowiedzi miejsce stoi puste, żeby nic nie skakało ani się nie podmieniało. */}
          {records === undefined ? (
            <div className="min-h-20 rounded-tile bg-raised" aria-hidden />
          ) : (
            best && (
              <section className="flex min-h-20 items-center gap-3 rounded-tile bg-raised px-4 py-3" aria-label="Największe osiągnięcie">
                <Crown size={32} weight="fill" className="shrink-0 text-gold" aria-hidden />
                <div className="flex min-w-0 flex-col gap-0.5 leading-tight">
                  <p className="text-[22px] leading-tight font-extrabold tracking-[-0.02em]">{best.text}</p>
                  <p className="text-sm text-fg-muted">{best.detail}</p>
                </div>
              </section>
            )
          )}
          <dl className="grid grid-cols-3 gap-1.5">
            {[
              { label: "Partie", value: String(profile.matches) },
              { label: "Wygrane wieczory", value: String(profile.evenings.won), of: profile.evenings.played },
              { label: "Seria 1. miejsc", value: String(profile.bestStreak) },
            ].map((item) => (
              <div key={item.label} className="flex flex-col justify-between gap-1 rounded-chip bg-surface px-2.5 py-2">
                <dt className="text-[11px] leading-tight font-semibold text-fg-muted">{item.label}</dt>
                <dd className="font-mono text-lg leading-tight font-bold tabular-nums">
                  {item.value}
                  {item.of !== undefined && <span className="text-xs font-normal text-fg-muted"> z {item.of}</span>}
                </dd>
              </div>
            ))}
          </dl>
          {profile.daily?.total > 0 && (
            <p className="flex flex-wrap items-center gap-2 text-sm text-fg-muted">
              Wyzwanie dnia
              {profile.daily.streak >= 2 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-bold text-accent">
                  <Fire size={14} weight="fill" aria-hidden />
                  Seria <span className="font-mono text-[11px] tabular-nums">{profile.daily.streak}</span> dni
                </span>
              )}
              <span>
                łącznie <span className="font-mono text-[13px] tabular-nums">{profile.daily.total}</span> {profile.daily.total === 1 ? "dzień" : "dni"}
              </span>
            </p>
          )}

          {profile.games.length > 0 && (
            <section className="flex flex-col gap-1" aria-labelledby="profile-games">
              <div className="flex items-center justify-between gap-3">
                <h2 id="profile-games" className="section-title">
                  Gry
                </h2>
                {profile.games.length > GAMES_SHOWN && (
                  <ShowAll open={allGames} controls="profile-games-list" what="gry" onClick={() => setAllGames(!allGames)} />
                )}
              </div>
              {profile.games.some((g) => isMain(g.gameId)) && (
                <p className="flex items-center justify-end gap-1 px-3.5 text-xs text-fg-muted" aria-hidden>
                  <Trophy size={14} weight="fill" /> wygrane z partii
                </p>
              )}
              <ul id="profile-games-list" className="flex flex-col divide-y divide-line rounded-tile bg-surface px-3.5">
                {(allGames ? profile.games : profile.games.slice(0, GAMES_SHOWN)).map((g) => {
                  const GameIcon = ICONS[g.gameId] ?? Play;
                  return (
                    <li key={g.gameId} className="flex min-h-12 items-center gap-3 py-1.5">
                      <GameIcon size={20} className="shrink-0 text-fg-muted" aria-hidden />
                      <span className="min-w-0 flex-1 truncate">{GAMES[g.gameId]?.name ?? g.gameId}</span>
                      {isMain(g.gameId) ? (
                        <span role="img" className="flex items-center gap-1.5 font-mono text-[13px] tabular-nums" aria-label={`${g.wins} wygranych z ${g.played} partii`}>
                          <Trophy size={14} weight="fill" className="text-fg-muted" aria-hidden />
                          <span>
                            {g.wins} z {g.played}
                          </span>
                        </span>
                      ) : (
                        <span className="font-mono text-[13px] tabular-nums">{matchesWord(g.played)}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {places.length > 0 && (
            <section className="flex flex-col gap-1" aria-labelledby="profile-records">
              <div className="flex items-center justify-between gap-3">
                <h2 id="profile-records" className="section-title">
                  Rekordy <span className="font-mono text-sm font-normal text-fg-muted tabular-nums">{places.length}</span>
                </h2>
                {places.length > GAMES_SHOWN && <ShowAll open={allRecords} controls="profile-records-list" what="rekordy" onClick={() => setAllRecords(!allRecords)} />}
              </div>
              <ul id="profile-records-list" className="flex flex-col divide-y divide-line rounded-tile bg-surface px-3.5">
                {(allRecords ? places : places.slice(0, GAMES_SHOWN)).map((p) => {
                  const GameIcon = ICONS[p.id] ?? Play;
                  return (
                    <li key={p.id} className="flex min-h-12 items-center gap-3 py-1.5">
                      <GameIcon size={20} className="shrink-0 text-fg-muted" aria-hidden />
                      <span className="min-w-0 flex-1 truncate">{GAMES[p.id].name}</span>
                      <span className="flex shrink-0 items-center gap-1 text-sm text-fg-muted">
                        {p.place === 1 ? <Crown size={14} weight="fill" className="text-gold" aria-label="1. miejsce" /> : `${p.place}.`} z {p.of}
                      </span>
                      <span className="shrink-0 text-right font-mono text-[13px] whitespace-nowrap tabular-nums">{formatBest(p.id, p.best)}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {profile.rivals.length > 0 && (
            <section className="flex flex-col gap-1" aria-labelledby="profile-rivals">
              <h2 id="profile-rivals" className="flex items-baseline justify-between gap-3">
                <span className="section-title">{own ? "Z kim grasz" : "Z kim gra"}</span>
                <span className="text-xs text-fg-muted">wyżej : niżej</span>
              </h2>
              <ul className="flex flex-col divide-y divide-line rounded-tile bg-surface px-3.5">
                {profile.rivals.map((r) => (
                  <li key={r.key}>
                    <button type="button" data-spot={r.key} className="flex min-h-12 w-full items-center gap-3 py-1.5 text-left" onClick={() => onOpen(r.nick)}>
                      <span className="flex min-w-0 flex-1 flex-col leading-tight">
                        <span className="truncate">{r.nick}</span>
                        <span className="text-xs text-fg-muted">
                          {matchesWord(r.matches)}
                          {r.ties > 0 && ` · ${plural(r.ties, "remis", "remisy", "remisów")}`}
                        </span>
                      </span>
                      <span role="img" className="font-mono text-sm font-bold tabular-nums" aria-label={`${r.wins} razy wyżej, ${r.losses} razy niżej`}>
                        {r.wins} : {r.losses}
                      </span>
                      <CaretRight size={14} className="shrink-0 text-fg-muted" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {history.length > 0 && (
            <section className="flex flex-col gap-1" aria-labelledby="profile-history">
              <h2 id="profile-history" className="section-title">
                Historia
              </h2>
              <ol className="flex flex-col divide-y divide-line rounded-tile bg-surface px-3.5">
                {history.map((m) => {
                  const GameIcon = ICONS[m.gameId] ?? Play;
                  const result = resultOf(m, formatBest);
                  return (
                    <li key={m.id} className="flex min-h-12 items-center gap-3 py-1.5">
                      <GameIcon size={20} className="shrink-0 text-fg-muted" aria-hidden />
                      <span className="flex min-w-0 flex-1 flex-col leading-tight">
                        <span className="truncate">{GAMES[m.gameId]?.name ?? m.gameId}</span>
                        <span className="truncate text-xs text-fg-muted">{historyLine(m, shownNick)}</span>
                      </span>
                      <span className={`flex shrink-0 items-center gap-1 text-sm ${result.muted ? "text-fg-muted" : "font-semibold"}`}>
                        {result.crown && <Crown size={14} weight="fill" className="text-gold" aria-hidden />}
                        <span className={result.mono ? "font-mono tabular-nums" : ""}>{result.text}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
              {more && (
                <button type="button" className="btn btn-ghost w-full" disabled={loading} onClick={older}>
                  {loading ? "Wczytywanie…" : "Pokaż starsze"}
                </button>
              )}
            </section>
          )}
        </>
      )}

      {changelog && (
        <footer className="mt-auto flex justify-center">
          <button type="button" data-spot="wersja" className="min-h-12 px-2 text-sm text-fg-muted" onClick={() => setNews(true)}>
            Wersja <span className="font-mono text-[13px] tabular-nums">{VERSION}</span> · Co nowego
          </button>
        </footer>
      )}
    </Screen>
  );
}
