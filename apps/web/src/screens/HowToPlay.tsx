import { GAMES } from "@kwadrans/games";
import { CaretDown, Question, Warning, X } from "@phosphor-icons/react";
import { useId, useRef } from "react";
import { HOW_TO_PLAY, type HowToPlay } from "./howToPlay.ts";

/** `warn`: „Uważaj” z ikoną ostrzeżenia (kolor nigdy nie jest jedynym sygnałem). */
function Section({ title, items, warn = false }: { title: string; items: string[]; warn?: boolean }) {
  return (
    <section className="flex gap-2.5">
      {warn && <Warning size={20} className="mt-px shrink-0 text-warning-text" aria-hidden />}
      <div className="flex min-w-0 flex-col gap-0.5">
        <h3 className="font-bold">{title}</h3>
        <ul className="flex flex-col gap-1 text-sm leading-relaxed text-fg-muted">
          {items.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Treść karty „Jak grać”, wspólna dla rozwijanej sekcji i okienka w partii. */
export function RulesBody({ card }: { card: HowToPlay }) {
  return (
    <div className="flex flex-col gap-3">
      <Section title="Cel" items={[card.goal]} />
      <Section title="Przebieg" items={card.flow} />
      <Section title="Punktacja" items={card.scoring} />
      <Section title="Uważaj" items={card.watch} warn />
    </div>
  );
}

/** Zwinięta sekcja pod opisem gry (przed partią). Nie otwiera się sama. */
export function RulesDetails({ gameId, onOpen }: { gameId: string; onOpen?: () => void }) {
  const card = HOW_TO_PLAY[gameId];
  if (!card) return null;
  return (
    <details className="group -mx-4 -mb-4 border-t border-line" onToggle={(e) => e.currentTarget.open && onOpen?.()}>
      <summary className="flex min-h-13 cursor-pointer list-none items-center gap-2.5 px-4 font-semibold [&::-webkit-details-marker]:hidden">
        <Question size={20} className="shrink-0" aria-hidden />
        <span className="flex-1">Jak grać</span>
        <CaretDown size={16} weight="bold" className="shrink-0 text-fg-muted transition-transform duration-180 group-open:rotate-180" aria-hidden />
      </summary>
      <div className="px-4 pb-4">
        <RulesBody card={card} />
      </div>
    </details>
  );
}

/** Ikona „?” z okienkiem w trakcie partii; stan otwarcia jest lokalny, czas tury biegnie dalej. */
/** `onOpen` zgłasza otwarcie do statystyk gier (serwer liczy osobę raz). `landscape`: okno obrócone jak plansza Kampus Tour. */
export function RulesButton({ gameId, onOpen, landscape = false }: { gameId: string; onOpen?: () => void; landscape?: boolean }) {
  const card = HOW_TO_PLAY[gameId];
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  if (!card) return null;
  const close = () => ref.current?.close();
  const content = (
    <div className="flex flex-col gap-3.5">
      <div className="-mt-2 -mr-2 flex items-center justify-between gap-2">
        <h2 id={titleId} className="text-lg font-bold">
          Jak grać: {GAMES[gameId]?.name ?? gameId}
        </h2>
        <button type="button" className="btn-icon" aria-label="Zamknij" onClick={close}>
          <X size={22} aria-hidden />
        </button>
      </div>
      <RulesBody card={card} />
      <p className="text-sm text-fg-muted">Czas tury biegnie dalej.</p>
    </div>
  );
  return (
    <>
      <button
        type="button"
        className="btn-icon"
        aria-label="Jak grać"
        onClick={() => {
          ref.current?.showModal();
          onOpen?.();
        }}
      >
        <Question size={24} aria-hidden />
      </button>
      {/* showModal() daje Esc, pułapkę fokusu i top layer nad Momentem i reakcjami. Klik w tło trafia w sam <dialog>. */}
      {landscape ? (
        // Top layer nie dziedziczy obrotu planszy, więc okno obraca własna warstwa `.landscape`, jak `Sheet` z `landscape`.
        <dialog ref={ref} aria-labelledby={titleId} className="m-0 size-full max-h-none max-w-none bg-transparent p-0 text-fg backdrop:bg-bg/70">
          <div className="landscape flex items-end justify-center" onClick={(e) => e.target === e.currentTarget && close()}>
            <div className="sheet m-0 max-h-[92%] w-[28rem] max-w-[92%] overflow-y-auto">{content}</div>
          </div>
        </dialog>
      ) : (
        <dialog ref={ref} aria-labelledby={titleId} className="sheet" onClick={(e) => e.target === e.currentTarget && close()}>
          {content}
        </dialog>
      )}
    </>
  );
}
