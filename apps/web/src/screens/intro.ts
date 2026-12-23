/** Pomijamy instrukcję tylko na prośbę serwera i tylko zanim zacznie się limit gry. */
export function autoStart({ skipIntro, intro }: { skipIntro: boolean; intro: boolean }): boolean {
  return skipIntro && intro;
}

export type IntroStage = "reads" | "ready" | "countdown" | "watching" | "resume" | "closed";

/**
 * Co pokazuje ekran instrukcji. Solo czyta do własnego „Start” (nikt nie odlicza),
 * obserwator nie ma przycisku, tylko gotowość i odliczanie. `resumed`: ekran powstał już po starcie partii (odświeżenie strony),
 * więc nic nie ruszy samo i gracz potrzebuje własnego „Start”.
 */
export function introStage({ seated, solo, began, countdown, intro, resumed = false }: { seated: boolean; solo: boolean; began: boolean; countdown: boolean; intro: boolean; resumed?: boolean }): IntroStage {
  if (!intro) return resumed && seated ? "resume" : "closed";
  if (countdown) return "countdown";
  if (!seated) return "watching";
  if (solo) return "reads";
  return began ? "ready" : "reads";
}

/**
 * Pełne sekundy do terminu (cyfra 3-2-1). Zegar widoku tyka co 250 ms, więc w chwili odebrania wiadomości bywa starszy
 * od niej; bez `receivedAt` pierwsza cyfra byłaby na moment o jeden za duża („4”).
 */
export function secondsLeft({ deadline, now, receivedAt }: { deadline: number | null; now: number; receivedAt: number }): number {
  if (deadline === null) return 0;
  return Math.max(0, Math.ceil((deadline - Math.max(now, receivedAt)) / 1000));
}

/** Instrukcja zamknięta po tym, jak ją widzieliśmy: gra rusza. Po odświeżeniu już po zamknięciu (`seen` fałszywe) nic nie startuje samo. */
export function startsAfterClose({ seen, intro }: { seen: boolean; intro: boolean }): boolean {
  return seen && !intro;
}
