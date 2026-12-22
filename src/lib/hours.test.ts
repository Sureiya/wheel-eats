import { describe, expect, it } from 'vitest';
import { evaluateOpeningHours, formatLocalTime, getTimezone, wallClockInTimezone } from './hours';

// Tuesday 22 Dec 2026, 10:00 in Toronto (15:00 UTC).
const TORONTO_10AM = new Date('2026-12-22T15:00:00Z');
// Tuesday 22 Dec 2026, 12:00 noon in Tokyo (03:00 UTC).
const TOKYO_NOON = new Date('2026-12-22T03:00:00Z');

describe('getTimezone / wallClockInTimezone', () => {
  it('looks up IANA timezones from coordinates', () => {
    expect(getTimezone(43.6532, -79.3832)).toBe('America/Toronto');
    expect(getTimezone(35.6762, 139.6503)).toBe('Asia/Tokyo');
  });

  it('converts an instant to the wall clock of a city', () => {
    const toronto = wallClockInTimezone('America/Toronto', TORONTO_10AM);
    expect(toronto.getHours()).toBe(10);
    const tokyo = wallClockInTimezone('Asia/Tokyo', TOKYO_NOON);
    expect(tokyo.getHours()).toBe(12);
  });
});

describe('evaluateOpeningHours', () => {
  it('handles missing opening hours as unknown', () => {
    const result = evaluateOpeningHours(undefined, 'America/Toronto', TORONTO_10AM);
    expect(result.state).toBe('unknown');
    expect(result.label).toBe('Hours not listed');
  });

  it('detects an open weekday window and its closing time', () => {
    const result = evaluateOpeningHours('Mo-Fr 09:00-22:00', 'America/Toronto', TORONTO_10AM);
    expect(result.state).toBe('open');
    expect(result.label).toBe('Open · closes 10 PM');
    expect(result.closesAt).toBe('10 PM');
  });

  it('detects a closed shop and when it next opens', () => {
    const evening = new Date('2026-12-22T23:00:00Z'); // 6 PM in Toronto
    const result = evaluateOpeningHours('Mo-Fr 09:00-17:00', 'America/Toronto', evening);
    expect(result.state).toBe('closed');
    expect(result.label).toBe('Closed · opens tomorrow 9 AM');
    expect(result.opensAt).toBe('9 AM');
  });

  it('evaluates in the searched city timezone, not the viewer timezone', () => {
    const tokyo = evaluateOpeningHours('Tu 11:00-22:00', 'Asia/Tokyo', TOKYO_NOON);
    expect(tokyo.state).toBe('open');
    expect(tokyo.closesAt).toBe('10 PM');

    const toronto = evaluateOpeningHours(
      'Tu 11:00-22:00',
      'America/Toronto',
      new Date(TOKYO_NOON.getTime() - 12 * 3600 * 1000),
    );
    // 2026-12-21 15:00Z is Monday 10:00 in Toronto — Tuesday rule doesn't apply.
    expect(toronto.state).toBe('closed');
  });

  it('handles 24/7 places', () => {
    const result = evaluateOpeningHours('24/7', 'America/Toronto', TORONTO_10AM);
    expect(result.state).toBe('open');
    expect(result.label).toBe('Open · 24 hours');
    expect(result.is24h).toBe(true);
  });

  it('handles past-midnight and split shifts', () => {
    const late = new Date('2026-12-23T05:00:00Z'); // 12 AM Wednesday in Toronto
    const overnight = evaluateOpeningHours('Mo-Su 18:00-02:00', 'America/Toronto', late);
    expect(overnight.state).toBe('open');
    expect(overnight.closesAt).toBe('2 AM');

    const lunch = new Date('2026-12-22T17:00:00Z'); // 12 PM Tuesday in Toronto
    const split = evaluateOpeningHours('Tu 11:00-14:00,17:00-22:00', 'America/Toronto', lunch);
    expect(split.state).toBe('open');
    expect(split.closesAt).toBe('2 PM');
  });

  it('flags closing soon', () => {
    const almost = new Date('2026-12-22T20:30:00Z'); // 3:30 PM in Toronto
    const result = evaluateOpeningHours('Mo-Fr 09:00-16:00', 'America/Toronto', almost);
    expect(result.state).toBe('open');
    expect(result.closingSoon).toBe(true);
    expect(result.detail).toContain('closing soon');
  });

  it('treats "by appointment" and malformed values as unknown', () => {
    const appointment = evaluateOpeningHours('by appointment', 'America/Toronto', TORONTO_10AM);
    expect(appointment.state).toBe('unknown');
    expect(appointment.label).toBe('Hours unclear');

    const malformed = evaluateOpeningHours('not a real schedule {', 'America/Toronto', TORONTO_10AM);
    expect(malformed.state).toBe('unknown');
  });

  it('treats "closed" as closed', () => {
    const result = evaluateOpeningHours('closed', 'America/Toronto', TORONTO_10AM);
    expect(result.state).toBe('closed');
    expect(result.label).toBe('Closed');
  });

  it('does not hang on fallback ("||") rules and finds the next change safely', () => {
    const fallback =
      'Su-Th 07:00-11:00 open "Dining in - Breakfast only", 11:00-23:00 open "Dining in"; ' +
      'Fr-Sa 07:00-11:00 open "Dining in - Breakfast only", 11:00-24:00 open "Dining in" || 00:00-24:00 open "Take-out"';
    const started = performance.now();
    const alwaysOpen = evaluateOpeningHours(fallback, 'America/Toronto', TORONTO_10AM, 'ca');
    expect(performance.now() - started).toBeLessThan(1000);
    expect(alwaysOpen.state).toBe('open');
    expect(alwaysOpen.detail.length).toBeGreaterThan(0);

    const withFallback = 'Mo-Fr 09:00-17:00 || 18:00-20:00';
    const closedAt530 = evaluateOpeningHours(withFallback, 'America/Toronto', new Date('2026-12-22T22:30:00Z'), 'ca');
    expect(performance.now() - started).toBeLessThan(2000);
    expect(closedAt530.state).toBe('closed');
    expect(closedAt530.label).toBe('Closed · opens 6 PM');

    const openAt630 = evaluateOpeningHours(withFallback, 'America/Toronto', new Date('2026-12-22T23:30:00Z'), 'ca');
    expect(openAt630.state).toBe('open');
    expect(openAt630.label).toBe('Open · closes 8 PM');
  });

  it('resolves public-holiday rules when a country code is supplied', () => {
    const rule = 'Mo-Fr 09:00-17:00; PH off';
    // 2026-12-25 is Christmas Day (Friday) in Canada.
    const christmas = new Date('2026-12-25T15:00:00Z');
    const withCountry = evaluateOpeningHours(rule, 'America/Toronto', christmas, 'ca');
    expect(withCountry.state).toBe('closed');
    expect(withCountry.label).toContain('opens');
  });

  it('formats local time in a timezone', () => {
    expect(formatLocalTime('America/Toronto', TORONTO_10AM)).toBe('10:00 AM');
    expect(formatLocalTime('Asia/Tokyo', TOKYO_NOON)).toBe('12:00 PM');
  });
});
