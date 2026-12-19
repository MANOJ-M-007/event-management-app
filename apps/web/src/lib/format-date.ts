import { DateTime } from 'luxon';

/**
 * Browsers still report some zones by their old IANA names (Chrome returns "Asia/Calcutta" for
 * India). Map them to the current names so the picker, the default and stored events agree.
 */
const LEGACY_ZONES: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Europe/Kiev': 'Europe/Kyiv',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
};

export function canonicalZone(zone: string): string {
  return LEGACY_ZONES[zone] ?? zone;
}

/** The viewer's own time zone, e.g. "Asia/Kolkata". */
export function browserTimeZone(): string {
  return canonicalZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
}

/**
 * IANA time zones for the picker, using current names, sorted. `include` adds zones that must be
 * selectable even if the browser does not list them (e.g. the zone an event was saved with).
 */
export function allTimeZones(include: string[] = []): string[] {
  const known =
    typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  return [...new Set([...known.map(canonicalZone), browserTimeZone(), 'UTC', ...include])].sort();
}

/** "Sat, 26 Dec 2026 · 6:30 PM" in the event's own zone. */
export function formatEventDate(iso: string, zone: string): string {
  return DateTime.fromISO(iso, { zone }).toFormat("ccc, d LLL yyyy '·' h:mm a");
}

/** "Asia/Kolkata (UTC+05:30)" */
export function formatZone(iso: string, zone: string): string {
  return `${zone} (UTC${DateTime.fromISO(iso, { zone }).toFormat('ZZ')})`;
}

/** "6:30 PM – 9:00 PM" style end time, or null. */
export function formatEndTime(iso: string | null, zone: string): string | null {
  return iso ? DateTime.fromISO(iso, { zone }).toFormat('h:mm a') : null;
}

/**
 * The same moment in the viewer's own zone, but only when it differs from the event's zone,
 * e.g. "Sat, 26 Dec · 1:00 PM your time". Returns null when the zones match.
 */
export function formatViewerTime(iso: string, eventZone: string): string | null {
  const viewerZone = browserTimeZone();
  const inEvent = DateTime.fromISO(iso, { zone: eventZone });
  const inViewer = DateTime.fromISO(iso, { zone: viewerZone });
  if (inEvent.offset === inViewer.offset) return null;
  return `${inViewer.toFormat("ccc, d LLL '·' h:mm a")} your time`;
}

/** Short local timestamp in the viewer's zone, e.g. for "registered at". */
export function formatTimestamp(iso: string): string {
  return DateTime.fromISO(iso).toFormat('d LLL yyyy, h:mm a');
}

/** UTC ISO -> "YYYY-MM-DDTHH:mm" wall-clock time in the event's zone (edit form). */
export function isoToLocalInput(iso: string | null, zone: string): string | null {
  return iso ? DateTime.fromISO(iso, { zone }).toFormat("yyyy-LL-dd'T'HH:mm") : null;
}

/** Mantine picker value "YYYY-MM-DD HH:mm:ss" <-> API value "YYYY-MM-DDTHH:mm". */
export function pickerToLocalInput(value: string | null): string {
  return value ? value.slice(0, 16).replace(' ', 'T') : '';
}
export function localInputToPicker(value: string | null | undefined): string | null {
  return value ? `${value.replace('T', ' ')}:00` : null;
}
