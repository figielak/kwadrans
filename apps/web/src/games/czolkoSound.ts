import { createSound } from "./sound.ts";

/** Sygnały dla zgadującego, który nie widzi ekranu (wyjątek od trybu cichego, ZASADY-GIER §21): włączone, z wyłącznikiem. */
export const { soundOn, setSound, unlockSound, play } = createSound("mg.czolko.dzwiek", true, {
  hit: [[660, 0, 0.12], [990, 0.1, 0.2]],
  pass: [[260, 0, 0.18]],
  tick: [[880, 0, 0.06]],
  end: [[520, 0, 0.25], [390, 0.25, 0.6]],
});
