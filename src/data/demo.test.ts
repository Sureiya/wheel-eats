import { describe, expect, it } from 'vitest';
import {
  createDemoPlaces,
  DEFAULT_LOCATION,
  DEFAULT_RADIUS_KM,
  DEMO_FALLBACK_MIN_RADIUS_KM,
} from './demo';
import { filterPlaces } from '../lib/filters';
import { DEFAULT_FILTERS } from '../types';

describe('demo wheel data', () => {
  it('always has plenty of open spots, a closed one, and an unlisted one', () => {
    // Check several times of day so the sample stays useful whenever it is needed.
    for (const iso of ['2026-06-15T04:30:00Z', '2026-06-15T16:00:00Z', '2026-06-16T02:45:00Z']) {
      const places = createDemoPlaces(new Date(iso));
      const open = places.filter((p) => p.hours.state === 'open');
      const closed = places.filter((p) => p.hours.state === 'closed');
      const unknown = places.filter((p) => p.hours.state === 'unknown');
      expect(open.length).toBeGreaterThanOrEqual(20);
      expect(closed.length).toBeGreaterThanOrEqual(1);
      expect(unknown.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('defaults to Ottawa, Ontario', () => {
    expect(DEFAULT_LOCATION.label).toBe('Ottawa');
    expect(DEFAULT_LOCATION.displayName).toContain('Ontario');
    expect(DEFAULT_LOCATION.countryCode).toBe('ca');
    expect(DEFAULT_LOCATION.lat).toBeCloseTo(45.42153, 3);
    expect(DEFAULT_LOCATION.lon).toBeCloseTo(-75.69719, 3);
  });

  it('all demo places sit within 5.2 km of the Ottawa default location', () => {
    const places = createDemoPlaces(new Date('2026-06-15T16:00:00Z'));
    expect(places.length).toBeGreaterThanOrEqual(26);
    for (const place of places) {
      expect(place.distanceKm).toBeLessThan(5.2);
      expect(place.address).toContain('Ottawa');
    }
  });

  it('defaults to a 0.333 km radius and keeps enough sample spots for the 1.5 km fallback', () => {
    expect(DEFAULT_RADIUS_KM).toBe(0.333);
    expect(DEMO_FALLBACK_MIN_RADIUS_KM).toBe(1.5);
    const places = createDemoPlaces(new Date('2026-06-15T16:00:00Z'));
    const inFallback = places.filter((place) => place.distanceKm <= DEMO_FALLBACK_MIN_RADIUS_KM + 0.05);
    expect(inFallback.length).toBeGreaterThanOrEqual(12);
  });

  it('supports a range of filters for the fallback wheel', () => {
    const places = createDemoPlaces(new Date('2026-12-22T15:00:00Z'));
    expect(filterPlaces(places, { ...DEFAULT_FILTERS, cuisines: ['pizza'] }).length).toBeGreaterThan(0);
    expect(filterPlaces(places, { ...DEFAULT_FILTERS, cuisines: ['healthy'] }).length).toBeGreaterThan(0);
    expect(filterPlaces(places, { ...DEFAULT_FILTERS, diets: ['vegan'] }).length).toBeGreaterThan(0);
    expect(filterPlaces(places, { ...DEFAULT_FILTERS, cuisines: ['caribbean'] }).length).toBeGreaterThan(0);
  });
});
