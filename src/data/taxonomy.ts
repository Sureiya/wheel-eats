import type { CategoryKey, DietKey, FeatureKey, RawCategory } from '../types';

export interface CategoryMeta {
  key: CategoryKey;
  label: string;
  raw: RawCategory[];
}

export const CATEGORY_META: CategoryMeta[] = [
  { key: 'restaurant', label: 'Restaurants', raw: ['restaurant'] },
  { key: 'fast_food', label: 'Fast food', raw: ['fast_food', 'food_court'] },
  { key: 'cafe', label: 'Cafés', raw: ['cafe'] },
  { key: 'bakery', label: 'Bakeries', raw: ['bakery'] },
  { key: 'dessert', label: 'Ice cream & sweets', raw: ['ice_cream'] },
  { key: 'bar', label: 'Bars & pubs', raw: ['bar', 'pub', 'biergarten'] },
];

export const RAW_CATEGORY_LABELS: Record<RawCategory, string> = {
  restaurant: 'Restaurant',
  fast_food: 'Fast food',
  food_court: 'Food court',
  cafe: 'Café',
  bakery: 'Bakery',
  ice_cream: 'Ice cream',
  bar: 'Bar',
  pub: 'Pub',
  biergarten: 'Beer garden',
};

export function categoryKeyFor(raw: RawCategory): CategoryKey {
  switch (raw) {
    case 'restaurant':
      return 'restaurant';
    case 'fast_food':
    case 'food_court':
      return 'fast_food';
    case 'cafe':
      return 'cafe';
    case 'bakery':
      return 'bakery';
    case 'ice_cream':
      return 'dessert';
    case 'bar':
    case 'pub':
    case 'biergarten':
      return 'bar';
  }
}

export const DIET_META: { key: DietKey; label: string; osmKey: string }[] = [
  { key: 'vegetarian', label: 'Vegetarian', osmKey: 'diet:vegetarian' },
  { key: 'vegan', label: 'Vegan', osmKey: 'diet:vegan' },
  { key: 'glutenFree', label: 'Gluten-free', osmKey: 'diet:gluten_free' },
  { key: 'halal', label: 'Halal', osmKey: 'diet:halal' },
];

export const FEATURE_META: { key: FeatureKey; label: string; hint: string }[] = [
  { key: 'outdoor', label: 'Outdoor seating', hint: 'Has a patio or outdoor tables' },
  { key: 'takeaway', label: 'Takeaway', hint: 'Offers takeaway or counter service' },
  { key: 'delivery', label: 'Delivery', hint: 'Offers delivery' },
  { key: 'wheelchair', label: 'Wheelchair access', hint: 'Marked wheelchair accessible' },
];

export interface CuisineGroup {
  key: string;
  label: string;
  /** Show directly in the filter bar, the rest live under "More". */
  primary?: boolean;
  tokens: string[];
}

export const CUISINE_GROUPS: CuisineGroup[] = [
  {
    key: 'pizza',
    label: 'Pizza',
    primary: true,
    tokens: ['pizza', 'pizzeria'],
  },
  {
    key: 'italian',
    label: 'Italian',
    primary: true,
    tokens: ['italian', 'pasta', 'risotto', 'trattoria', 'osteria'],
  },
  {
    key: 'mexican',
    label: 'Mexican',
    primary: true,
    tokens: ['mexican', 'tacos', 'taco', 'burrito', 'burritos', 'tex_mex', 'tamale', 'tamales', 'quesadilla'],
  },
  {
    key: 'japanese',
    label: 'Japanese & sushi',
    primary: true,
    tokens: [
      'japanese',
      'sushi',
      'ramen',
      'udon',
      'soba',
      'tempura',
      'donburi',
      'yakitori',
      'izakaya',
      'bento',
      'onigiri',
      'omakase',
      'teppanyaki',
      'tonkatsu',
    ],
  },
  {
    key: 'chinese',
    label: 'Chinese',
    primary: true,
    tokens: [
      'chinese',
      'dim_sum',
      'cantonese',
      'sichuan',
      'szechuan',
      'dumpling',
      'dumplings',
      'hakka',
      'hunan',
      'shanghainese',
      'noodle',
      'noodles',
      'wok',
    ],
  },
  {
    key: 'indian',
    label: 'Indian',
    primary: true,
    tokens: ['indian', 'curry', 'biryani', 'tandoori', 'south_indian', 'dosa', 'punjabi', 'mughlai', 'goan'],
  },
  {
    key: 'thai',
    label: 'Thai',
    primary: true,
    tokens: ['thai'],
  },
  {
    key: 'vietnamese',
    label: 'Vietnamese',
    primary: true,
    tokens: ['vietnamese', 'pho', 'banh_mi', 'bun_bo_hue'],
  },
  {
    key: 'korean',
    label: 'Korean',
    primary: true,
    tokens: ['korean', 'bibimbap', 'kbbq', 'tteokbokki'],
  },
  {
    key: 'burgers',
    label: 'Burgers',
    primary: true,
    tokens: ['burger', 'burgers', 'hamburger', 'hamburgers', 'cheeseburger'],
  },
  {
    key: 'middle_eastern',
    label: 'Middle Eastern',
    primary: true,
    tokens: [
      'middle_eastern',
      'lebanese',
      'persian',
      'iranian',
      'syrian',
      'iraqi',
      'israeli',
      'palestinian',
      'jordanian',
      'arab',
      'turkish',
      'kebab',
      'doner',
      'shawarma',
      'falafel',
      'hummus',
    ],
  },
  {
    key: 'caribbean',
    label: 'Caribbean',
    primary: true,
    tokens: [
      'caribbean',
      'jamaican',
      'trinidadian',
      'haitian',
      'cuban',
      'dominican',
      'barbadian',
      'west_indian',
      'roti',
      'rotis',
      'jerk',
    ],
  },
  {
    key: 'african',
    label: 'African',
    primary: true,
    tokens: [
      'african',
      'ethiopian',
      'eritrean',
      'nigerian',
      'ghanaian',
      'senegalese',
      'south_african',
      'moroccan',
      'tunisian',
      'algerian',
      'egyptian',
      'somali',
      'kenyan',
    ],
  },
  {
    key: 'american',
    label: 'American',
    primary: true,
    tokens: ['american', 'diner', 'soul_food', 'comfort_food', 'californian', 'new_american', 'hot_dog', 'hot_dogs'],
  },
  {
    key: 'cafe',
    label: 'Coffee & tea',
    primary: true,
    tokens: ['coffee_shop', 'coffee', 'cafe', 'café', 'tea', 'tea_house', 'bubble_tea', 'boba', 'espresso'],
  },
  {
    key: 'sandwiches',
    label: 'Sandwiches & deli',
    tokens: ['sandwich', 'sandwiches', 'deli', 'sub', 'subs', 'wrap', 'wraps', 'bagel', 'bagels'],
  },
  {
    key: 'breakfast',
    label: 'Breakfast & brunch',
    tokens: ['breakfast', 'brunch', 'pancake', 'pancakes', 'waffle', 'waffles', 'eggs', 'egg'],
  },
  {
    key: 'mediterranean',
    label: 'Mediterranean',
    tokens: [
      'mediterranean',
      'greek',
      'lebanese',
      'turkish',
      'falafel',
      'hummus',
      'kebab',
      'doner',
      'shawarma',
      'israeli',
    ],
  },
  {
    key: 'bbq',
    label: 'BBQ & grill',
    tokens: ['barbecue', 'bbq', 'grill', 'grilled', 'steak_house', 'steakhouse', 'steak', 'ribs', 'smokehouse', 'smoked'],
  },
  {
    key: 'seafood',
    label: 'Seafood',
    tokens: ['seafood', 'fish', 'fish_and_chips', 'oyster', 'oysters', 'crab', 'lobster', 'shrimp', 'prawns'],
  },
  {
    key: 'latin',
    label: 'Latin American',
    tokens: [
      'latin_american',
      'peruvian',
      'colombian',
      'venezuelan',
      'argentinian',
      'brazilian',
      'chilean',
      'ecuadorian',
      'salvadoran',
      'honduran',
      'nicaraguan',
      'costa_rican',
      'panamanian',
      'bolivian',
      'paraguayan',
      'uruguayan',
      'empanada',
      'empanadas',
    ],
  },
  {
    key: 'french',
    label: 'French',
    tokens: ['french', 'bistro', 'crepe', 'crepes', 'crêpe', 'crêpes', 'brasserie'],
  },
  {
    key: 'spanish',
    label: 'Spanish & tapas',
    tokens: ['spanish', 'tapas', 'paella', 'basque', 'catalan', 'pintxos'],
  },
  {
    key: 'european',
    label: 'European',
    tokens: [
      'european',
      'german',
      'british',
      'irish',
      'polish',
      'russian',
      'ukrainian',
      'hungarian',
      'czech',
      'austrian',
      'swiss',
      'belgian',
      'dutch',
      'scandinavian',
      'portuguese',
      'croatian',
      'serbian',
      'bosnian',
      'romanian',
      'bulgarian',
      'georgian',
      'italian',
    ],
  },
  {
    key: 'asian',
    label: 'Other Asian',
    tokens: [
      'asian',
      'filipino',
      'indonesian',
      'malaysian',
      'singaporean',
      'burmese',
      'cambodian',
      'laotian',
      'pakistani',
      'bangladeshi',
      'sri_lankan',
      'nepalese',
      'tibetan',
      'mongolian',
      'taiwanese',
      'hawaiian',
      'pacific_rim',
      'fusion_asian',
    ],
  },
  {
    key: 'healthy',
    label: 'Healthy & veggie',
    tokens: ['salad', 'salads', 'healthy', 'poke', 'acai', 'açaí', 'bowl', 'bowls', 'juice', 'juices', 'smoothie', 'smoothies', 'raw', 'vegan', 'vegetarian', 'plant_based'],
  },
  {
    key: 'dessert',
    label: 'Bakery & desserts',
    tokens: [
      'bakery',
      'cake',
      'cakes',
      'pastry',
      'pastries',
      'dessert',
      'desserts',
      'ice_cream',
      'gelato',
      'donut',
      'donuts',
      'doughnut',
      'doughnuts',
      'cupcake',
      'cupcakes',
      'chocolate',
      'candy',
      'frozen_yogurt',
      'creperie',
      'pie',
      'pies',
    ],
  },
  {
    key: 'chicken',
    label: 'Chicken & wings',
    tokens: ['chicken', 'fried_chicken', 'wings', 'buffalo_wings', 'chicken_wings', 'rotisserie'],
  },
];

const TOKEN_TO_GROUPS = new Map<string, string[]>();
for (const group of CUISINE_GROUPS) {
  for (const token of group.tokens) {
    const existing = TOKEN_TO_GROUPS.get(token) ?? [];
    if (!existing.includes(group.key)) existing.push(group.key);
    TOKEN_TO_GROUPS.set(token, existing);
  }
}

/** Normalize a raw OSM cuisine token ("Tex-Mex" → "tex_mex"). */
export function normalizeToken(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[\s-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

const TOKEN_DISPLAY: Record<string, string> = {
  bbq: 'BBQ',
  tex_mex: 'Tex-Mex',
  fish_and_chips: 'Fish & chips',
  coffee_shop: 'Coffee',
  tea_house: 'Tea house',
  bubble_tea: 'Bubble tea',
  dim_sum: 'Dim sum',
  ice_cream: 'Ice cream',
  frozen_yogurt: 'Frozen yogurt',
  fried_chicken: 'Fried chicken',
  chicken_wings: 'Chicken wings',
  soul_food: 'Soul food',
  new_american: 'New American',
  middle_eastern: 'Middle Eastern',
  latin_american: 'Latin American',
  south_indian: 'South Indian',
  west_indian: 'West Indian',
  south_african: 'South African',
  costa_rican: 'Costa Rican',
  hot_dog: 'Hot dog',
  hot_dogs: 'Hot dogs',
  banh_mi: 'Bánh mì',
  bun_bo_hue: 'Bún bò Huế',
  acai: 'Açaí',
  cafe: 'Café',
  crêpe: 'Crêpe',
  crêpes: 'Crêpes',
  crepe: 'Crêpe',
  crepes: 'Crêpes',
  plant_based: 'Plant-based',
  steak_house: 'Steakhouse',
  fast_food: 'Fast food',
  biergarten: 'Beer garden',
  doner: 'Döner',
};

export function prettyCuisineTag(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (TOKEN_DISPLAY[cleaned]) return TOKEN_DISPLAY[cleaned];
  const normalized = normalizeToken(raw);
  if (TOKEN_DISPLAY[normalized]) return TOKEN_DISPLAY[normalized];
  return normalized
    .split('_')
    .filter(Boolean)
    .map((word) => (word.length <= 2 && word !== 'bbq' ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

export interface CuisineMatch {
  groups: string[];
  tags: string[];
  tokens: string[];
}

/** Turn an OSM `cuisine` tag into filter groups + pretty display tags. */
export function parseCuisines(rawCuisine: string | undefined, rawCategory: RawCategory): CuisineMatch {
  const rawTokens = (rawCuisine ?? '')
    .split(';')
    .map((token) => token.trim())
    .filter(Boolean)
    .filter((token) => token.toLowerCase() !== 'yes');

  const groups = new Set<string>();
  const tags: string[] = [];
  const tokens: string[] = [];

  // Generic amenity words sometimes appear in `cuisine`; they add nothing to
  // display labels once the category ("Restaurant", "Café", …) is shown.
  const genericTags = new Set(['restaurant', 'food', 'fast_food', 'food_court', 'bar', 'pub', 'cafe', 'bakery', 'ice_cream', 'biergarten']);

  for (const raw of rawTokens) {
    const normalized = normalizeToken(raw);
    if (!normalized) continue;
    tokens.push(normalized);
    const pretty = prettyCuisineTag(raw);
    if (pretty && !genericTags.has(normalized) && !tags.includes(pretty)) tags.push(pretty);
    const mapped = TOKEN_TO_GROUPS.get(normalized);
    if (mapped) {
      mapped.forEach((group) => groups.add(group));
    } else {
      // Try individual words for composite tags like "italian_restaurant".
      for (const part of normalized.split('_')) {
        TOKEN_TO_GROUPS.get(part)?.forEach((group) => groups.add(group));
      }
    }
  }

  // Category-implied groups make filters useful even when `cuisine` is untagged.
  if (rawCategory === 'cafe') groups.add('cafe');
  if (rawCategory === 'bakery' || rawCategory === 'ice_cream') groups.add('dessert');

  return { groups: [...groups], tags, tokens };
}

export const CUISINE_GROUP_LABELS: Record<string, string> = Object.fromEntries(
  CUISINE_GROUPS.map((group) => [group.key, group.label]),
);

/**
 * Put cuisine tags that match the active craving filter first, so a "Pizza"
 * filter shows "Pizza · …" even when the raw OSM tags put pizza last.
 */
export function prioritizedCuisineTags(tags: string[], activeGroups: string[]): string[] {
  if (activeGroups.length === 0 || tags.length <= 1) return tags;
  const active = new Set(activeGroups);
  const matching: string[] = [];
  const rest: string[] = [];
  for (const tag of tags) {
    const groups = parseCuisines(tag, 'restaurant').groups;
    if (groups.some((group) => active.has(group))) matching.push(tag);
    else rest.push(tag);
  }
  return [...matching, ...rest];
}
