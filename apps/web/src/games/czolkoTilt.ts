/**
 * Przechylanie telefonu przy czole. `level` to pionowa składowa normalnej ekranu: 1 ekranem do sufitu, 0 pionowo, −1 ekranem do podłogi.
 * Działa tak samo przy obu sposobach trzymania telefonu w poziomie.
 */
export const TILT_ON = 0.64;
export const TILT_OFF = 0.35;
export const TILT_LOCK_MS = 700;
/** Tyle czekamy na pierwszy odczyt, zanim uznamy, że czujnika nie ma. */
export const SENSOR_WAIT_MS = 1000;

const rad = (deg: number) => (deg * Math.PI) / 180;
export const level = (beta: number, gamma: number) => Math.cos(rad(beta)) * Math.cos(rad(gamma));

export interface Tilt {
  /** Telefon był pionowo od ostatniego ruchu, więc następne przechylenie się liczy. */
  armed: boolean;
  lastAt: number;
}
export const TILT_START: Tilt = { armed: false, lastAt: -Infinity };

/** Jeden odczyt: `hit` true to zgadnięte (ekran do podłogi), false to pominięte (do sufitu), null to nic. */
export function step(tilt: Tilt, value: number, now: number): { tilt: Tilt; hit: boolean | null } {
  if (Math.abs(value) < TILT_OFF) return { tilt: tilt.armed ? tilt : { ...tilt, armed: true }, hit: null };
  if (!tilt.armed || Math.abs(value) <= TILT_ON || now - tilt.lastAt < TILT_LOCK_MS) return { tilt, hit: null };
  return { tilt: { armed: false, lastAt: now }, hit: value < 0 };
}

/** Nasłuch czujnika; zwraca funkcję kończącą. Odczyt bez liczb (komputer) się nie liczy. */
export function watchTilt(onLevel: (value: number, now: number) => void): () => void {
  const listener = (e: DeviceOrientationEvent) => {
    if (e.beta !== null && e.gamma !== null) onLevel(level(e.beta, e.gamma), e.timeStamp);
  };
  addEventListener("deviceorientation", listener);
  return () => removeEventListener("deviceorientation", listener);
}

/** Prosi o zgodę (iPhone, tylko z dotknięcia) i sprawdza, czy czujnik naprawdę coś podaje. */
export async function tiltWorks(): Promise<boolean> {
  if (typeof DeviceOrientationEvent === "undefined") return false;
  const ask = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission;
  // O czujniku rozstrzyga odczyt, nie odpowiedź: nowe przeglądarki mają różne zasady zgody.
  await ask?.call(DeviceOrientationEvent).catch(() => {});
  return new Promise((resolve) => {
    const done = (works: boolean) => {
      clearTimeout(timer);
      stop();
      resolve(works);
    };
    const timer = setTimeout(() => done(false), SENSOR_WAIT_MS);
    const stop = watchTilt(() => done(true));
  });
}
