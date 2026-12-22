import type { LocationResult } from '../types';

const NOMINATIM = 'https://nominatim.openstreetmap.org';

export interface NominatimPlace {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  name?: string;
  type?: string;
  category?: string;
  addresstype?: string;
  address?: Record<string, string>;
}

export class GeocodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GeocodeError';
  }
}

function checkResponse(res: Response): void {
  if (!res.ok) {
    throw new GeocodeError(`Location search is unavailable right now (HTTP ${res.status}).`);
  }
}

/** Parse "43.6532, -79.3832" style input. */
export function parseCoordinates(input: string): { lat: number; lon: number } | null {
  const match = input.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lon = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return { lat, lon };
}

export function shortPlaceLabel(result: NominatimPlace): string {
  const name = result.name?.trim();
  if (name) return name;
  const address = result.address ?? {};
  const locality =
    address.city ||
    address.town ||
    address.village ||
    address.municipality ||
    address.hamlet ||
    address.county;
  if (locality) return locality;
  return result.display_name.split(',')[0]?.trim() || 'Selected place';
}

export function toLocationResult(result: NominatimPlace): LocationResult {
  const lat = Number(result.lat);
  const lon = Number(result.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new GeocodeError('That place came back without usable coordinates.');
  }
  return {
    label: shortPlaceLabel(result),
    displayName: result.display_name,
    lat,
    lon,
    countryCode: result.address?.country_code?.toLowerCase(),
  };
}

export async function searchPlaces(query: string, signal?: AbortSignal): Promise<NominatimPlace[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const params = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    limit: '6',
    'accept-language': 'en',
    q: trimmed,
  });
  const res = await fetch(`${NOMINATIM}/search?${params.toString()}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  checkResponse(res);
  const data: unknown = await res.json();
  if (!Array.isArray(data)) return [];
  return data.filter(
    (item): item is NominatimPlace =>
      Boolean(item) && typeof item === 'object' && 'lat' in item && 'lon' in item && 'display_name' in item,
  );
}

export async function geocodeFirst(query: string, signal?: AbortSignal): Promise<LocationResult> {
  const coords = parseCoordinates(query);
  if (coords) {
    return reverseLocation(coords.lat, coords.lon, signal, 'Dropped pin');
  }
  const results = await searchPlaces(query, signal);
  if (results.length === 0) {
    throw new GeocodeError(`We couldn't find “${query.trim()}”. Try a city, neighbourhood, or full address.`);
  }
  return toLocationResult(results[0]);
}

export async function reverseLocation(
  lat: number,
  lon: number,
  signal?: AbortSignal,
  fallbackLabel = 'Your location',
): Promise<LocationResult> {
  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      addressdetails: '1',
      zoom: '14',
      'accept-language': 'en',
      lat: String(lat),
      lon: String(lon),
    });
    const res = await fetch(`${NOMINATIM}/reverse?${params.toString()}`, {
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error('reverse geocode failed');
    const data = (await res.json()) as Partial<NominatimPlace> & { error?: string };
    if (data.error || !data.display_name) throw new Error('no address');
    const label = shortPlaceLabel(data as NominatimPlace);
    return {
      label: label || fallbackLabel,
      displayName: data.display_name,
      lat,
      lon,
      countryCode: data.address?.country_code?.toLowerCase(),
    };
  } catch (error) {
    if (signal?.aborted) throw error;
    return { label: fallbackLabel, displayName: `${lat.toFixed(4)}, ${lon.toFixed(4)}`, lat, lon };
  }
}
