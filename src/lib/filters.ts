import type { Filters, Place } from '../types';
import { CUISINE_GROUP_LABELS, DIET_META, FEATURE_META } from '../data/taxonomy';

export function matchesFilters(place: Place, filters: Filters): boolean {
  if (filters.openNow) {
    if (place.hours.state === 'closed') return false;
    if (place.hours.state === 'unknown' && !filters.includeUnknownHours) return false;
  }
  if (filters.categories.length > 0 && !filters.categories.includes(place.categoryKey)) return false;
  if (filters.cuisines.length > 0 && !filters.cuisines.some((group) => place.cuisines.includes(group))) return false;
  if (filters.diets.length > 0 && !filters.diets.every((diet) => place.diet[diet])) return false;
  if (filters.features.length > 0 && !filters.features.every((feature) => place.features[feature])) return false;
  return true;
}

export function filterPlaces(places: Place[], filters: Filters): Place[] {
  return places.filter((place) => matchesFilters(place, filters));
}

export function countActiveFilters(filters: Filters): number {
  let count = 0;
  if (filters.openNow) count += 1;
  if (filters.openNow && !filters.includeUnknownHours) count += 1;
  count += filters.categories.length;
  count += filters.cuisines.length;
  count += filters.diets.length;
  count += filters.features.length;
  return count;
}

/** Toggle a value in an array, returning a new array. */
export function toggleValue<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter((v) => v !== value) : [...values, value];
}

/** Short description of the selected filters for the results header. */
export function describeFilters(filters: Filters): string[] {
  const parts: string[] = [];
  if (filters.openNow) parts.push(filters.includeUnknownHours ? 'Open now (or hours unlisted)' : 'Confirmed open now');
  else parts.push('Any time');
  if (filters.cuisines.length > 0) {
    parts.push(filters.cuisines.map((key) => CUISINE_GROUP_LABELS[key] ?? key).join(' or '));
  }
  if (filters.diets.length > 0) {
    parts.push(
      filters.diets
        .map((key) => DIET_META.find((meta) => meta.key === key)?.label ?? key)
        .join(' + '),
    );
  }
  if (filters.features.length > 0) {
    parts.push(
      filters.features
        .map((key) => FEATURE_META.find((meta) => meta.key === key)?.label.toLowerCase() ?? key)
        .join(' + '),
    );
  }
  if (filters.categories.length > 0) {
    parts.push(`${filters.categories.length} place type${filters.categories.length > 1 ? 's' : ''}`);
  }
  return parts;
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/**
 * Pick which matching places go on the wheel. When there are more matches than
 * the wheel limit, a uniform random subset is chosen; every match therefore
 * has the same probability of winning (limit / matches × 1 / limit = 1 / matches).
 */
export function pickWheelPlaces(matches: Place[], limit: number, rng: () => number = Math.random): Place[] {
  if (matches.length === 0) return [];
  const safeLimit = Math.max(1, Math.floor(limit));
  if (matches.length <= safeLimit) {
    return shuffleInPlace([...matches], rng);
  }
  const pool = [...matches];
  for (let i = 0; i < safeLimit; i += 1) {
    const j = i + Math.floor(rng() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, safeLimit);
}
