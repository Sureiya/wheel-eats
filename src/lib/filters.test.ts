import { describe, expect, it } from 'vitest';
import type { Filters, Place } from '../types';
import { DEFAULT_FILTERS } from '../types';
import { countActiveFilters, describeFilters, filterPlaces, pickWheelPlaces, toggleValue } from './filters';

function makePlace(overrides: Partial<Place> = {}): Place {
  return {
    id: 'node/1',
    name: 'Test Kitchen',
    lat: 43.65,
    lon: -79.38,
    category: 'restaurant',
    categoryKey: 'restaurant',
    categoryLabel: 'Restaurant',
    cuisines: ['italian'],
    cuisineTags: ['Italian'],
    distanceKm: 0.5,
    address: '',
    hours: { state: 'open', label: 'Open · closes 10 PM', detail: 'Open' },
    diet: { vegetarian: false, vegan: false, glutenFree: false, halal: false },
    features: { outdoor: false, takeaway: false, delivery: false, wheelchair: false },
    ...overrides,
  };
}

function filters(overrides: Partial<Filters> = {}): Filters {
  return { ...DEFAULT_FILTERS, ...overrides };
}

describe('filterPlaces', () => {
  const openPizza = makePlace({
    id: 'open-pizza',
    cuisines: ['pizza', 'italian'],
    diet: { vegetarian: true, vegan: false, glutenFree: true, halal: false },
    features: { outdoor: true, takeaway: true, delivery: false, wheelchair: false },
  });
  const closedPizza = makePlace({
    id: 'closed-pizza',
    cuisines: ['pizza'],
    hours: { state: 'closed', label: 'Closed', detail: 'Closed' },
  });
  const unknownSushi = makePlace({
    id: 'unknown-sushi',
    category: 'fast_food',
    categoryKey: 'fast_food',
    cuisines: ['japanese'],
    hours: { state: 'unknown', label: 'Hours not listed', detail: 'Unknown' },
  });

  it('keeps open and unknown places by default, dropping closed ones', () => {
    const result = filterPlaces([openPizza, closedPizza, unknownSushi], filters());
    expect(result.map((p) => p.id)).toEqual(['open-pizza', 'unknown-sushi']);
  });

  it('can exclude places without listed hours', () => {
    const result = filterPlaces([openPizza, closedPizza, unknownSushi], filters({ includeUnknownHours: false }));
    expect(result.map((p) => p.id)).toEqual(['open-pizza']);
  });

  it('includes everything when openNow is off', () => {
    const result = filterPlaces([openPizza, closedPizza, unknownSushi], filters({ openNow: false }));
    expect(result).toHaveLength(3);
  });

  it('treats selected cuisines as OR', () => {
    const result = filterPlaces([openPizza, unknownSushi], filters({ cuisines: ['pizza', 'japanese'] }));
    expect(result).toHaveLength(2);
    const onlySushi = filterPlaces([openPizza, unknownSushi], filters({ cuisines: ['japanese'] }));
    expect(onlySushi.map((p) => p.id)).toEqual(['unknown-sushi']);
  });

  it('requires all selected diets and must-haves', () => {
    const both = filterPlaces([openPizza], filters({ diets: ['vegetarian', 'glutenFree'] }));
    expect(both).toHaveLength(1);
    const vegan = filterPlaces([openPizza], filters({ diets: ['vegetarian', 'vegan'] }));
    expect(vegan).toHaveLength(0);
    const outdoorTakeaway = filterPlaces([openPizza], filters({ features: ['outdoor', 'takeaway'] }));
    expect(outdoorTakeaway).toHaveLength(1);
    const delivery = filterPlaces([openPizza], filters({ features: ['outdoor', 'delivery'] }));
    expect(delivery).toHaveLength(0);
  });

  it('filters by category (OR within categories)', () => {
    const result = filterPlaces([openPizza, unknownSushi], filters({ categories: ['fast_food'] }));
    expect(result.map((p) => p.id)).toEqual(['unknown-sushi']);
    const both = filterPlaces([openPizza, unknownSushi], filters({ categories: ['restaurant', 'fast_food'] }));
    expect(both).toHaveLength(2);
  });
});

describe('filter metadata helpers', () => {
  it('counts active filters, including defaults', () => {
    expect(countActiveFilters(DEFAULT_FILTERS)).toBe(1);
    expect(countActiveFilters(filters({ includeUnknownHours: false }))).toBe(2);
    expect(countActiveFilters(filters({ openNow: false }))).toBe(0);
    expect(countActiveFilters(filters({ cuisines: ['pizza', 'thai'], diets: ['vegan'], categories: ['cafe'] }))).toBe(5);
  });

  it('describes filters in plain language', () => {
    expect(describeFilters(DEFAULT_FILTERS)).toEqual(['Open now (or hours unlisted)']);
    expect(describeFilters(filters({ cuisines: ['pizza', 'thai'], openNow: false }))).toEqual(['Any time', 'Pizza or Thai']);
  });

  it('toggles values immutably', () => {
    const original = ['a', 'b'];
    expect(toggleValue(original, 'c')).toEqual(['a', 'b', 'c']);
    expect(toggleValue(original, 'a')).toEqual(['b']);
    expect(original).toEqual(['a', 'b']);
  });
});

describe('pickWheelPlaces', () => {
  const places = Array.from({ length: 12 }, (_, i) => makePlace({ id: `p${i}` }));

  function seeded(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
  }

  it('includes every match when they fit, in a shuffled order', () => {
    const picked = pickWheelPlaces(places, 24, seeded(1));
    expect(picked).toHaveLength(12);
    expect(new Set(picked.map((p) => p.id)).size).toBe(12);
    expect(picked.map((p) => p.id)).not.toEqual(places.map((p) => p.id));
  });

  it('samples exactly `limit` unique places when there are more matches', () => {
    const picked = pickWheelPlaces(places, 5, seeded(7));
    expect(picked).toHaveLength(5);
    expect(new Set(picked.map((p) => p.id)).size).toBe(5);
    picked.forEach((place) => expect(places).toContain(place));
  });

  it('gives every match a fair chance to appear across many draws', () => {
    const rng = seeded(42);
    const counts = new Map<string, number>();
    const draws = 6000;
    for (let i = 0; i < draws; i += 1) {
      for (const place of pickWheelPlaces(places, 3, rng)) {
        counts.set(place.id, (counts.get(place.id) ?? 0) + 1);
      }
    }
    // Expected appearance count per place = 3/12 * 6000 = 1500.
    for (const count of counts.values()) {
      expect(count).toBeGreaterThan(1350);
      expect(count).toBeLessThan(1650);
    }
  });

  it('handles empty input and clamps a zero limit', () => {
    expect(pickWheelPlaces([], 10)).toEqual([]);
    expect(pickWheelPlaces(places, 0, seeded(3))).toHaveLength(1);
  });
});
