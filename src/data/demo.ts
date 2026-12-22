import type { LocationResult, Place } from '../types';
import { placeFromOsm } from '../lib/overpass';
import { getTimezone, wallClockInTimezone } from '../lib/hours';

export const DEFAULT_LOCATION: LocationResult = {
  label: 'Toronto',
  displayName: 'Toronto, Ontario, Canada',
  lat: 43.65348,
  lon: -79.38393,
  countryCode: 'ca',
};

interface DemoSeed {
  name: string;
  lat: number;
  lon: number;
  tags: Record<string, string>;
}

const DEMO_SEEDS: DemoSeed[] = [
  {
    name: 'Maple & Mortar Diner',
    lat: 43.6489,
    lon: -79.3952,
    tags: {
      amenity: 'restaurant',
      cuisine: 'breakfast;american',
      'addr:housenumber': '412',
      'addr:street': 'Queen Street West',
      'addr:city': 'Toronto',
      outdoor_seating: 'yes',
      takeaway: 'yes',
      wheelchair: 'yes',
      website: 'https://example.com/maple-mortar',
    },
  },
  {
    name: 'Casa Limón Taquería',
    lat: 43.6511,
    lon: -79.4021,
    tags: {
      amenity: 'restaurant',
      cuisine: 'mexican;tacos',
      'addr:housenumber': '88',
      'addr:street': 'Bathurst Street',
      'addr:city': 'Toronto',
      takeaway: 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'Nori Nine Sushi Bar',
    lat: 43.6608,
    lon: -79.3864,
    tags: {
      amenity: 'restaurant',
      cuisine: 'japanese;sushi',
      'addr:housenumber': '21',
      'addr:street': 'Carlton Street',
      'addr:city': 'Toronto',
      wheelchair: 'yes',
      delivery: 'yes',
    },
  },
  {
    name: 'Forno Rosso Pizzeria',
    lat: 43.6549,
    lon: -79.3712,
    tags: {
      amenity: 'restaurant',
      cuisine: 'pizza;italian',
      'addr:housenumber': '305',
      'addr:street': 'Parliament Street',
      'addr:city': 'Toronto',
      outdoor_seating: 'yes',
      takeaway: 'yes',
    },
  },
  {
    name: 'The Rusty Whisk',
    lat: 43.6464,
    lon: -79.3748,
    tags: {
      amenity: 'cafe',
      cuisine: 'coffee_shop;breakfast',
      'addr:housenumber': '144',
      'addr:street': 'King Street East',
      'addr:city': 'Toronto',
      takeaway: 'yes',
      outdoor_seating: 'yes',
      'diet:vegan': 'yes',
      'diet:vegetarian': 'yes',
      website: 'https://example.com/rusty-whisk',
    },
  },
  {
    name: 'Bao Bar',
    lat: 43.6555,
    lon: -79.3977,
    tags: {
      amenity: 'fast_food',
      cuisine: 'chinese;dim_sum',
      'addr:housenumber': '510',
      'addr:street': 'Spadina Avenue',
      'addr:city': 'Toronto',
      takeaway: 'yes',
    },
  },
  {
    name: 'Cedar & Thyme',
    lat: 43.6685,
    lon: -79.3899,
    tags: {
      amenity: 'restaurant',
      cuisine: 'lebanese;mediterranean',
      'addr:housenumber': '77',
      'addr:street': 'Charles Street West',
      'addr:city': 'Toronto',
      'diet:vegetarian': 'only',
      'diet:vegan': 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'Dumpling Union',
    lat: 43.6497,
    lon: -79.3844,
    tags: {
      amenity: 'restaurant',
      cuisine: 'chinese;dumplings',
      'addr:housenumber': '190',
      'addr:street': 'University Avenue',
      'addr:city': 'Toronto',
      takeaway: 'yes',
    },
  },
  {
    name: 'Curry & Kin',
    lat: 43.6574,
    lon: -79.4113,
    tags: {
      amenity: 'restaurant',
      cuisine: 'indian;curry',
      'addr:housenumber': '602',
      'addr:street': 'College Street',
      'addr:city': 'Toronto',
      'diet:vegetarian': 'yes',
      'diet:halal': 'yes',
      delivery: 'yes',
      takeaway: 'yes',
    },
  },
  {
    name: 'Bangkok Basil',
    lat: 43.6448,
    lon: -79.3921,
    tags: {
      amenity: 'restaurant',
      cuisine: 'thai',
      'addr:housenumber': '265',
      'addr:street': 'Adelaide Street West',
      'addr:city': 'Toronto',
      takeaway: 'yes',
      delivery: 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'Pho Lantern',
    lat: 43.6631,
    lon: -79.4012,
    tags: {
      amenity: 'restaurant',
      cuisine: 'vietnamese;pho',
      'addr:housenumber': '333',
      'addr:street': 'Bloor Street West',
      'addr:city': 'Toronto',
      takeaway: 'yes',
    },
  },
  {
    name: 'Seoul Crispy',
    lat: 43.6475,
    lon: -79.3872,
    tags: {
      amenity: 'fast_food',
      cuisine: 'korean;fried_chicken',
      'addr:housenumber': '52',
      'addr:street': 'Duncan Street',
      'addr:city': 'Toronto',
      takeaway: 'yes',
      delivery: 'yes',
    },
  },
  {
    name: 'Smash & Stack',
    lat: 43.6427,
    lon: -79.3866,
    tags: {
      amenity: 'fast_food',
      cuisine: 'burgers',
      'addr:housenumber': '221',
      'addr:street': 'Front Street West',
      'addr:city': 'Toronto',
      takeaway: 'yes',
      delivery: 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'Deli & Daughter',
    lat: 43.6711,
    lon: -79.3754,
    tags: {
      amenity: 'restaurant',
      cuisine: 'sandwiches;deli',
      'addr:housenumber': '480',
      'addr:street': 'Sherbourne Street',
      'addr:city': 'Toronto',
      takeaway: 'yes',
      'diet:vegetarian': 'yes',
    },
  },
  {
    name: 'Jerk Junction',
    lat: 43.6401,
    lon: -79.4058,
    tags: {
      amenity: 'fast_food',
      cuisine: 'caribbean;jamaican',
      'addr:housenumber': '118',
      'addr:street': 'Niagara Street',
      'addr:city': 'Toronto',
      takeaway: 'yes',
      delivery: 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'Addis Table',
    lat: 43.6655,
    lon: -79.4142,
    tags: {
      amenity: 'restaurant',
      cuisine: 'ethiopian;african',
      'addr:housenumber': '745',
      'addr:street': 'Bloor Street West',
      'addr:city': 'Toronto',
      'diet:vegetarian': 'yes',
      'diet:vegan': 'yes',
      'diet:gluten_free': 'yes',
      wheelchair: 'yes',
    },
  },
  {
    name: 'The Liberty Grill',
    lat: 43.6372,
    lon: -79.4207,
    tags: {
      amenity: 'restaurant',
      cuisine: 'barbecue;american',
      'addr:housenumber': '9',
      'addr:street': 'Hanna Avenue',
      'addr:city': 'Toronto',
      outdoor_seating: 'yes',
      wheelchair: 'yes',
    },
  },
  {
    name: 'Tide & Pepper',
    lat: 43.6598,
    lon: -79.3632,
    tags: {
      amenity: 'restaurant',
      cuisine: 'seafood',
      'addr:housenumber': '610',
      'addr:street': 'Queen Street East',
      'addr:city': 'Toronto',
      wheelchair: 'yes',
      delivery: 'yes',
    },
  },
  {
    name: 'Lima Sunrise',
    lat: 43.6424,
    lon: -79.4109,
    tags: {
      amenity: 'fast_food',
      cuisine: 'peruvian;latin_american',
      'addr:housenumber': '176',
      'addr:street': 'Strachan Avenue',
      'addr:city': 'Toronto',
      takeaway: 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'Petit Bistro',
    lat: 43.6742,
    lon: -79.3941,
    tags: {
      amenity: 'restaurant',
      cuisine: 'french;bistro',
      'addr:housenumber': '110',
      'addr:street': 'Yorkville Avenue',
      'addr:city': 'Toronto',
      outdoor_seating: 'yes',
      wheelchair: 'yes',
    },
  },
  {
    name: 'Barrio Tapas',
    lat: 43.6459,
    lon: -79.3711,
    tags: {
      amenity: 'restaurant',
      cuisine: 'spanish;tapas',
      'addr:housenumber': '290',
      'addr:street': 'King Street East',
      'addr:city': 'Toronto',
      outdoor_seating: 'yes',
      'diet:vegetarian': 'yes',
    },
  },
  {
    name: 'Sankofa Kitchen',
    lat: 43.6553,
    lon: -79.429,
    tags: {
      amenity: 'restaurant',
      cuisine: 'african;ghanaian',
      'addr:housenumber': '890',
      'addr:street': 'Dundas Street West',
      'addr:city': 'Toronto',
      takeaway: 'yes',
      delivery: 'yes',
    },
  },
  {
    name: 'Greenhouse Bowls',
    lat: 43.6504,
    lon: -79.3788,
    tags: {
      amenity: 'fast_food',
      cuisine: 'salad;healthy;vegan',
      'addr:housenumber': '60',
      'addr:street': 'Yonge Street',
      'addr:city': 'Toronto',
      'diet:vegan': 'only',
      'diet:vegetarian': 'yes',
      'diet:gluten_free': 'yes',
      takeaway: 'yes',
      delivery: 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'Sugar & Spun',
    lat: 43.6622,
    lon: -79.3814,
    tags: {
      amenity: 'ice_cream',
      cuisine: 'ice_cream;dessert',
      'addr:housenumber': '45',
      'addr:street': 'Wellesley Street East',
      'addr:city': 'Toronto',
      'diet:vegetarian': 'yes',
      'diet:gluten_free': 'yes',
      takeaway: 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'Crumb & Kettle',
    lat: 43.6411,
    lon: -79.3772,
    tags: {
      amenity: 'cafe',
      cuisine: 'coffee_shop;bakery',
      'addr:housenumber': '18',
      'addr:street': 'Lombard Street',
      'addr:city': 'Toronto',
      takeaway: 'yes',
      outdoor_seating: 'yes',
      wheelchair: 'yes',
    },
  },
  {
    name: 'Golden Wok Express',
    lat: 43.6688,
    lon: -79.3699,
    tags: {
      amenity: 'fast_food',
      cuisine: 'chinese;noodle',
      'addr:housenumber': '555',
      'addr:street': 'Gerrard Street East',
      'addr:city': 'Toronto',
      takeaway: 'yes',
      delivery: 'yes',
    },
  },
  {
    name: 'Cluck & Co.',
    lat: 43.6539,
    lon: -79.4172,
    tags: {
      amenity: 'fast_food',
      cuisine: 'chicken;wings',
      'addr:housenumber': '690',
      'addr:street': 'Ossington Avenue',
      'addr:city': 'Toronto',
      'diet:halal': 'yes',
      takeaway: 'yes',
      delivery: 'yes',
    },
  },
  {
    name: 'Moonlight Pancakes',
    lat: 43.676,
    lon: -79.405,
    tags: {
      amenity: 'restaurant',
      cuisine: 'breakfast;american',
      'addr:housenumber': '210',
      'addr:street': 'Davenport Road',
      'addr:city': 'Toronto',
      'diet:vegetarian': 'yes',
      wheelchair: 'yes',
    },
  },
  {
    name: 'Gelato Grove',
    lat: 43.6468,
    lon: -79.3945,
    tags: {
      amenity: 'ice_cream',
      cuisine: 'gelato;dessert',
      'addr:housenumber': '301',
      'addr:street': 'Richmond Street West',
      'addr:city': 'Toronto',
      'diet:vegetarian': 'yes',
      'diet:gluten_free': 'yes',
      takeaway: 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'The Night Owl Pub',
    lat: 43.6578,
    lon: -79.38,
    tags: {
      amenity: 'pub',
      cuisine: 'british;european',
      'addr:housenumber': '129',
      'addr:street': 'Church Street',
      'addr:city': 'Toronto',
      outdoor_seating: 'yes',
      wheelchair: 'yes',
    },
  },
];

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * Build demo POIs whose hours are open relative to the current time in
 * Toronto, with a couple of closed and unlisted examples mixed in. Used only
 * when the live OpenStreetMap request fails, and always labelled as sample data.
 */
export function createDemoPlaces(now: Date = new Date()): Place[] {
  const timezone = getTimezone(DEFAULT_LOCATION.lat, DEFAULT_LOCATION.lon);
  const local = wallClockInTimezone(timezone, now);
  const hour = local.getHours();

  const openHours = (index: number): string => {
    const start = (hour - 1 - (index % 3) + 24) % 24;
    const end = (hour + 7 + (index % 5)) % 24;
    return `Mo-Su ${pad2(start)}:00-${end === 0 ? '24' : pad2(end)}:00`;
  };
  const closedHours = (index: number): string => {
    const start = (hour - 5 - (index % 2) + 24) % 24;
    const end = (hour - 2 - (index % 2) + 24) % 24;
    return `Mo-Su ${pad2(start)}:00-${pad2(end)}:00`;
  };

  const places: Place[] = [];
  DEMO_SEEDS.forEach((seed, index) => {
    let opening_hours: string | undefined;
    if (index === 5 || index === 19) {
      opening_hours = closedHours(index);
    } else if (index === 11) {
      opening_hours = undefined;
    } else if (index === 26) {
      opening_hours = 'by appointment';
    } else {
      opening_hours = index === 22 ? '24/7' : openHours(index);
    }

    const tags: Record<string, string> = { ...seed.tags, name: seed.name };
    if (opening_hours) tags.opening_hours = opening_hours;

    const place = placeFromOsm(
      {
        type: 'node',
        id: 9000 + index,
        lat: seed.lat,
        lon: seed.lon,
        tags,
      },
      DEFAULT_LOCATION,
      timezone,
      now,
      DEFAULT_LOCATION.countryCode,
    );
    if (place) places.push(place);
  });

  return places.sort((a, b) => a.distanceKm - b.distanceKm);
}
