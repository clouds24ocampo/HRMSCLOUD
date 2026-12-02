import { describe, expect, it } from "vitest";
import {
  classifyLocationStatus,
  computeTrailDistanceKm,
  formatFreshness,
  googleMapsPinUrl,
  haversineMeters,
  osmEmbedUrl,
} from "./location-tracker-types";

describe("employee live GPS & field/trip location helpers", () => {
  it("computes accurate Haversine distances in meters and trail kilometers", () => {
    // Makati CBD to BGC (~3.3 km)
    const d = haversineMeters(14.5547, 121.0244, 14.5515, 121.0509);
    expect(d).toBeGreaterThan(2600);
    expect(d).toBeLessThan(3200);

    // Trail distance ignores tiny <15m GPS jitter
    expect(
      computeTrailDistanceKm([
        { lat: 14.5547, lng: 121.0244 },
        { lat: 14.55471, lng: 121.02441 },
      ])
    ).toBe(0);

    expect(
      computeTrailDistanceKm([
        { lat: 14.5547, lng: 121.0244 },
        { lat: 14.5515, lng: 121.0509 },
      ])
    ).toBeGreaterThan(2.5);
  });

  it("prioritizes Official Trips, Field/Client Site, and Live GPS status accurately", () => {
    expect(
      classifyLocationStatus({ hasFix: true, isLiveActive: true, isOnTrip: true, workContext: "FIELD" })
    ).toBe("ON_TRIP");
    expect(
      classifyLocationStatus({ hasFix: true, isLiveActive: true, isOnTrip: false, workContext: "FIELD" })
    ).toBe("ON_FIELD");
    expect(
      classifyLocationStatus({ hasFix: true, isLiveActive: false, isOnTrip: false, workContext: "CLIENT_SITE" })
    ).toBe("ON_FIELD");
    expect(
      classifyLocationStatus({ hasFix: true, isLiveActive: true, isOnTrip: false, workContext: "OFFICE" })
    ).toBe("LIVE_GPS");
    expect(
      classifyLocationStatus({ hasFix: true, isLiveActive: false, isOnTrip: false, workContext: "REMOTE" })
    ).toBe("REMOTE");
    expect(
      classifyLocationStatus({ hasFix: false, isLiveActive: false, isOnTrip: false, workContext: "OFFICE" })
    ).toBe("NO_GPS");
  });

  it("generates valid OpenStreetMap embed URLs, Google Maps pin URLs, and freshness labels", () => {
    const osm = osmEmbedUrl(14.5995, 120.9842);
    expect(osm).toContain("openstreetmap.org/export/embed.html");
    expect(osm).toContain("marker=14.599500%2C120.984200");

    expect(googleMapsPinUrl(14.5995, 120.9842)).toBe("https://www.google.com/maps?q=14.599500,120.984200");

    const now = Date.UTC(2026, 11, 2, 12, 0, 0);
    expect(formatFreshness(new Date(now - 20_000).toISOString(), now)).toBe("Just now");
    expect(formatFreshness(new Date(now - 5 * 60_000).toISOString(), now)).toBe("5m ago");
    expect(formatFreshness(new Date(now - 130 * 60_000).toISOString(), now)).toBe("2h 10m ago");
  });
});
