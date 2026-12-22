import OpeningHours from 'opening_hours';
import tzlookup from 'tz-lookup';
import type { HoursInfo } from '../types';

/** IANA timezone for a coordinate, falling back to UTC if lookup fails. */
export function getTimezone(lat: number, lon: number): string {
  try {
    return tzlookup(lat, lon) || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Return a Date whose *local* getters (getHours, getDay, …) equal the wall-clock
 * time in `timezone` at `now`. The opening_hours library evaluates against local
 * getters, so this lets "open now" be correct for a searched city even when the
 * viewer's computer is in another timezone.
 */
export function wallClockInTimezone(timezone: string, now: Date = new Date()): Date {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const get = (type: Intl.DateTimeFormatPartTypes): number => {
      const part = parts.find((p) => p.type === type);
      return part ? Number(part.value) : 0;
    };
    const hour = get('hour') % 24;
    return new Date(get('year'), get('month') - 1, get('day'), hour, get('minute'), get('second'), now.getMilliseconds());
  } catch {
    return new Date(now);
  }
}

function formatClockFromLocal(date: Date): string {
  const hours24 = date.getHours();
  const minutes = date.getMinutes();
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  return minutes === 0 ? `${hours12} ${suffix}` : `${hours12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

function formatDuration(minutes: number): string {
  if (minutes < 1) return 'under a minute';
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    return days === 1 ? 'about a day' : `about ${days} days`;
  }
  return mins === 0 ? `${hrs} hr` : `${hrs} hr ${mins} min`;
}

function calendarDayDiff(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / 86_400_000);
}

function weekdayName(date: Date): string {
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())),
  );
}

function dayPrefix(from: Date, to: Date): string {
  const diff = calendarDayDiff(from, to);
  if (diff <= 0) return '';
  if (diff === 1) return 'tomorrow ';
  if (diff < 7) return `${weekdayName(to)} `;
  return `${weekdayName(to)} (${diff} days) `;
}

function unknownHours(label = 'Hours not listed'): HoursInfo {
  return {
    state: 'unknown',
    label,
    detail: `Opening hours aren't listed on OpenStreetMap, so we can't confirm this spot is open right now. Call ahead or check their website.`,
  };
}

/**
 * opening_hours@3.16 can loop forever inside getNextChange() on fallback
 * ("||") rules (e.g. separate dine-in and take-out schedules). For those rare
 * values, find the next state change by probing the fast, safe getState().
 */
function nextChangeSafely(
  oh: InstanceType<typeof OpeningHours>,
  localNow: Date,
  raw: string,
): Date | undefined {
  if (!raw.includes('||')) {
    try {
      return oh.getNextChange(localNow);
    } catch {
      return undefined;
    }
  }

  const startState = oh.getState(localNow);
  const base = localNow.getTime();
  const stepMs = 5 * 60_000;
  const horizonMs = 8 * 86_400_000;
  try {
    for (let offset = stepMs; offset <= horizonMs; offset += stepMs) {
      if (oh.getState(new Date(base + offset)) !== startState) {
        // Binary-search down to the minute between the previous probe and this one.
        let lo = Math.floor((offset - stepMs) / 60_000);
        let hi = Math.ceil(offset / 60_000);
        while (lo < hi) {
          const mid = Math.floor((lo + hi) / 2);
          if (oh.getState(new Date(base + mid * 60_000)) === startState) lo = mid + 1;
          else hi = mid;
        }
        return new Date(base + lo * 60_000);
      }
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/**
 * Parse an OSM `opening_hours` value and evaluate it at `now` in the place's
 * timezone. `countryCode` lets public-holiday rules ("PH") resolve correctly.
 * Never throws: malformed or missing values become "unknown".
 */
export function evaluateOpeningHours(
  raw: string | undefined,
  timezone: string,
  now: Date = new Date(),
  countryCode?: string,
): HoursInfo {
  const value = raw?.trim();
  if (!value) return unknownHours();

  const localNow = wallClockInTimezone(timezone, now);
  const nominatim = countryCode ? { address: { country_code: countryCode.toLowerCase() } } : undefined;

  let oh: InstanceType<typeof OpeningHours>;
  try {
    oh = new OpeningHours(value, nominatim);
  } catch {
    return {
      state: 'unknown',
      label: 'Hours unclear',
      detail: `We couldn't read the listed opening hours (“${value.slice(0, 80)}”), so this spot may or may not be open.`,
    };
  }

  try {
    const isUnknown = oh.getUnknown(localNow);
    const isOpen = oh.getState(localNow);

    if (isUnknown) {
      const comment = oh.getComment(localNow);
      return {
        state: 'unknown',
        label: 'Hours unclear',
        detail: comment
          ? `Hours are listed as “${comment}” — call ahead to confirm.`
          : `Opening hours are unclear, so we can't confirm this spot is open right now.`,
      };
    }

    if (isOpen) {
      const next = nextChangeSafely(oh, localNow, value);
      if (!next) {
        return {
          state: 'open',
          label: 'Open · 24 hours',
          detail: `Open around the clock (${timezone}).`,
          is24h: true,
        };
      }
      const minutesLeft = Math.max(0, Math.round((next.getTime() - localNow.getTime()) / 60_000));
      const closesAt = formatClockFromLocal(next);
      const closingSoon = minutesLeft <= 60;
      return {
        state: 'open',
        label: `Open · closes ${closesAt}`,
        detail: closingSoon
          ? `Open now, but closing soon — about ${formatDuration(minutesLeft)} left (${timezone}).`
          : `Open now · closes at ${closesAt} (${timezone}).`,
        closesAt,
        closingSoon,
      };
    }

    const next = nextChangeSafely(oh, localNow, value);
    if (!next) {
      return {
        state: 'closed',
        label: 'Closed',
        detail: `Listed as closed (${timezone}).`,
      };
    }
    const opensAt = formatClockFromLocal(next);
    const prefix = dayPrefix(localNow, next);
    return {
      state: 'closed',
      label: `Closed · opens ${prefix}${opensAt}`,
      detail: `Closed right now · opens ${prefix}${opensAt} (${timezone}).`,
      opensAt,
    };
  } catch {
    return unknownHours('Hours unclear');
  }
}

/** Human-friendly current time in the searched location's timezone. */
export function formatLocalTime(timezone: string, now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      minute: '2-digit',
    }).format(now);
  } catch {
    return formatClockFromLocal(now);
  }
}

/** "America/Toronto" → "Toronto" */
export function timezoneCity(timezone: string): string {
  const parts = timezone.split('/');
  return (parts[parts.length - 1] ?? timezone).replace(/_/g, ' ');
}
