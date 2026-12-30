import { createSound } from "./sound.ts";

/** Dzwon miasteczka (ZASADY-GIER §24): domyślnie wyłączony, te same sygnały u wszystkich, więc niczego nie zdradzają. */
export const { soundOn, setSound, unlockSound, play } = createSound("mg.mafia.dzwiek", false, {
  night: [[147, 0, 2.4], [294, 0, 1.2], [110, 0.9, 2.6]],
  dawn: [[294, 0, 1.8], [588, 0, 0.7]],
  vote: [[190, 0, 0.09]],
  heart: [[62, 0, 0.16], [55, 0.16, 0.24]],
  tick: [[330, 0, 0.05]],
  card: [[440, 0, 0.12], [660, 0.09, 0.3]],
  out: [[131, 0, 2.6], [139, 0, 2.6], [98, 0.35, 2.4]],
  safe: [[392, 0, 0.9], [494, 0.16, 0.9], [587, 0.32, 1.4]],
  end: [[147, 0, 2.6], [220, 0.2, 2.4], [294, 0.4, 2.6]],
});
