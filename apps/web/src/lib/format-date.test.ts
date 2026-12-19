import { describe, expect, it } from 'vitest';
import {
  allTimeZones,
  canonicalZone,
  formatEventDate,
  formatViewerTime,
  isoToLocalInput,
  localInputToPicker,
  pickerToLocalInput,
} from './format-date';

// The test script runs with TZ=UTC, so the "viewer" is in UTC and results are the same on
// every machine.

// 13:00 UTC = 6:30 PM in Kochi (UTC+05:30).
const ISO = '2026-12-26T13:00:00.000Z';

describe('formatEventDate', () => {
  it('shows the time in the event zone, not the viewer zone', () => {
    expect(formatEventDate(ISO, 'Asia/Kolkata')).toBe('Sat, 26 Dec 2026 · 6:30 PM');
    expect(formatEventDate(ISO, 'America/New_York')).toBe('Sat, 26 Dec 2026 · 8:00 AM');
  });
});

describe('formatViewerTime', () => {
  it('adds the viewer time when the zones differ', () => {
    expect(formatViewerTime(ISO, 'Asia/Kolkata')).toBe('Sat, 26 Dec · 1:00 PM your time');
  });

  it('returns null when the viewer is in the event zone', () => {
    expect(formatViewerTime(ISO, 'UTC')).toBeNull();
  });
});

describe('edit form conversions', () => {
  it('turns a stored UTC time back into wall-clock time in the event zone', () => {
    expect(isoToLocalInput(ISO, 'Asia/Kolkata')).toBe('2026-12-26T18:30');
    expect(isoToLocalInput(null, 'Asia/Kolkata')).toBeNull();
  });

  it('converts between the picker format and the API format without changing the time', () => {
    expect(pickerToLocalInput('2026-12-26 18:30:00')).toBe('2026-12-26T18:30');
    expect(localInputToPicker('2026-12-26T18:30')).toBe('2026-12-26 18:30:00');
    expect(pickerToLocalInput(null)).toBe('');
  });
});

describe('time zone names', () => {
  it('maps legacy names browsers still report to current IANA names', () => {
    expect(canonicalZone('Asia/Calcutta')).toBe('Asia/Kolkata');
    expect(canonicalZone('Europe/London')).toBe('Europe/London');
  });

  it('lists current names only, sorted, and always includes requested zones', () => {
    const zones = allTimeZones(['Asia/Kolkata']);
    expect(zones).toContain('Asia/Kolkata');
    expect(zones).not.toContain('Asia/Calcutta');
    expect(zones).toEqual([...zones].sort());
    expect(new Set(zones).size).toBe(zones.length);
  });
});
