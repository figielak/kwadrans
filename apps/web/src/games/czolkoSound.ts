/** Sygnały dla zgadującego, który nie widzi ekranu (drugi wyjątek od trybu cichego, ZASADY-GIER §21). Bez plików, z Web Audio. */
const KEY = "mg.czolko.dzwiek";
/** Wybór z tej wizyty: działa też, gdy przeglądarka blokuje `localStorage`. */
let chosen: boolean | null = null;
export function soundOn() {
  if (chosen !== null) return chosen;
  try {
    return localStorage.getItem(KEY) !== "0";
  } catch {
    return true;
  }
}
export function setSound(on: boolean) {
  chosen = on;
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {}
}

let audio: AudioContext | null = null;

/** Wołane z dotknięcia: przeglądarka odblokowuje dźwięk tylko wtedy. */
export function unlockSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    // Brak Web Audio: zostają obraz i wibracje.
  }
}

/** Nuty: [częstotliwość, początek w s, długość w s]. */
const TONES = {
  hit: [[660, 0, 0.12], [990, 0.1, 0.2]],
  pass: [[260, 0, 0.18]],
  tick: [[880, 0, 0.06]],
  end: [[520, 0, 0.25], [390, 0.25, 0.6]],
};

export function play(tone: keyof typeof TONES) {
  if (!audio || audio.state !== "running" || !soundOn()) return;
  for (const [freq, from, length] of TONES[tone]) {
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
}
