import { describe, expect, it } from 'vitest';
import {
  formatDistance,
  formatRadius,
  mapsDirectionsUrl,
  mapsSearchUrl,
  trimDecimals,
} from './format';

describe('trimDecimals', () => {
  it('rounds and removes trailing zeros', () => {
    expect(trimDecimals(5, 2)).toBe('5');
    expect(trimDecimals(5.1, 2)).toBe('5.1');
    expect(trimDecimals(5.25, 2)).toBe('5.25');
    expect(trimDecimals(1.234, 2)).toBe('1.23');
    expect(trimDecimals(1.235, 2)).toBe('1.24');
    expect(trimDecimals(0, 2)).toBe('0');
  });
});

describe('formatRadius', () => {
  it('keeps up to three decimals and drops unnecessary zeros', () => {
    expect(formatRadius(5, 'km')).toBe('5 km');
    expect(formatRadius(0.1, 'km')).toBe('0.1 km');
    expect(formatRadius(0.333, 'km')).toBe('0.333 km');
    expect(formatRadius(2.35, 'km')).toBe('2.35 km');
    expect(formatRadius(12.5, 'km')).toBe('12.5 km');
    expect(formatRadius(24.99, 'km')).toBe('24.99 km');
  });

  it('converts fine metric radii to miles', () => {
    expect(formatRadius(5, 'mi')).toBe('3.107 mi');
    expect(formatRadius(0.333, 'mi')).toBe('0.207 mi');
    expect(formatRadius(3.1 / 0.621371, 'mi')).toBe('3.1 mi');
    expect(formatRadius(0.1, 'mi')).toBe('0.062 mi');
  });

  it('returns an empty string for invalid input', () => {
    expect(formatRadius(Number.NaN, 'km')).toBe('');
  });
});

describe('formatDistance (metric)', () => {
  it('shows metres to 10 m below 1 km', () => {
    expect(formatDistance(0.004, 'km')).toBe('4 m');
    expect(formatDistance(0.0123, 'km')).toBe('10 m');
    expect(formatDistance(0.427, 'km')).toBe('430 m');
    expect(formatDistance(0.994, 'km')).toBe('990 m');
  });

  it('switches cleanly to 1.00 km near the boundary', () => {
    expect(formatDistance(0.997, 'km')).toBe('1.00 km');
    expect(formatDistance(1, 'km')).toBe('1.00 km');
  });

  it('shows two decimals below 10 km and one decimal above', () => {
    expect(formatDistance(1.234, 'km')).toBe('1.23 km');
    expect(formatDistance(4.567, 'km')).toBe('4.57 km');
    expect(formatDistance(9.99, 'km')).toBe('9.99 km');
    expect(formatDistance(12.34, 'km')).toBe('12.3 km');
    expect(formatDistance(25.06, 'km')).toBe('25.1 km');
  });

  it('rejects invalid values', () => {
    expect(formatDistance(Number.NaN, 'km')).toBe('');
    expect(formatDistance(-1, 'km')).toBe('');
  });
});

describe('formatDistance (imperial)', () => {
  it('shows feet to 10 ft below 0.1 mi', () => {
    // 0.02 km ≈ 65.6 ft → 70 ft; 0.03 km ≈ 98.4 ft → 100 ft.
    expect(formatDistance(0.02, 'mi')).toBe('70 ft');
    expect(formatDistance(0.03, 'mi')).toBe('100 ft');
    expect(formatDistance(0.1, 'mi')).toBe('330 ft');
    expect(formatDistance(0.001, 'mi')).toBe('3 ft');
  });

  it('switches cleanly to 0.10 mi and shows two decimals below 10 mi', () => {
    expect(formatDistance(0.17, 'mi')).toBe('0.11 mi');
    expect(formatDistance(0.2, 'mi')).toBe('0.12 mi');
    expect(formatDistance(2, 'mi')).toBe('1.24 mi');
    expect(formatDistance(14.5, 'mi')).toBe('9.01 mi');
  });

  it('shows one decimal at 10 mi and above', () => {
    expect(formatDistance(20, 'mi')).toBe('12.4 mi');
    expect(formatDistance(25, 'mi')).toBe('15.5 mi');
  });
});

describe('map URLs', () => {
  it('builds encoded Google Maps links', () => {
    const search = mapsSearchUrl('Casa Limón', 43.65348, -79.38393);
    expect(search).toContain('https://www.google.com/maps/search/?api=1&query=Casa%20Lim%C3%B3n');
    const directions = mapsDirectionsUrl('Casa Limón', 43.65348, -79.38393);
    expect(directions).toContain('https://www.google.com/maps/dir/?api=1');
    expect(directions).toContain('destination=43.653480%2C-79.383930');
    expect(directions).toContain('travelmode=walking');
  });
});
