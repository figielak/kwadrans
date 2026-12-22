import { ROOM_CODE_ALPHABET, type RybyPlayerState } from "@kwadrans/games";
import { ArrowLeft, Copy } from "@phosphor-icons/react";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { plural } from "../screens/format.ts";
import { useShare } from "../screens/share.tsx";
import { Sheet } from "../screens/ui.tsx";
import { rybyNet } from "./rybyNet.ts";
import { money } from "./rybySklep.ts";

/** Długość kodu z serwera (`CODE_LENGTH` w apps/server/src/ryby.ts). */
const LENGTH = 6;
const clean = (text: string) => [...text.toUpperCase()].filter((c) => ROOM_CODE_ALPHABET.includes(c)).join("").slice(0, LENGTH);

const REFUSED = { wrong: "Nie ma takiego kodu. Sprawdź znaki i spróbuj jeszcze raz.", limit: "Za dużo złych kodów. Spróbuj za godzinę." } as const;
type Ask = "renew" | "switch" | "unlink" | "others";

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
  const [typed, setTyped] = useState("");
  const [refused, setRefused] = useState<string | null>(null);
  const [ask, setAsk] = useState<Ask>("renew");
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const sheet = useRef<HTMLDialogElement | null>(null);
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
    rybyNet.code(() => alive && setSlow(true)).then(
      (mine) => {
        if (!alive) return;
        setCode(mine);
        setSlow(false);
      },
      (error) => alive && onError(error),
    );
    return () => void (alive = false);
    // Kod wczytuje się raz, na wejściu.
  }, [known]);

  /** Kod mogło zmienić inne urządzenie, więc przed rozstaniem z profilem pytamy o świeży. */
  const open = async (next: Ask) => {
    if (next === "switch" || next === "unlink") {
      const fresh = await run(() => rybyNet.code(late));
      if (!fresh) return;
      setCode(fresh.value);
      if (next === "switch" && fresh.value === typed) return setRefused("To kod tego urządzenia.");
    }
    setAsk(next);
    sheet.current?.showModal();
  };
  const close = () => sheet.current?.close();

  const link = async () => {
    const got = await run(() => rybyNet.link(typed, late));
    close();
    if (!got) return;
    if (typeof got.value === "string") setRefused(REFUSED[got.value]);
    else onProfile(got.value);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (typed.length < LENGTH || busy) return;
    void (known ? open("switch") : link());
  };
  const change = async (job: () => Promise<string>) => {
    const got = await run(job);
    close();
    if (got) setCode(got.value);
  };
  const unlink = async () => {
    const got = await run(() => rybyNet.unlink(late));
    if (got) onProfile(null);
  };

  const mine = state && `${plural(state.save.coins, "moneta", "monety", "monet").replace(/^\S+/, money(state.save.coins))} i ${plural(state.album.length, "gatunek", "gatunki", "gatunków")}`;
  const full = typed.length === LENGTH;
  const offline = slow && (
    <p className="text-center text-sm font-semibold" role="status">
      Brak połączenia, próbuję dalej…
    </p>
  );

  return (
    <>
      {element}
      <button type="button" className="-ml-2 flex min-h-12 items-center gap-1.5 self-start px-2 text-sm text-fg-muted" disabled={busy} onClick={onBack}>
        <ArrowLeft size={16} weight="bold" aria-hidden />
        Wróć
      </button>
      <h1 className="screen-title">Przenieś postęp</h1>
      {offline}
      {known && (
        <section className="tile grid gap-3 p-4">
          <h2 className="label">Twój kod</h2>
          <Code code={code} />
          <p className="text-sm text-fg-muted">Wpisz go na drugim urządzeniu. Uratuje też postęp, gdy przeglądarka wyczyści dane. Kto zna kod, gra twoim postępem.</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-ghost" disabled={busy || !code} onClick={() => void open("renew")}>
              Nowy kod
            </button>
            <button type="button" className={`btn ${full ? "btn-ghost" : "btn-primary"}`} disabled={!code} onClick={() => code && void copy(code, "Skopiowano kod")}>
              <Copy size={18} weight="bold" aria-hidden />
              Kopiuj
            </button>
          </div>
        </section>
      )}
      <form className="tile grid gap-3 p-4" onSubmit={submit}>
        <label htmlFor="ryby-code" className="label">
          Kod z innego urządzenia
        </label>
        <input
          id="ryby-code"
          className="field text-center font-mono font-bold tracking-widest uppercase tabular-nums"
          value={typed}
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={!!refused}
          aria-describedby={refused ? "ryby-code-error" : undefined}
          onChange={(e) => {
            setTyped(clean(e.target.value));
            setRefused(null);
          }}
        />
        {!known && <p className="text-sm text-fg-muted">Znajdziesz go na drugim urządzeniu: w porcie dotknij „Postęp”.</p>}
        {refused && (
          <p id="ryby-code-error" className="text-sm font-semibold text-warning-text" role="alert">
            {refused}
          </p>
        )}
        <button type="submit" className={`btn ${full ? "btn-primary" : "btn-ghost"}`} disabled={busy || !full}>
          Wczytaj postęp
        </button>
      </form>
      {known && (
        <div className="grid gap-2">
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void open("others")}>
            Wyloguj pozostałe urządzenia
          </button>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void open("unlink")}>
            Odłącz to urządzenie
          </button>
        </div>
      )}
      <Sheet dialogRef={sheet} label="Potwierdź">
        <div className="grid gap-3 text-center">
          {ask === "renew" && (
            <Question title="Zmienić kod?" stay="Zostaw stary" go="Nowy kod" busy={busy} onStay={close} onGo={() => void change(() => rybyNet.renewCode(late))}>
              <p>Stary kod przestanie działać. Podłączone urządzenia zostaną.</p>
            </Question>
          )}
          {ask === "others" && (
            <Question title="Wylogować pozostałe urządzenia?" stay="Anuluj" go="Wyloguj" busy={busy} onStay={close} onGo={() => void change(() => rybyNet.unlinkOthers(late))}>
              <p>Postęp zostanie tylko tutaj. Dostaniesz też nowy kod, a stary przestanie działać.</p>
            </Question>
          )}
          {ask === "switch" && (
            <Question title="Przełączyć na inny postęp?" stay="Zostań" go="Przełącz" busy={busy || !code} onStay={close} onGo={() => void link()}>
              <p>
                Zniknie stąd obecny postęp: {mine}. Wrócisz do niego tylko tym kodem, więc <b>zapisz go teraz</b>:
              </p>
              <Code code={code} />
              <CopyRow code={code} onCopy={copy} />
              <p className="text-sm text-fg-muted">
                Postępy się nie połączą. Pojawi się ten spod kodu <span className="font-mono whitespace-nowrap tabular-nums">{typed}</span>.
              </p>
            </Question>
          )}
          {ask === "unlink" && (
            <Question title="Odłączyć to urządzenie?" stay="Zostań" go="Odłącz" busy={busy || !code} onStay={close} onGo={() => void unlink()}>
              <p>
                Zniknie stąd postęp: {mine}. Wrócisz do niego tylko tym kodem, więc <b>zapisz go teraz</b>:
              </p>
              <Code code={code} />
              <CopyRow code={code} onCopy={copy} />
            </Question>
          )}
          {offline}
        </div>
      </Sheet>
    </>
  );
}

const Code = ({ code }: { code: string | null }) => (
  <p className="text-center font-mono text-4xl font-bold tracking-widest tabular-nums select-all" data-code>
    {code ?? "······"}
  </p>
);

const CopyRow = ({ code, onCopy }: { code: string | null; onCopy: (text: string, done: string) => Promise<unknown> }) => {
  const [copied, setCopied] = useState(false);
  return (
    <button type="button" className="btn btn-ghost" disabled={!code} onClick={() => code && void onCopy(code, "Skopiowano kod").then((result) => setCopied(result === "copied"))}>
      <Copy size={18} weight="bold" aria-hidden />
      {copied ? "Skopiowano" : "Kopiuj kod"}
    </button>
  );
};

/** Pytanie w oknie: bezpieczna odpowiedź jest wypełniona. */
function Question({ title, stay, go, busy, onStay, onGo, children }: { title: string; stay: string; go: string; busy: boolean; onStay: () => void; onGo: () => void; children: ReactNode }) {
  return (
    <>
      <h2 className="text-xl font-extrabold">{title}</h2>
      {children}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={onGo}>
          {go}
        </button>
        <button type="button" className="btn btn-primary" onClick={onStay}>
          {stay}
        </button>
      </div>
    </>
  );
}
