import { ROOM_CODE_ALPHABET, type RybyPlayerState } from "@kwadrans/games";
import { ArrowLeft, ArrowsClockwise, Copy, Question as QuestionMark } from "@phosphor-icons/react";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useShare } from "../screens/share.tsx";
import { Sheet, StickyBar } from "../screens/ui.tsx";
import { VIBRATE } from "../vibrate.ts";
import { RYBY_SCENES } from "./colors.ts";
import { Film, type Frame } from "./RybyFilm.tsx";
import { reducedMotion } from "./rybyFx.ts";
import { BACKDROP, PANEL_IN, sceneTime } from "./rybyKamera.ts";
import { CODE_LENGTH, Karta, PoleKodu } from "./RybyKarta.tsx";
import { drawPlace } from "./rybyKrajobraz.ts";
import { rybyNet, writePending } from "./rybyNet.ts";
import { KeepCode, Odejscie, PoCoKod, Question, worth } from "./RybyPytanie.tsx";

const clean = (text: string) => [...text.toUpperCase()].filter((c) => ROOM_CODE_ALPHABET.includes(c)).join("").slice(0, CODE_LENGTH);

const REFUSED = { wrong: "Nie ma takiego kodu. Sprawdź znaki i spróbuj jeszcze raz.", limit: "Za dużo złych kodów. Spróbuj za godzinę." } as const;
type Ask = "renew" | "switch" | "others";
/** Karta najpierw pokazuje, czyja jest, a potem sama odwraca się na kod. */
const FLIP_MS = 650;

type Props = {
  /** Null: na tym urządzeniu nie ma jeszcze postępu. */
  state: RybyPlayerState | null;
  onBack: () => void;
  /** Urządzenie ma od teraz ten profil; null po odłączeniu. */
  onProfile: (state: RybyPlayerState | null) => void;
  onError: (error: unknown) => void;
};

/** Przenosiny kodem. Zanim urządzenie zostawi swój profil, gracz widzi kod, pod którym ten profil zostaje. */
export function RybyKod({ state, onBack, onProfile, onError }: Props) {
  const [code, setCode] = useState<string | null>(null);
  const [side, setSide] = useState(reducedMotion);
  const [stamp, setStamp] = useState(0);
  const [typed, setTyped] = useState("");
  const [refused, setRefused] = useState<string | null>(null);
  /** Każda odmowa to nowe potrząśnięcie pól. */
  const [misses, setMisses] = useState(0);
  const [ask, setAsk] = useState<Ask>("renew");
  const [leaving, setLeaving] = useState(false);
  const [arrived, setArrived] = useState<RybyPlayerState | null>(null);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const sheet = useRef<HTMLDialogElement | null>(null);
  const why = useRef<HTMLDialogElement | null>(null);
  const { element, copy } = useShare();
  const known = !!state;
  const late = () => setSlow(true);

  /** Jedna prośba naraz; `null`, gdy się nie udała i ekran zmienia właściciel. */
  const run = async <T,>(job: () => Promise<T>): Promise<{ value: T } | null> => {
    setBusy(true);
    try {
      return { value: await job() };
    } catch (error) {
      onError(error);
      return null;
    } finally {
      setBusy(false);
      setSlow(false);
    }
  };

  useEffect(() => {
    if (!known) return;
    let alive = true;
    const flip = setTimeout(() => setSide(true), FLIP_MS);
    rybyNet.code(() => alive && setSlow(true)).then(
      (mine) => {
        if (!alive) return;
        setCode(mine);
        setSlow(false);
      },
      (error) => alive && onError(error),
    );
    return () => {
      alive = false;
      clearTimeout(flip);
    };
    // Kod wczytuje się raz, na wejściu.
  }, [known]);

  const refuse = (why: string) => {
    navigator.vibrate?.(VIBRATE.mistake);
    setRefused(why);
    setMisses(misses + 1);
  };
  /** Kod mogło zmienić inne urządzenie, więc przed rozstaniem z profilem pytamy o świeży. */
  const open = async (next: Ask) => {
    if (next === "switch") {
      const fresh = await run(() => rybyNet.code(late));
      if (!fresh) return;
      setCode(fresh.value);
      if (fresh.value === typed) return refuse("To kod tego urządzenia.");
    }
    setAsk(next);
    sheet.current?.showModal();
  };
  const close = () => sheet.current?.close();

  const link = async () => {
    const got = await run(() => rybyNet.link(typed, late));
    close();
    if (!got) return;
    if (typeof got.value === "string") return refuse(REFUSED[got.value]);
    // Od tej chwili urządzenie ma już nową kartę, także gdy gracz zamknie stronę na powitaniu.
    writePending(null);
    navigator.vibrate?.(VIBRATE.stamp);
    scrollTo(0, 0);
    setArrived(got.value);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (typed.length < CODE_LENGTH || busy) return;
    void (known ? open("switch") : link());
  };
  const change = async (job: () => Promise<string>) => {
    const got = await run(job);
    close();
    if (!got) return;
    setStamp(0);
    setSide(true);
    setCode(got.value);
  };
  /** Potwierdza pieczątka na karcie, więc bez komunikatu u góry. */
  const copyCode = async () => {
    if (!code || (await copy(code, "")) !== "copied") return;
    navigator.vibrate?.(VIBRATE.stamp);
    setSide(true);
    setStamp((n) => n + 1);
  };

  const full = typed.length === CODE_LENGTH;
  const offline = slow && (
    <p className="text-center text-sm font-semibold" role="status">
      Brak połączenia, próbuję dalej…
    </p>
  );

  if (arrived)
    return (
      <>
        <Dusk />
        <div className={`mt-10 text-center ${PANEL_IN}`} role="status">
          <h1 className="text-4xl leading-tight font-extrabold tracking-tight">Witaj, {arrived.nick}</h1>
          <p className="mt-1 font-semibold">Twoja karta jest już na tym urządzeniu.</p>
        </div>
        <div className="mt-6 rotate-0 transition-[rotate,translate,opacity] duration-500 ease-settle starting:-translate-y-80 starting:rotate-12 starting:opacity-0">
          <Karta state={arrived} arriving />
        </div>
        <StickyBar className="mt-auto">
          <button type="button" className="btn btn-primary w-full" onClick={() => onProfile(arrived)}>
            Do portu
          </button>
        </StickyBar>
      </>
    );

  return (
    <>
      <Dusk />
      {element}
      <div className="-mt-2 flex min-h-12 items-center gap-3">
        <button type="button" className="press flex min-h-12 items-center gap-1.5 rounded-btn bg-bg/85 px-3.5 text-sm" disabled={busy} onClick={onBack}>
          <ArrowLeft size={16} weight="bold" aria-hidden />
          Wróć
        </button>
        <h1 className="text-xl font-extrabold tracking-tight whitespace-nowrap">{known ? "Przenieś postęp" : "Mam kod"}</h1>
        {known && (
          <button type="button" className="press ml-auto grid size-12 shrink-0 place-items-center rounded-icon bg-bg/85" aria-label="Po co jest kod?" onClick={() => why.current?.showModal()}>
            <QuestionMark size={22} weight="bold" aria-hidden />
          </button>
        )}
      </div>
      {offline}
      {known && (
        <section className="grid gap-2.5" aria-label="Twój kod">
          <button type="button" className="press relative block w-full text-left" aria-label={side ? "Pokaż przód karty" : "Pokaż kod na karcie"} onClick={() => setSide(!side)}>
            <Karta state={state} back={{ code, stamp, shown: side }} />
          </button>
          {/* Przycisk z kartą ma własną nazwę, więc kod dla czytnika stoi osobno. */}
          <p className="sr-only" role="status">
            {code && `Twój kod: ${[...code].join(" ")}`}
            {stamp > 0 && ". Skopiowano"}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-ghost bg-bg" disabled={busy || !code} onClick={() => void open("renew")}>
              <ArrowsClockwise size={18} weight="bold" aria-hidden />
              Nowy kod
            </button>
            <button type="button" className={`btn ${full ? "btn-ghost bg-bg" : "btn-primary"}`} disabled={!code} onClick={() => void copyCode()}>
              <Copy size={18} weight="bold" aria-hidden />
              Kopiuj
            </button>
          </div>
        </section>
      )}
      <form className={`tile grid gap-3 p-4 ${known ? "" : "mt-6"}`} onSubmit={submit}>
        <label htmlFor="ryby-code" className="font-bold">
          Kod z innego urządzenia
        </label>
        <PoleKodu
          id="ryby-code"
          value={typed}
          error={!!refused}
          misses={misses}
          onChange={(text) => {
            const next = clean(text);
            if (next.length > typed.length) navigator.vibrate?.(VIBRATE.letter);
            setTyped(next);
            setRefused(null);
          }}
        />
        {!known && !refused && <p className="text-sm text-fg-muted">Znajdziesz go na drugim urządzeniu: w porcie dotknij „Postęp”.</p>}
        {refused && (
          <p id="ryby-code-error" className="text-sm font-semibold text-warning-text" role="alert">
            {refused}
          </p>
        )}
        <button type="submit" className={`btn ${full ? "btn-primary" : "btn-ghost"}`} disabled={busy || !full}>
          Wczytaj postęp
        </button>
      </form>
      {!known && (
        <section className="tile grid gap-3 p-4" aria-labelledby="po-co-kod">
          <h2 id="po-co-kod" className="font-bold">
            Po co jest kod?
          </h2>
          <PoCoKod />
        </section>
      )}
      <Sheet dialogRef={why} label="Po co jest kod?">
        <div className="grid gap-4">
          <h2 className="text-xl font-extrabold">Po co jest kod?</h2>
          <PoCoKod />
          <button type="button" className="btn btn-primary" onClick={() => why.current?.close()}>
            Jasne
          </button>
        </div>
      </Sheet>
      {known && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-ghost bg-bg px-2 text-sm" disabled={busy} onClick={() => void open("others")}>
            Wyloguj inne urządzenia
          </button>
          <button type="button" className="btn btn-ghost bg-bg px-2 text-sm" disabled={busy} onClick={() => setLeaving(true)}>
            Odłącz to urządzenie
          </button>
        </div>
      )}
      {leaving && state && <Odejscie state={state} title="Odłączyć to urządzenie?" go="Odłącz" onCopy={copy} onClose={() => setLeaving(false)} onLeft={() => onProfile(null)} onError={onError} />}
      <Sheet dialogRef={sheet} label="Potwierdź">
        <div className="grid gap-3 text-center">
          {ask === "renew" && (
            <Question title="Zmienić kod?" stay="Zostaw stary" go="Nowy kod" busy={busy} onStay={close} onGo={() => void change(() => rybyNet.renewCode(late))}>
              <p>Stary kod przestanie działać. Podłączone urządzenia zostaną.</p>
            </Question>
          )}
          {ask === "others" && (
            <Question title="Wylogować inne urządzenia?" stay="Anuluj" go="Wyloguj" busy={busy} onStay={close} onGo={() => void change(() => rybyNet.unlinkOthers(late))}>
              <p>Postęp zostanie tylko tutaj. Dostaniesz też nowy kod, a stary przestanie działać.</p>
            </Question>
          )}
          {ask === "switch" && state && (
            <Question title="Zamienić kartę?" stay="Zostań" go="Zamień" busy={busy || !code} onStay={close} onGo={() => void link()}>
              <p className="text-pretty">
                Wczytasz kartę spod kodu <span className="font-mono whitespace-nowrap tabular-nums">{typed}</span>. Obecna ({worth(state)}) zniknie z tego urządzenia i wrócisz do niej tylko tym kodem. <b>Zapisz go teraz</b>:
              </p>
              <KeepCode code={code} onCopy={copy} />
              <p className="text-sm text-fg-muted">Postępy się nie połączą.</p>
            </Question>
          )}
          {offline}
        </div>
      </Sheet>
    </>
  );
}

/** Staw o zachodzie pod panelami, przygaszony, żeby karta była najjaśniejsza. */
function Dusk() {
  const draw = useCallback<Frame>((c, { width, height, ink }) => {
    drawPlace(c, "staw", { width, height, horizon: height * 0.3, top: 0, above: 0, below: 0, shift: 0, zoom: 1, play: 0 }, sceneTime());
    c.globalAlpha = 0.38;
    c.fillStyle = RYBY_SCENES.veil;
    c.fillRect(0, 0, width, height);
    const floor = c.createLinearGradient(0, height * 0.5, 0, height);
    floor.addColorStop(0, `${ink.bg}00`);
    floor.addColorStop(1, ink.bg);
    c.globalAlpha = 1;
    c.fillStyle = floor;
    c.fillRect(0, 0, width, height);
  }, []);
  return <Film draw={draw} still={reducedMotion} className={`${BACKDROP} -z-1`} />;
}
