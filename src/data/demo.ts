import type { LocationResult, Place } from '../types';
import { placeFromOsm } from '../lib/overpass';
import { getTimezone, wallClockInTimezone } from '../lib/hours';

export const DEFAULT_LOCATION: LocationResult = {
  label: 'Ottawa',
  displayName: 'Ottawa, Ontario, Canada',
  lat: 45.42153,
  lon: -75.69719,
  countryCode: 'ca',
};

/** Initial search radius for fresh visits, in kilometres (333 m). */
export const DEFAULT_RADIUS_KM = 0.333;

/** The sample fallback wheel never shrinks below this radius, so it stays useful. */
export const DEMO_FALLBACK_MIN_RADIUS_KM = 1.5;

interface DemoSeed {
  name: string;
  lat: number;
  lon: number;
  tags: Record<string, string>;
}

const DEMO_SEEDS: DemoSeed[] = [
  {
    name: 'Maple & Mortar Diner',
    lat: 45.41695,
    lon: -75.70846,
    tags: {
      amenity: 'restaurant',
      cuisine: 'breakfast;american',
      'addr:housenumber': '412',
      'addr:street': 'Wellington Street West',
      'addr:city': 'Ottawa',
      outdoor_seating: 'yes',
      takeaway: 'yes',
      wheelchair: 'yes',
      website: 'https://example.com/maple-mortar',
    },
  },
  {
    name: 'Casa Limón Taquería',
    lat: 45.41915,
    lon: -75.71536,
    tags: {
      amenity: 'restaurant',
      cuisine: 'mexican;tacos',
      'addr:housenumber': '88',
      'addr:street': 'Bronson Avenue',
      'addr:city': 'Ottawa',
      takeaway: 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'Nori Nine Sushi Bar',
    lat: 45.42885,
    lon: -75.69966,
    tags: {
      amenity: 'restaurant',
      cuisine: 'japanese;sushi',
      'addr:housenumber': '21',
      'addr:street': 'Lisgar Street',
      'addr:city': 'Ottawa',
      wheelchair: 'yes',
      delivery: 'yes',
    },
  },
  {
    name: 'Forno Rosso Pizzeria',
    lat: 45.42295,
    lon: -75.68446,
    tags: {
      amenity: 'restaurant',
      cuisine: 'pizza;italian',
      'addr:housenumber': '305',
      'addr:street': 'Elgin Street',
      'addr:city': 'Ottawa',
      outdoor_seating: 'yes',
      takeaway: 'yes',
    },
  },
  {
    name: 'The Rusty Whisk',
    lat: 45.41445,
    lon: -75.68806,
    tags: {
      amenity: 'cafe',
      cuisine: 'coffee_shop;breakfast',
      'addr:housenumber': '144',
      'addr:street': 'Main Street',
      'addr:city': 'Ottawa',
      takeaway: 'yes',
      outdoor_seating: 'yes',
      'diet:vegan': 'yes',
      'diet:vegetarian': 'yes',
      website: 'https://example.com/rusty-whisk',
    },
  },
  {
    name: 'Bao Bar',
    lat: 45.42355,
    lon: -75.71096,
    tags: {
      amenity: 'fast_food',
      cuisine: 'chinese;dim_sum',
      'addr:housenumber': '510',
      'addr:street': 'Bank Street',
      'addr:city': 'Ottawa',
      takeaway: 'yes',
    },
  },
  {
    name: 'Cedar & Thyme',
    lat: 45.43655,
    lon: -75.70316,
    tags: {
      amenity: 'restaurant',
      cuisine: 'lebanese;mediterranean',
      'addr:housenumber': '77',
      'addr:street': 'Somerset Street West',
      'addr:city': 'Ottawa',
      'diet:vegetarian': 'only',
      'diet:vegan': 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'Dumpling Union',
    lat: 45.41775,
    lon: -75.69766,
    tags: {
      amenity: 'restaurant',
      cuisine: 'chinese;dumplings',
      'addr:housenumber': '190',
      'addr:street': 'Kent Street',
      'addr:city': 'Ottawa',
      takeaway: 'yes',
    },
  },
  {
    name: 'Curry & Kin',
    lat: 45.42545,
    lon: -75.72456,
    tags: {
      amenity: 'restaurant',
      cuisine: 'indian;curry',
      'addr:housenumber': '602',
      'addr:street': 'Gladstone Avenue',
      'addr:city': 'Ottawa',
      'diet:vegetarian': 'yes',
      'diet:halal': 'yes',
      delivery: 'yes',
      takeaway: 'yes',
    },
  },
  {
    name: 'Bangkok Basil',
    lat: 45.41285,
    lon: -75.70536,
    tags: {
      amenity: 'restaurant',
      cuisine: 'thai',
      'addr:housenumber': '265',
      'addr:street': 'Albert Street',
      'addr:city': 'Ottawa',
      takeaway: 'yes',
      delivery: 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'Pho Lantern',
    lat: 45.43115,
    lon: -75.71446,
    tags: {
      amenity: 'restaurant',
      cuisine: 'vietnamese;pho',
      'addr:housenumber': '333',
      'addr:street': 'Preston Street',
      'addr:city': 'Ottawa',
      takeaway: 'yes',
    },
  },
  {
    name: 'Seoul Crispy',
    lat: 45.41555,
    lon: -75.70046,
    tags: {
      amenity: 'fast_food',
      cuisine: 'korean;fried_chicken',
      'addr:housenumber': '52',
      'addr:street': 'William Street',
      'addr:city': 'Ottawa',
      takeaway: 'yes',
      delivery: 'yes',
    },
  },
  {
    name: 'Smash & Stack',
    lat: 45.41075,
    lon: -75.69986,
    tags: {
      amenity: 'fast_food',
      cuisine: 'burgers',
      'addr:housenumber': '221',
      'addr:street': 'Queen Street',
      'addr:city': 'Ottawa',
      takeaway: 'yes',
      delivery: 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'Deli & Daughter',
    lat: 45.43915,
    lon: -75.68866,
    tags: {
      amenity: 'restaurant',
      cuisine: 'sandwiches;deli',
      'addr:housenumber': '480',
      'addr:street': 'King Edward Avenue',
      'addr:city': 'Ottawa',
      takeaway: 'yes',
      'diet:vegetarian': 'yes',
    },
  },
  {
    name: 'Jerk Junction',
    lat: 45.40815,
    lon: -75.71906,
    tags: {
      amenity: 'fast_food',
      cuisine: 'caribbean;jamaican',
      'addr:housenumber': '118',
      'addr:street': 'Rochester Street',
      'addr:city': 'Ottawa',
      takeaway: 'yes',
      delivery: 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'Addis Table',
    lat: 45.43355,
    lon: -75.72746,
    tags: {
      amenity: 'restaurant',
      cuisine: 'ethiopian;african',
      'addr:housenumber': '745',
      'addr:street': 'Richmond Road',
      'addr:city': 'Ottawa',
      'diet:vegetarian': 'yes',
      'diet:vegan': 'yes',
      'diet:gluten_free': 'yes',
      wheelchair: 'yes',
    },
  },
  {
    name: 'The Hintonburg Grill',
    lat: 45.40525,
    lon: -75.73396,
    tags: {
      amenity: 'restaurant',
      cuisine: 'barbecue;american',
      'addr:housenumber': '9',
      'addr:street': 'Hinton Avenue',
      'addr:city': 'Ottawa',
      outdoor_seating: 'yes',
      wheelchair: 'yes',
    },
  },
  {
    name: 'Tide & Pepper',
    lat: 45.42785,
    lon: -75.67646,
    tags: {
      amenity: 'restaurant',
      cuisine: 'seafood',
      'addr:housenumber': '610',
      'addr:street': 'Beechwood Avenue',
      'addr:city': 'Ottawa',
      wheelchair: 'yes',
      delivery: 'yes',
    },
  },
  {
    name: 'Lima Sunrise',
    lat: 45.41045,
    lon: -75.72416,
    tags: {
      amenity: 'fast_food',
      cuisine: 'peruvian;latin_american',
      'addr:housenumber': '176',
      'addr:street': 'Parkdale Avenue',
      'addr:city': 'Ottawa',
      takeaway: 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'Petit Bistro',
    lat: 45.44225,
    lon: -75.70736,
    tags: {
      amenity: 'restaurant',
      cuisine: 'french;bistro',
      'addr:housenumber': '110',
      'addr:street': 'Clarence Street',
      'addr:city': 'Ottawa',
      outdoor_seating: 'yes',
      wheelchair: 'yes',
    },
  },
  {
    name: 'Barrio Tapas',
    lat: 45.41395,
    lon: -75.68436,
    tags: {
      amenity: 'restaurant',
      cuisine: 'spanish;tapas',
      'addr:housenumber': '290',
      'addr:street': 'Dalhousie Street',
      'addr:city': 'Ottawa',
      outdoor_seating: 'yes',
      'diet:vegetarian': 'yes',
    },
  },
  {
    name: 'Sankofa Kitchen',
    lat: 45.42335,
    lon: -75.74226,
    tags: {
      amenity: 'restaurant',
      cuisine: 'african;ghanaian',
      'addr:housenumber': '890',
      'addr:street': 'Somerset Street West',
      'addr:city': 'Ottawa',
      takeaway: 'yes',
      delivery: 'yes',
    },
  },
  {
    name: 'Greenhouse Bowls',
    lat: 45.41845,
    lon: -75.69206,
    tags: {
      amenity: 'fast_food',
      cuisine: 'salad;healthy;vegan',
      'addr:housenumber': '60',
      'addr:street': 'Metcalfe Street',
      'addr:city': 'Ottawa',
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
    lat: 45.43025,
    lon: -75.69466,
    tags: {
      amenity: 'ice_cream',
      cuisine: 'ice_cream;dessert',
      'addr:housenumber': '45',
      'addr:street': 'MacLaren Street',
      'addr:city': 'Ottawa',
      'diet:vegetarian': 'yes',
      'diet:gluten_free': 'yes',
      takeaway: 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'Crumb & Kettle',
    lat: 45.40915,
    lon: -75.69046,
    tags: {
      amenity: 'cafe',
      cuisine: 'coffee_shop;bakery',
      'addr:housenumber': '18',
      'addr:street': 'Metcalfe Street',
      'addr:city': 'Ottawa',
      takeaway: 'yes',
      outdoor_seating: 'yes',
      wheelchair: 'yes',
    },
  },
  {
    name: 'Golden Wok Express',
    lat: 45.43685,
    lon: -75.68316,
    tags: {
      amenity: 'fast_food',
      cuisine: 'chinese;noodle',
      'addr:housenumber': '555',
      'addr:street': 'Hawthorne Avenue',
      'addr:city': 'Ottawa',
      takeaway: 'yes',
      delivery: 'yes',
    },
  },
  {
    name: 'Cluck & Co.',
    lat: 45.42195,
    lon: -75.73046,
    tags: {
      amenity: 'fast_food',
      cuisine: 'chicken;wings',
      'addr:housenumber': '690',
      'addr:street': 'Preston Street',
      'addr:city': 'Ottawa',
      'diet:halal': 'yes',
      takeaway: 'yes',
      delivery: 'yes',
    },
  },
  {
    name: 'Moonlight Pancakes',
    lat: 45.44405,
    lon: -75.71826,
    tags: {
      amenity: 'restaurant',
      cuisine: 'breakfast;american',
      'addr:housenumber': '210',
      'addr:street': 'Charlotte Street',
      'addr:city': 'Ottawa',
      'diet:vegetarian': 'yes',
      wheelchair: 'yes',
    },
  },
  {
    name: 'Gelato Grove',
    lat: 45.41485,
    lon: -75.70776,
    tags: {
      amenity: 'ice_cream',
      cuisine: 'gelato;dessert',
      'addr:housenumber': '301',
      'addr:street': 'Gloucester Street',
      'addr:city': 'Ottawa',
      'diet:vegetarian': 'yes',
      'diet:gluten_free': 'yes',
      takeaway: 'yes',
      outdoor_seating: 'yes',
    },
  },
  {
    name: 'The Night Owl Pub',
    lat: 45.42585,
    lon: -75.69326,
    tags: {
      amenity: 'pub',
      cuisine: 'british;european',
      'addr:housenumber': '129',
      'addr:street': 'Bank Street',
      'addr:city': 'Ottawa',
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
 * Ottawa, with a couple of closed and unlisted examples mixed in. Used only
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
