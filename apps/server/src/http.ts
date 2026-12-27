import type { Request } from "express";

/** Najwyżej `max` trafień na klucz w przesuwanym oknie. */
export function limiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  const recent = (key: string, now: number) => (hits.get(key) ?? []).filter((at) => at > now - windowMs);
  return {
    full: (key: string, now: number) => recent(key, now).length >= max,
    hit(key: string, now: number) {
      // Bez sprzątania mapa rosłaby o każdy adres, który kiedykolwiek zajrzał.
      if (hits.size > 1000) for (const k of [...hits.keys()]) if (recent(k, now).length === 0) hits.delete(k);
      hits.set(key, [...recent(key, now), now]);
    },
  };
}

export const ipOf = (req: Request) => req.get("cf-connecting-ip") ?? req.socket.remoteAddress ?? "?";
