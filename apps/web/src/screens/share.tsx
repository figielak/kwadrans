import { type ReactNode, useRef, useState } from "react";
import { Sheet, Toast, useToast } from "./ui.tsx";

export type Shared = "shared" | "cancelled" | "copied" | "failed";
type Out = Pick<Navigator, "share"> & { clipboard?: Pick<Clipboard, "writeText"> };

/** Kopiuje tekst; brak schowka (strona bez https) i odmowa to błąd, a nie cisza. */
export async function copyText(text: string, out: Partial<Out> = navigator): Promise<Shared> {
  try {
    await out.clipboard!.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}

/** Arkusz systemowy, a bez niego albo po jego błędzie schowek. Zamknięcie arkusza przez gracza to nie błąd. */
export async function shareOut(data: { title: string; text: string; url?: string }, copy: string, out: Partial<Out> = navigator): Promise<Shared> {
  if (out.share) {
    try {
      await out.share(data);
      return "shared";
    } catch (error) {
      if ((error as Error)?.name === "AbortError") return "cancelled";
    }
  }
  return copyText(copy, out);
}

/** Udostępnianie z potwierdzeniem; gdy się nie da, okno z tekstem do zaznaczenia i skopiowania ręcznie. `element` wstawia ekran. */
export function useShare(): { element: ReactNode; share: (data: { title: string; text: string; url?: string }, done: string, copy?: string) => Promise<Shared>; copy: (text: string, done: string) => Promise<Shared> } {
  const [toast, showToast] = useToast();
  const [manual, setManual] = useState("");
  const sheet = useRef<HTMLDialogElement>(null);
  const tell = (result: Shared, text: string, done: string) => {
    if (result === "copied") showToast(done);
    if (result === "failed") {
      setManual(text);
      sheet.current?.showModal();
    }
    return result;
  };
  return {
    share: async (data, done, copy = data.url ?? data.text) => tell(await shareOut(data, copy), copy, done),
    copy: async (text, done) => tell(await copyText(text), text, done),
    element: (
      <>
        <Toast text={toast} />
        <Sheet dialogRef={sheet} label="Skopiuj ręcznie">
          <div className="flex flex-col gap-3">
            <h2 className="text-lg font-bold">Nie udało się skopiować</h2>
            <p className="text-sm text-fg-muted">Przytrzymaj tekst i wybierz „Kopiuj”.</p>
            <p className="rounded-chip bg-raised p-3 text-sm wrap-anywhere whitespace-pre-wrap select-all">{manual}</p>
            <button type="button" className="btn btn-primary w-full" onClick={() => sheet.current?.close()}>
              Zamknij
            </button>
          </div>
        </Sheet>
      </>
    ),
  };
}

/** Link do imprezy: na sali i przy jej stołach, bo kod stołu gościom się nie przyda. */
export const partyLink = (code: string) => ({ title: "Kwadrans", text: `Dołącz do imprezy ${code}`, url: `${location.origin}/?kod=${code}` });

/** Link do pokoju, ten sam w lobby, na liście gier i na ekranie gry. */
export const roomLink = (code: string) => ({ title: "Kwadrans", text: `Dołącz do pokoju ${code}`, url: `${location.origin}/?kod=${code}` });
