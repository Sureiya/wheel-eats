export const TAU = Math.PI * 2;
export const POINTER_ANGLE = -Math.PI / 2;

export interface SliceColor {
  bg: string;
  fg: string;
}

/** Ten warm, editorial slice colours; adjacent slices always contrast. */
export const SLICE_COLORS: SliceColor[] = [
  { bg: '#F25A38', fg: '#FFF8EA' },
  { bg: '#F6B93B', fg: '#1B1A17' },
  { bg: '#2A9D8F', fg: '#FFF8EA' },
  { bg: '#F2E2C4', fg: '#1B1A17' },
  { bg: '#E76F8A', fg: '#1B1A17' },
  { bg: '#3D5A80', fg: '#FFF8EA' },
  { bg: '#9BC17A', fg: '#1B1A17' },
  { bg: '#9B5DE5', fg: '#FFF8EA' },
  { bg: '#F28C28', fg: '#1B1A17' },
  { bg: '#1D7874', fg: '#FFF8EA' },
];

export function sliceColor(index: number): SliceColor {
  const length = SLICE_COLORS.length;
  return SLICE_COLORS[((index % length) + length) % length];
}

export function mod(value: number, modulus: number): number {
  return ((value % modulus) + modulus) % modulus;
}

/** Which slice sits under the top pointer for a given wheel rotation. */
export function sliceIndexAtPointer(rotation: number, count: number): number {
  if (count <= 0) return -1;
  const slice = TAU / count;
  const local = mod(POINTER_ANGLE - rotation, TAU);
  return Math.min(count - 1, Math.floor(local / slice));
}

/**
 * Rotation (in radians, clockwise) that puts `winnerIndex` under the top
 * pointer after spinning forward `turns` full revolutions.
 * `jitter` in [-1, 1] shifts the landing point away from the exact slice centre.
 */
export function computeTargetRotation(
  currentRotation: number,
  winnerIndex: number,
  count: number,
  jitter = 0,
  turns = 6,
): number {
  const slice = TAU / count;
  // Keep the landing point safely inside the winning slice (centre ± 40%).
  const offset = Math.max(-0.4, Math.min(0.4, jitter * 0.4));
  const landing = (winnerIndex + 0.5 + offset) * slice;
  const extra = mod(POINTER_ANGLE - currentRotation - landing, TAU);
  return currentRotation + Math.max(0, Math.floor(turns)) * TAU + extra;
}

/** Snappy start, long soft landing. */
export function easeOutQuint(t: number): number {
  const clamped = Math.min(1, Math.max(0, t));
  return 1 - (1 - clamped) ** 5;
}

/** Random float in [0, 1). Uses crypto when available for a fairer spin. */
export function secureRandom(): number {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buffer = new Uint32Array(1);
      crypto.getRandomValues(buffer);
      return buffer[0] / 2 ** 32;
    }
  } catch {
    // Fall through to Math.random.
  }
  return Math.random();
}
