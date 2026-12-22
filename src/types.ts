export type RawCategory =
  | 'restaurant'
  | 'fast_food'
  | 'cafe'
  | 'bakery'
  | 'ice_cream'
  | 'food_court'
  | 'bar'
  | 'pub'
  | 'biergarten';

export type CategoryKey = 'restaurant' | 'fast_food' | 'cafe' | 'bakery' | 'dessert' | 'bar';

export type DietKey = 'vegetarian' | 'vegan' | 'glutenFree' | 'halal';
export type FeatureKey = 'outdoor' | 'takeaway' | 'delivery' | 'wheelchair';

export interface HoursInfo {
  state: 'open' | 'closed' | 'unknown';
  /** Short human label, e.g. "Open · closes 10 PM". */
  label: string;
  /** Longer explanation for tooltips and cards. */
  detail: string;
  closesAt?: string;
  opensAt?: string;
  is24h?: boolean;
  closingSoon?: boolean;
}

export interface Place {
  id: string;
  name: string;
  lat: number;
  lon: number;
  category: RawCategory;
  categoryKey: CategoryKey;
  categoryLabel: string;
  /** Canonical cuisine group keys this place belongs to. */
  cuisines: string[];
  /** Human-readable cuisine tags from OSM, e.g. ["Italian", "Pizza"]. */
  cuisineTags: string[];
  distanceKm: number;
  address: string;
  website?: string;
  phone?: string;
  openingHoursRaw?: string;
  hours: HoursInfo;
  diet: Record<DietKey, boolean>;
  features: Record<FeatureKey, boolean>;
}

export interface LocationResult {
  label: string;
  displayName: string;
  lat: number;
  lon: number;
  /** ISO 3166-1 alpha-2 country code (e.g. "ca"), used for public-holiday rules. */
  countryCode?: string;
}

export interface Filters {
  openNow: boolean;
  includeUnknownHours: boolean;
  categories: CategoryKey[];
  cuisines: string[];
  diets: DietKey[];
  features: FeatureKey[];
}

export const DEFAULT_FILTERS: Filters = {
  openNow: true,
  includeUnknownHours: true,
  categories: [],
  cuisines: [],
  diets: [],
  features: [],
};
