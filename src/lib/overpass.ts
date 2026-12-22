import type { DietKey, FeatureKey, Place, RawCategory } from '../types';
import { categoryKeyFor, parseCuisines, RAW_CATEGORY_LABELS } from '../data/taxonomy';
import { evaluateOpeningHours, getTimezone } from './hours';

const ALLOWED_CATEGORIES: RawCategory[] = [
  'restaurant',
  'fast_food',
  'cafe',
  'bakery',
  'ice_cream',
  'food_court',
  'bar',
  'pub',
  'biergarten',
];

const AMENITY_REGEX = `^(${ALLOWED_CATEGORIES.join('|')})$`;

export const OVERPASS_ENDPOINTS = [
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

export class OverpassError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OverpassError';
  }
}

export function buildOverpassQuery(lat: number, lon: number, radiusKm: number): string {
  const meters = Math.round(radiusKm * 1000);
  return [
    '[out:json][timeout:25];',
    '(',
    `nwr["amenity"~"${AMENITY_REGEX}"]["name"](around:${meters},${lat.toFixed(6)},${lon.toFixed(6)});`,
    ');',
    'out tags center;',
  ].join('');
}

export interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export interface ParsedOsmPlace {
  id: string;
  name: string;
  lat: number;
  lon: number;
  tags: Record<string, string>;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371.0088;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isTruthyOsmValue(value: string | undefined): boolean {
  if (!value) return false;
  const v = value.trim().toLowerCase();
  return v === 'yes' || v === 'only';
}

function cleanWebsite(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  let candidate = raw.trim();
  if (!candidate) return undefined;
  if (candidate.startsWith('//')) candidate = `https:${candidate}`;
  if (!/^https?:\/\//i.test(candidate)) candidate = `https://${candidate}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return undefined;
    return url.toString();
  } catch {
    return undefined;
  }
}

function buildAddress(tags: Record<string, string>): string {
  const line = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ').trim();
  const city = tags['addr:city'] || tags['addr:suburb'] || tags['addr:town'] || tags['addr:village'] || '';
  if (line && city) return `${line}, ${city}`;
  if (line) return line;
  return tags['addr:full'] || city || '';
}

/**
 * Convert one OSM element (+ its tags) into our Place model. Returns null for
 * unnamed or unsupported entries. Pure and deterministic for a given `now`.
 */
export function placeFromOsm(
  element: Pick<OverpassElement, 'type' | 'id' | 'lat' | 'lon' | 'center' | 'tags'>,
  origin: { lat: number; lon: number },
  timezone: string,
  now: Date,
  countryCode?: string,
): Place | null {
  const tags = element.tags ?? {};
  const name = (tags.name || tags.brand || '').trim();
  if (!name) return null;

  const rawCategory = (tags.amenity || '').trim().toLowerCase() as RawCategory;
  if (!ALLOWED_CATEGORIES.includes(rawCategory)) return null;

  const lat = element.lat ?? element.center?.lat;
  const lon = element.lon ?? element.center?.lon;
  if (typeof lat !== 'number' || typeof lon !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }

  const cuisine = parseCuisines(tags.cuisine, rawCategory);
  const categoryKey = categoryKeyFor(rawCategory);

  const dietValue = (osmKey: string) => isTruthyOsmValue(tags[osmKey]);
  const diet: Record<DietKey, boolean> = {
    vegetarian: dietValue('diet:vegetarian') || cuisine.tokens.includes('vegetarian') || cuisine.tokens.includes('vegan'),
    vegan: dietValue('diet:vegan') || cuisine.tokens.includes('vegan'),
    glutenFree: dietValue('diet:gluten_free'),
    halal: dietValue('diet:halal'),
  };

  const features: Record<FeatureKey, boolean> = {
    outdoor: tags.outdoor_seating === 'yes' || tags.outdoor_seating === 'terraces' || tags.outdoor_seating === 'patio',
    takeaway: isTruthyOsmValue(tags.takeaway) || isTruthyOsmValue(tags['takeaway:yes']),
    delivery: isTruthyOsmValue(tags.delivery),
    wheelchair: tags.wheelchair === 'yes',
  };

  return {
    id: `${element.type}/${element.id}`,
    name,
    lat,
    lon,
    category: rawCategory,
    categoryKey,
    categoryLabel: RAW_CATEGORY_LABELS[rawCategory],
    cuisines: cuisine.groups,
    cuisineTags: cuisine.tags,
    distanceKm: haversineKm(origin.lat, origin.lon, lat, lon),
    address: buildAddress(tags),
    website: cleanWebsite(tags.website || tags['contact:website'] || tags.url),
    phone: (tags.phone || tags['contact:phone'] || '').trim() || undefined,
    openingHoursRaw: tags.opening_hours?.trim() || undefined,
    hours: evaluateOpeningHours(tags.opening_hours, timezone, now, countryCode),
    diet,
    features,
  };
}

function richnessScore(place: Place): number {
  let score = 0;
  if (place.openingHoursRaw) score += place.hours.state !== 'unknown' ? 4 : 2;
  if (place.website) score += 2;
  if (place.address) score += 1;
  if (place.phone) score += 1;
  if (place.cuisineTags.length) score += 1;
  return score;
}

/** Remove near-duplicate POIs (same name within ~35 m), keeping the richest. */
export function dedupePlaces(places: Place[]): Place[] {
  const sorted = [...places].sort((a, b) => richnessScore(b) - richnessScore(a) || a.distanceKm - b.distanceKm);
  const kept: Place[] = [];
  const keyFor = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  for (const place of sorted) {
    const key = keyFor(place.name);
    const duplicate = kept.some(
      (other) => keyFor(other.name) === key && haversineKm(place.lat, place.lon, other.lat, other.lon) < 0.035,
    );
    if (!duplicate) kept.push(place);
  }
  return kept;
}

export function parseOverpassElements(
  elements: OverpassElement[],
  origin: { lat: number; lon: number },
  radiusKm: number,
  now: Date = new Date(),
  countryCode?: string,
): Place[] {
  const timezone = getTimezone(origin.lat, origin.lon);
  const places: Place[] = [];
  for (const element of elements) {
    const place = placeFromOsm(element, origin, timezone, now, countryCode);
    if (place && place.distanceKm <= radiusKm + 0.03) places.push(place);
  }
  return dedupePlaces(places).sort((a, b) => a.distanceKm - b.distanceKm);
}

async function requestEndpoint(
  endpoint: string,
  query: string,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<OverpassElement[]> {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        Accept: 'application/json',
      },
      body: new URLSearchParams({ data: query }).toString(),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('Endpoint did not return JSON');
    }
    const elements = (data as { elements?: unknown }).elements;
    if (!Array.isArray(elements)) throw new Error('Response is missing elements');
    return elements as OverpassElement[];
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onAbort);
  }
}

/**
 * Query live restaurant data. Races two public Overpass mirrors, aborts the
 * loser, then falls back to a third mirror. Throws OverpassError if all fail.
 */
export async function fetchRestaurants(
  lat: number,
  lon: number,
  radiusKm: number,
  signal?: AbortSignal,
): Promise<{ elements: OverpassElement[]; endpoint: string }> {
  const query = buildOverpassQuery(lat, lon, radiusKm);
  const [first, second, third] = OVERPASS_ENDPOINTS;

  const racePair = async (): Promise<{ elements: OverpassElement[]; endpoint: string }> => {
    const controllers = [new AbortController(), new AbortController()];
    const onOuterAbort = () => controllers.forEach((c) => c.abort());
    signal?.addEventListener('abort', onOuterAbort, { once: true });
    const attempts = [first, second].map((endpoint, i) =>
      requestEndpoint(endpoint, query, 24_000, controllers[i].signal).then((elements) => {
        // Winner: cancel the sibling request so we don't keep loading a mirror.
        controllers.forEach((c, j) => {
          if (j !== i) c.abort();
        });
        return { elements, endpoint };
      }),
    );
    try {
      return await Promise.any(attempts);
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new OverpassError('Both primary mirrors failed');
    } finally {
      signal?.removeEventListener('abort', onOuterAbort);
    }
  };

  try {
    return await racePair();
  } catch (error) {
    if (signal?.aborted) {
      throw error;
    }
    // Fall through to the final mirror.
  }

  try {
    const elements = await requestEndpoint(third, query, 24_000, signal);
    return { elements, endpoint: third };
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new OverpassError(
      'The live restaurant map is taking a break. All OpenStreetMap mirrors were unreachable — try again in a moment.',
    );
  }
}

export async function loadPlacesNear(
  lat: number,
  lon: number,
  radiusKm: number,
  signal?: AbortSignal,
  now: Date = new Date(),
  countryCode?: string,
): Promise<{ places: Place[]; elementCount: number; endpoint: string }> {
  const { elements, endpoint } = await fetchRestaurants(lat, lon, radiusKm, signal);
  const places = parseOverpassElements(elements, { lat, lon }, radiusKm, now, countryCode);
  return { places, elementCount: elements.length, endpoint };
}
