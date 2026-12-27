/** Kod QR krótkiego adresu (tryb bajtowy, jeden blok korekcji, wersje 1-5), żeby nie dokładać zależności dla jednego ekranu. */

/** Bajty danych i korekcji oraz poziom w zapisie formatu (0 = M, 1 = L) dla wersji 1-5. */
const VERSIONS = [
  { data: 16, ecc: 10, level: 0 },
  { data: 28, ecc: 16, level: 0 },
  { data: 44, ecc: 26, level: 0 },
  { data: 80, ecc: 20, level: 1 },
  { data: 108, ecc: 26, level: 1 },
];

/** Mnożenie w GF(256) z wielomianem 0x11d. */
export function times(a: number, b: number): number {
  let product = 0;
  for (let bit = 7; bit >= 0; bit--) product = (product << 1) ^ ((product >> 7) * 0x11d) ^ (((b >> bit) & 1) * a);
  return product;
}

/** Bajty korekcji Reeda-Solomona. */
function correction(data: number[], count: number): number[] {
  let divisor = [1];
  for (let i = 0, root = 1; i < count; i++, root = times(root, 2)) {
    divisor = [...divisor, 0].map((x, k) => x ^ (k ? times(divisor[k - 1], root) : 0));
  }
  const rest = [...data, ...Array<number>(count).fill(0)];
  for (let i = 0; i < data.length; i++) {
    const lead = rest[i];
    divisor.forEach((x, k) => (rest[i + k] ^= times(x, lead)));
  }
  return rest.slice(data.length);
}

/** Długość, treść, dopełnienie i korekcja; null, gdy adres się nie mieści. */
export function codewords(text: string): { bytes: number[]; version: number; level: number } | null {
  const content = [...new TextEncoder().encode(text)];
  // Tryb (4 bity) i długość (8 bitów) przesuwają treść o pół bajtu.
  const version = VERSIONS.findIndex(({ data }) => content.length + 2 <= data) + 1;
  if (!version) return null;
  const { data, ecc, level } = VERSIONS[version - 1];
  const halves = [4, content.length >> 4, content.length & 15, ...content.flatMap((byte) => [byte >> 4, byte & 15]), 0];
  const bytes = Array.from({ length: halves.length / 2 }, (_, i) => (halves[2 * i] << 4) | halves[2 * i + 1]);
  for (let pad = 0xec; bytes.length < data; pad ^= 0xec ^ 0x11) bytes.push(pad);
  return { bytes: [...bytes, ...correction(bytes, ecc)], version, level };
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** Kwadrat pól, `true` to ciemne; null, gdy adres się nie mieści. */
export function qrMatrix(text: string): boolean[][] | null {
  const code = codewords(text);
  if (!code) return null;
  const { bytes, version, level } = code;
  const size = 17 + 4 * version;
  const fixed: (boolean | undefined)[][] = Array.from({ length: size }, () => Array<boolean | undefined>(size).fill(undefined));
  const put = (x: number, y: number, dark: boolean) => {
    if (x >= 0 && y >= 0 && x < size && y < size) fixed[y][x] = dark;
  };
  for (let i = 8; i < size - 8; i++) {
    put(i, 6, i % 2 === 0);
    put(6, i, i % 2 === 0);
  }
  const rings = (cx: number, cy: number, radius: number, light: number[]) => {
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) put(cx + dx, cy + dy, !light.includes(Math.max(Math.abs(dx), Math.abs(dy))));
  };
  for (const [x, y] of [[3, 3], [size - 4, 3], [3, size - 4]]) rings(x, y, 4, [2, 4]);
  if (version > 1) rings(size - 7, size - 7, 2, [1]);

  const format = (mask: number) => {
    const value = (level << 3) | mask;
    let rest = value;
    for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >> 9) * 0x537);
    const bits = ((value << 10) | rest) ^ 0x5412;
    for (let i = 0; i < 15; i++) {
      const dark = ((bits >> i) & 1) === 1;
      put(8, i < 6 ? i : i < 8 ? i + 1 : size - 15 + i, dark);
      put(i < 8 ? size - 1 - i : i === 8 ? 7 : 14 - i, 8, dark);
    }
    put(8, size - 8, true);
  };
  format(0);

  // Bity idą parami kolumn od prawej, na przemian w górę i w dół, z pominięciem kolumny 6.
  const path: [number, number][] = [];
  for (let right = size - 1, up = true; right > 0; right -= right === 8 ? 3 : 2, up = !up) {
    for (let i = 0; i < size; i++) for (const x of [right, right - 1]) {
      const y = up ? size - 1 - i : i;
      if (fixed[y][x] === undefined) path.push([x, y]);
    }
  }
  const draw = (mask: number) => {
    format(mask);
    const grid = fixed.map((row) => row.map((dark) => dark === true));
    path.forEach(([x, y], i) => (grid[y][x] = (((bytes[i >> 3] ?? 0) >> (7 - (i & 7))) & 1) === 1 !== MASKS[mask](x, y)));
    return grid;
  };
  // Najmniej jednakowych sąsiadów: bez dużych plam aparat łatwiej trafia w siatkę.
  const plain = (grid: boolean[][]) => grid.reduce((sum, row, y) => sum + row.filter((dark, x) => dark === row[x + 1] || dark === grid[y + 1]?.[x]).length, 0);
  return MASKS.map((_, mask) => draw(mask)).reduce((best, grid) => (plain(grid) < plain(best) ? grid : best));
}
