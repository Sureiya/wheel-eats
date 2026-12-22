import { describe, expect, it } from 'vitest';
import {
  computeTargetRotation,
  easeOutQuint,
  POINTER_ANGLE,
  sliceColor,
  sliceIndexAtPointer,
  TAU,
} from './wheel';

describe('sliceIndexAtPointer', () => {
  it('finds the slice under the top pointer at rotation 0', () => {
    // At rotation 0, the top pointer sits at TAU * 3/4, i.e. the last quarter.
    expect(sliceIndexAtPointer(0, 4)).toBe(3);
    expect(sliceIndexAtPointer(0, 1)).toBe(0);
    expect(sliceIndexAtPointer(0, 8)).toBe(6);
  });

  it('handles negative and large rotations', () => {
    expect(sliceIndexAtPointer(-TAU, 7)).toBe(sliceIndexAtPointer(0, 7));
    expect(sliceIndexAtPointer(TAU * 5.5 + POINTER_ANGLE + 0.01, 10)).toBeGreaterThanOrEqual(0);
  });

  it('returns -1 for an empty wheel', () => {
    expect(sliceIndexAtPointer(1.23, 0)).toBe(-1);
  });
});

describe('computeTargetRotation', () => {
  it('always lands on the chosen slice for many counts and jitters', () => {
    const counts = [1, 2, 3, 5, 8, 12, 24, 36, 48];
    const jitters = [-1, -0.65, -0.2, 0, 0.33, 0.7, 1];
    for (const count of counts) {
      for (let winner = 0; winner < count; winner += 1) {
        for (const jitter of jitters) {
          const start = (winner * 0.37 + count) % 3;
          const target = computeTargetRotation(start, winner, count, jitter, 6);
          expect(sliceIndexAtPointer(target, count)).toBe(winner);
          expect(target).toBeGreaterThan(start + 6 * TAU - 0.0001);
        }
      }
    }
  });

  it('only spins forward (clockwise)', () => {
    for (let i = 0; i < 20; i += 1) {
      const start = -i * 0.41;
      const target = computeTargetRotation(start, i % 9, 9, 0.2, 4);
      expect(target).toBeGreaterThan(start + 4 * TAU - 0.0001);
    }
  });

  it('keeps landing inside the slice even with extreme jitter', () => {
    for (const jitter of [-50, 50]) {
      const target = computeTargetRotation(0, 5, 12, jitter, 5);
      expect(sliceIndexAtPointer(target, 12)).toBe(5);
    }
  });
});

describe('easeOutQuint and colors', () => {
  it('is 0 at start, 1 at end, and monotonic', () => {
    expect(easeOutQuint(0)).toBe(0);
    expect(easeOutQuint(1)).toBe(1);
    expect(easeOutQuint(-1)).toBe(0);
    expect(easeOutQuint(2)).toBe(1);
    let previous = 0;
    for (let t = 0.05; t <= 1; t += 0.05) {
      const value = easeOutQuint(t);
      expect(value).toBeGreaterThanOrEqual(previous);
      previous = value;
    }
  });

  it('cycles through slice colors gracefully', () => {
    expect(sliceColor(0)).toEqual(sliceColor(10));
    expect(sliceColor(-1)).toEqual(sliceColor(9));
    expect(sliceColor(1).bg).not.toBe(sliceColor(0).bg);
  });
});
