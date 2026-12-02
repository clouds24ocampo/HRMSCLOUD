// Client-safe types and pure GPS utilities for Employee Live GPS & Field/Trip Location Tracking.

export type EmployeeLocationStatus =
  | "ON_TRIP"
  | "ON_FIELD"
  | "LIVE_GPS"
  | "REMOTE"
  | "OFFICE"
  | "NO_GPS";

export type LocationTrailPoint = {
  id: string;
  at: string; // ISO timestamp
  lat: number;
  lng: number;
  accuracy: number | null;
  source: "LIVE_PING" | "TIME_EVENT";
  label: string; // e.g. "Live Field GPS Ping", "Official Trip", "Time In"
  workContext: string;
  tripFrom?: string | null;
  tripTo?: string | null;
  tripReason?: string | null;
  note?: string | null;
  device?: string | null;
};

export type EmployeeLocationSnapshot = {
  employeeId: string;
  userId: string | null;
  employeeNo: string;
  firstName: string;
  lastName: string;
  fullName: string;
  photoKey: string | null;
  departmentName: string | null;
  positionTitle: string | null;
  status: EmployeeLocationStatus;
  isLiveActive: boolean; // GPS ping received within last 15 minutes
  isOnTrip: boolean;
  isOnField: boolean;
  currentFix: {
    lat: number;
    lng: number;
    accuracy: number | null;
    at: string;
    source: "LIVE_PING" | "TIME_EVENT";
    locSource: string | null;
    workContext: string;
    label: string;
    note: string | null;
  } | null;
  activeTrip: {
    from: string | null;
    to: string | null;
    reason: string | null;
    startedAt: string;
  } | null;
  trail: LocationTrailPoint[];
  totalDistanceKm: number;
};

export const LIVE_GPS_TOKEN_PREFIX = "live-gps:";
export const LIVE_FRESH_MINUTES = 15;

export const LOCATION_STATUS_META: Record<
  EmployeeLocationStatus,
  { label: string; shortLabel: string; tone: "danger" | "warning" | "success" | "brand" | "neutral"; rank: number }
> = {
  ON_TRIP: { label: "On Official Trip", shortLabel: "On Trip", tone: "warning", rank: 0 },
  ON_FIELD: { label: "Field / Client Site", shortLabel: "Field", tone: "brand", rank: 1 },
  LIVE_GPS: { label: "Live GPS Active", shortLabel: "Live GPS", tone: "success", rank: 2 },
  REMOTE: { label: "Remote / WFH", shortLabel: "Remote", tone: "neutral", rank: 3 },
  OFFICE: { label: "Office Punch", shortLabel: "Office", tone: "neutral", rank: 4 },
  NO_GPS: { label: "No GPS Recorded", shortLabel: "No GPS", tone: "neutral", rank: 5 },
};

/**
 * Great-circle Haversine distance between two WGS-84 coordinates in meters.
 */
export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Computes total path distance in kilometers along a chronological trail of GPS points.
 * Ignores tiny sub-15m stationary GPS jitter so office/desk drift doesn't inflate mileage.
 */
export function computeTrailDistanceKm(points: { lat: number; lng: number }[]): number {
  if (points.length < 2) return 0;
  let meters = 0;
  for (let i = 1; i < points.length; i++) {
    const seg = haversineMeters(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
    if (seg >= 15) meters += seg;
  }
  return Math.round((meters / 1000) * 100) / 100;
}

/**
 * Classifies an employee's current location status prioritizing Official Trips,
 * Field / Client Site work, and active Live GPS streams.
 */
export function classifyLocationStatus(input: {
  hasFix: boolean;
  isLiveActive: boolean;
  isOnTrip: boolean;
  workContext: string | null | undefined;
}): EmployeeLocationStatus {
  if (input.isOnTrip) return "ON_TRIP";
  const ctx = (input.workContext ?? "").toUpperCase();
  if (ctx === "FIELD" || ctx === "CLIENT_SITE") return "ON_FIELD";
  if (input.isLiveActive) return "LIVE_GPS";
  if (!input.hasFix) return "NO_GPS";
  if (ctx === "REMOTE") return "REMOTE";
  return "OFFICE";
}

/**
 * Generates an OpenStreetMap embeddable iframe URL centered with a marker pin at (lat, lng).
 */
export function osmEmbedUrl(lat: number, lng: number, delta = 0.006): string {
  const left = (lng - delta).toFixed(6);
  const right = (lng + delta).toFixed(6);
  const bottom = (lat - delta).toFixed(6);
  const top = (lat + delta).toFixed(6);
  return `https://www.openstreetmap.org/export/embed.html?bbox=${left}%2C${bottom}%2C${right}%2C${top}&layer=mapnik&marker=${lat.toFixed(6)}%2C${lng.toFixed(6)}`;
}

/**
 * Generates a direct Google Maps pin URL for turn-by-turn or satellite inspection.
 */
export function googleMapsPinUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

/**
 * Human-readable relative freshness label (e.g. "Just now", "3m ago", "2h ago").
 */
export function formatFreshness(iso: string, nowMs: number = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}
