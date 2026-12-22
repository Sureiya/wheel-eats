export type DistanceUnit = 'km' | 'mi';

export function kmToUnit(km: number, unit: DistanceUnit): number {
  return unit === 'km' ? km : km * 0.621371;
}

/** Round to `decimals` places and drop trailing zeros ("5.00" → "5", "1.20" → "1.2"). */
export function trimDecimals(value: number, decimals: number): string {
  const factor = 10 ** decimals;
  const rounded = Math.round((value + Number.EPSILON) * factor) / factor;
  return rounded.toFixed(decimals).replace(/\.?0+$/, '') || '0';
}

/** Radius readout: up to 3 decimals, trailing zeros removed (0.1 km … 25 km, e.g. 0.333 km). */
export function formatRadius(km: number, unit: DistanceUnit = 'km'): string {
  if (!Number.isFinite(km)) return '';
  const value = unit === 'mi' ? km * 0.621371 : km;
  return `${trimDecimals(value, 3)} ${unit}`;
}

/**
 * Distance labels with fine granularity:
 *  - metric: metres rounded to 10 m under 1 km, centimetre-free 2 decimals to 9.99 km, 1 decimal above
 *  - imperial: feet rounded to 10 ft under 0.1 mi, 2 decimals to 9.99 mi, 1 decimal above
 */
export function formatDistance(km: number, unit: DistanceUnit = 'km'): string {
  if (!Number.isFinite(km) || km < 0) return '';
  if (unit === 'mi') {
    const feet = km * 0.621371 * 5280;
    if (feet < 522) {
      return feet < 10 ? `${Math.max(1, Math.round(feet))} ft` : `${Math.round(feet / 10) * 10} ft`;
    }
    const miles = feet / 5280;
    return `${miles < 10 ? miles.toFixed(2) : miles.toFixed(1)} mi`;
  }
  const meters = km * 1000;
  if (meters < 995) {
    return meters < 10 ? `${Math.max(1, Math.round(meters))} m` : `${Math.round(meters / 10) * 10} m`;
  }
  return `${km < 10 ? km.toFixed(2) : km.toFixed(1)} km`;
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function mapsSearchUrl(name: string, lat: number, lon: number): string {
  const query = encodeURIComponent(`${name} ${lat.toFixed(6)},${lon.toFixed(6)}`);
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

export function mapsDirectionsUrl(name: string, lat: number, lon: number): string {
  const destination = encodeURIComponent(`${lat.toFixed(6)},${lon.toFixed(6)}`);
  const query = encodeURIComponent(name);
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}&destination_place_id=&travelmode=walking&q=${query}`;
}
