import { describe, expect, it } from 'vitest';
import { parseCuisines, prettyCuisineTag, prioritizedCuisineTags } from '../data/taxonomy';
import { getTimezone } from './hours';
import {
  buildOverpassQuery,
  dedupePlaces,
  haversineKm,
  parseOverpassElements,
  placeFromOsm,
  type OverpassElement,
} from './overpass';

const ORIGIN = { lat: 43.65348, lon: -79.38393 };

const NOW = new Date('2026-12-22T15:00:00Z'); // 10:00 in Toronto

function element(overrides: Partial<OverpassElement> = {}): OverpassElement {
  return {
    type: 'node',
    id: 1,
    lat: 43.654,
    lon: -79.384,
    tags: {
      name: 'Test Place',
      amenity: 'restaurant',
      cuisine: 'italian;pizza',
      opening_hours: 'Mo-Fr 09:00-22:00',
    },
    ...overrides,
  };
}

describe('buildOverpassQuery', () => {
  it('asks for named food places within the radius and returns tags + centers', () => {
    const query = buildOverpassQuery(43.65348, -79.38393, 2.5);
    expect(query).toContain('[out:json]');
    expect(query).toContain('nwr["amenity"~"^(restaurant|fast_food|cafe|bakery|ice_cream|food_court|bar|pub|biergarten)$"]["name"]');
    expect(query).toContain('(around:2500,43.653480,-79.383930)');
    expect(query).toContain('out tags center;');
  });
});

describe('cuisine taxonomy', () => {
  it('maps OSM cuisine tags to filter groups and pretty labels', () => {
    const match = parseCuisines('italian;pizza', 'restaurant');
    expect(match.groups).toEqual(expect.arrayContaining(['italian', 'pizza']));
    expect(match.tags).toEqual(['Italian', 'Pizza']);
  });

  it('handles multi-word, hyphenated, and semicolon-separated values', () => {
    const match = parseCuisines('Tex-Mex; fried_chicken;coffee_shop', 'restaurant');
    expect(match.groups).toEqual(expect.arrayContaining(['mexican', 'chicken', 'cafe']));
    expect(match.tags).toEqual(['Tex-Mex', 'Fried chicken', 'Coffee']);
  });

  it('adds category-implied groups for cafes, bakeries, and ice cream', () => {
    expect(parseCuisines(undefined, 'cafe').groups).toContain('cafe');
    expect(parseCuisines(undefined, 'bakery').groups).toContain('dessert');
    expect(parseCuisines(undefined, 'ice_cream').groups).toContain('dessert');
    expect(parseCuisines(undefined, 'restaurant').groups).toEqual([]);
  });

  it('matches lebanese to both Mediterranean and Middle Eastern', () => {
    const groups = parseCuisines('lebanese', 'restaurant').groups;
    expect(groups).toEqual(expect.arrayContaining(['mediterranean', 'middle_eastern']));
  });

  it('formats unknown tokens nicely', () => {
    expect(prettyCuisineTag('something_new')).toBe('Something New');
    expect(prettyCuisineTag('BBQ')).toBe('BBQ');
  });

  it('drops generic amenity words from display tags', () => {
    const match = parseCuisines('restaurant;italian', 'restaurant');
    expect(match.tags).toEqual(['Italian']);
    expect(parseCuisines('italian;pizza', 'restaurant').tags).toEqual(['Italian', 'Pizza']);
  });

  it('moves tags matching the active craving to the front', () => {
    const tags = ['Italian', 'Sandwich', 'Fast food', 'Pizza'];
    expect(prioritizedCuisineTags(tags, ['pizza'])[0]).toBe('Pizza');
    expect(prioritizedCuisineTags(tags, ['italian'])[0]).toBe('Italian');
    expect(prioritizedCuisineTags(tags, [])).toEqual(tags);
    expect(prioritizedCuisineTags(['Coffee', 'Breakfast'], ['cafe'])[0]).toBe('Coffee');
  });
});

describe('placeFromOsm', () => {
  const timezone = getTimezone(ORIGIN.lat, ORIGIN.lon);

  it('builds a complete place from OSM tags', () => {
    const place = placeFromOsm(
      element({
        id: 42,
        tags: {
          name: 'Casa Test',
          amenity: 'restaurant',
          cuisine: 'mexican;tacos',
          opening_hours: 'Mo-Fr 09:00-22:00',
          'addr:housenumber': '12',
          'addr:street': 'Main St',
          'addr:city': 'Toronto',
          website: 'example.com/casa',
          phone: '+1 555 0100',
          outdoor_seating: 'yes',
          takeaway: 'only',
          delivery: 'yes',
          wheelchair: 'yes',
          'diet:vegetarian': 'yes',
          'diet:vegan': 'only',
          'diet:gluten_free': 'yes',
          'diet:halal': 'no',
        },
      }),
      ORIGIN,
      timezone,
      NOW,
    );
    expect(place).not.toBeNull();
    expect(place).toMatchObject({
      id: 'node/42',
      name: 'Casa Test',
      category: 'restaurant',
      categoryKey: 'restaurant',
      address: '12 Main St, Toronto',
      website: 'https://example.com/casa',
      phone: '+1 555 0100',
      openingHoursRaw: 'Mo-Fr 09:00-22:00',
      diet: { vegetarian: true, vegan: true, glutenFree: true, halal: false },
      features: { outdoor: true, takeaway: true, delivery: true, wheelchair: true },
    });
    expect(place?.cuisines).toEqual(expect.arrayContaining(['mexican']));
    expect(place?.hours.state).toBe('open');
    expect(place?.distanceKm).toBeGreaterThan(0);
    expect(place?.distanceKm).toBeLessThan(0.2);
  });

  it('uses the way/relation center when coordinates are not on the element', () => {
    const place = placeFromOsm(
      { type: 'way', id: 7, center: { lat: 43.66, lon: -79.39 }, tags: { name: 'Way Place', amenity: 'cafe' } },
      ORIGIN,
      timezone,
      NOW,
    );
    expect(place?.id).toBe('way/7');
    expect(place?.lat).toBe(43.66);
    expect(place?.categoryKey).toBe('cafe');
  });

  it('rejects unnamed, unsupported, and coordinate-less elements', () => {
    expect(placeFromOsm(element({ tags: { amenity: 'restaurant' } }), ORIGIN, timezone, NOW)).toBeNull();
    expect(
      placeFromOsm(element({ tags: { name: 'Bank', amenity: 'bank' } }), ORIGIN, timezone, NOW),
    ).toBeNull();
    expect(placeFromOsm({ type: 'node', id: 3, tags: { name: 'Ghost', amenity: 'cafe' } }, ORIGIN, timezone, NOW)).toBeNull();
  });

  it('treats cuisine=vegan as a vegan/vegetarian diet signal', () => {
    const place = placeFromOsm(
      element({ tags: { name: 'Plant Place', amenity: 'fast_food', cuisine: 'vegan;burgers' } }),
      ORIGIN,
      timezone,
      NOW,
    );
    expect(place?.diet.vegan).toBe(true);
    expect(place?.diet.vegetarian).toBe(true);
    expect(place?.hours.state).toBe('unknown');
  });
});

describe('parseOverpassElements', () => {
  it('filters out places beyond the radius and sorts by distance', () => {
    const far = placeFromOsm(
      element({ type: 'node', id: 2, lat: 43.75, lon: -79.5, tags: { name: 'Far Away', amenity: 'cafe' } }),
      ORIGIN,
      'America/Toronto',
      NOW,
    );
    expect(far?.distanceKm).toBeGreaterThan(5);
    const places = parseOverpassElements(
      [
        element({ type: 'node', id: 10, lat: 43.66, lon: -79.39, tags: { name: 'Further', amenity: 'cafe' } }),
        element({ type: 'node', id: 11, lat: 43.654, lon: -79.384, tags: { name: 'Closer', amenity: 'restaurant' } }),
        element({ type: 'node', id: 12, lat: 43.75, lon: -79.5, tags: { name: 'Outside', amenity: 'cafe' } }),
      ],
      ORIGIN,
      5,
      NOW,
    );
    expect(places.map((p) => p.name)).toEqual(['Closer', 'Further']);
  });

  it('dedupes same-named places within 35 m and keeps the richer record', () => {
    const bare = element({
      type: 'node',
      id: 21,
      lat: 43.654,
      lon: -79.384,
      tags: { name: 'Twin Cafe', amenity: 'cafe' },
    });
    const rich = element({
      type: 'node',
      id: 22,
      lat: 43.65408,
      lon: -79.38402,
      tags: { name: 'Twin Cafe', amenity: 'cafe', opening_hours: '24/7', website: 'https://twin.example' },
    });
    const elsewhere = element({
      type: 'node',
      id: 23,
      lat: 43.664,
      lon: -79.394,
      tags: { name: 'Twin Cafe', amenity: 'cafe' },
    });
    const places = parseOverpassElements([bare, rich, elsewhere], ORIGIN, 5, NOW);
    expect(places).toHaveLength(2);
    const kept = places.find((p) => p.id === 'node/22');
    expect(kept).toBeDefined();
    expect(places.find((p) => p.id === 'node/21')).toBeUndefined();
  });

  it('dedupePlaces keeps places with different names at the same spot', () => {
    const a = placeFromOsm(element({ tags: { name: 'A', amenity: 'cafe' } }), ORIGIN, 'UTC', NOW)!;
    const b = placeFromOsm(element({ id: 2, tags: { name: 'B', amenity: 'cafe' } }), ORIGIN, 'UTC', NOW)!;
    expect(dedupePlaces([a, b])).toHaveLength(2);
  });

  it('computes haversine distance accurately', () => {
    // Toronto → Montreal is roughly 505 km.
    const km = haversineKm(43.6532, -79.3832, 45.5019, -73.5674);
    expect(km).toBeGreaterThan(495);
    expect(km).toBeLessThan(515);
  });
});
