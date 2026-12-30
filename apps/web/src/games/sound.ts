/** Krótkie sygnały z Web Audio, bez plików. Każda gra ma własny klucz wyboru i własne nuty. */
type Note = readonly [freq: number, from: number, length: number];

export function createSound<T extends string>(key: string, byDefault: boolean, tones: Record<T, readonly Note[]>) {
  /** Wybór z tej wizyty: działa też, gdy przeglądarka blokuje `localStorage`. */
  let chosen: boolean | null = null;
  let audio: AudioContext | null = null;
  const soundOn = () => {
    if (chosen !== null) return chosen;
    try {
      const saved = localStorage.getItem(key);
      return saved === null ? byDefault : saved === "1";
    } catch {
      return byDefault;
    }
  };
  return {
    soundOn,
    setSound(on: boolean) {
      chosen = on;
      try {
        localStorage.setItem(key, on ? "1" : "0");
      } catch {}
    },
    /** Wołane z dotknięcia: przeglądarka odblokowuje dźwięk tylko wtedy. */
    unlockSound() {
      try {
        audio ??= new AudioContext();
        void audio.resume();
      } catch {
        // Brak Web Audio: zostają obraz i wibracje.
      }
    },
    /** Nuty: [częstotliwość, początek w s, długość w s]. */
    play(tone: T) {
      if (!audio || audio.state !== "running" || !soundOn()) return;
      for (const [freq, from, length] of tones[tone]) {
        const at = audio.currentTime + from;
        const osc = audio.createOscillator();
        const gain = audio.createGain();
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.35, at);
        gain.gain.exponentialRampToValueAtTime(0.001, at + length);
        osc.connect(gain).connect(audio.destination);
        osc.start(at);
        osc.stop(at + length);
      }
    },
  };
}
