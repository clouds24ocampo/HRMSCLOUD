import { prisma } from "@/lib/prisma";
import { addDays, dayKey, zonedTimeToUtc } from "@/lib/time";
import {
  classifyLocationStatus,
  computeTrailDistanceKm,
  LIVE_FRESH_MINUTES,
  LIVE_GPS_TOKEN_PREFIX,
  LOCATION_STATUS_META,
  type EmployeeLocationSnapshot,
  type LocationTrailPoint,
} from "@/lib/location-tracker-types";

export * from "@/lib/location-tracker-types";

/**
 * Loads live GPS coordinates, field/client-site contexts, active official trips,
 * and chronological daily GPS trails for all active employees in an organization.
 */
export async function loadEmployeeLocations(
  organizationId: string,
  timezone: string,
  selectedDay?: string
): Promise<{
  day: string;
  generatedAt: string;
  employees: EmployeeLocationSnapshot[];
}> {
  const now = new Date();
  const todayKey = dayKey(now, timezone);
  const day = selectedDay && /^\d{4}-\d{2}-\d{2}$/.test(selectedDay) ? selectedDay : todayKey;
  const isViewingToday = day === todayKey;

  const dayStart = zonedTimeToUtc(day, 0, timezone);
  const dayEnd = zonedTimeToUtc(addDays(day, 1), 0, timezone);

  const employees = await prisma.employee.findMany({
    where: { organizationId, status: { not: "SEPARATED" } },
    select: {
      id: true,
      userId: true,
      employeeNo: true,
      firstName: true,
      lastName: true,
      photoKey: true,
      department: { select: { name: true } },
      position: { select: { title: true } },
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    take: 500,
  });

  const employeeIds = employees.map((e) => e.id);
  const userIds = employees.map((e) => e.userId).filter((u): u is string => !!u);
  const liveTokenHashes = userIds.map((uid) => `${LIVE_GPS_TOKEN_PREFIX}${uid}`);

  const [dayTimeEvents, recentFallbackEvents, liveLinks, pingAuditLogs] = await Promise.all([
    employeeIds.length
      ? prisma.timeEvent.findMany({
          where: {
            organizationId,
            employeeId: { in: employeeIds },
            voidedAt: null,
            at: { gte: dayStart, lt: dayEnd },
          },
          select: {
            id: true,
            employeeId: true,
            type: true,
            at: true,
            workContext: true,
            lat: true,
            lng: true,
            accuracy: true,
            gpsStatus: true,
            locSource: true,
            device: true,
            note: true,
            tripFrom: true,
            tripTo: true,
            tripReason: true,
            stampType: { select: { name: true, key: true, defaultContext: true } },
          },
          orderBy: { at: "asc" },
        })
      : [],
    // Most recent GPS punch in the last 14 days so admin sees last known location even before today's punch
    employeeIds.length
      ? prisma.timeEvent.findMany({
          where: {
            organizationId,
            employeeId: { in: employeeIds },
            voidedAt: null,
            lat: { not: null },
            lng: { not: null },
            at: { gte: new Date(now.getTime() - 14 * 86_400_000) },
          },
          select: {
            id: true,
            employeeId: true,
            type: true,
            at: true,
            workContext: true,
            lat: true,
            lng: true,
            accuracy: true,
            locSource: true,
            note: true,
            tripFrom: true,
            tripTo: true,
            tripReason: true,
            stampType: { select: { name: true, key: true } },
          },
          orderBy: { at: "desc" },
          take: 1000,
        })
      : [],
    liveTokenHashes.length
      ? prisma.locationLink.findMany({
          where: { tokenHash: { in: liveTokenHashes } },
          select: { userId: true, lat: true, lng: true, accuracy: true, fixedAt: true },
        })
      : [],
    employeeIds.length
      ? prisma.auditLog.findMany({
          where: {
            organizationId,
            action: "location.ping",
            entity: "Employee",
            entityId: { in: employeeIds },
            createdAt: { gte: dayStart, lt: dayEnd },
          },
          select: {
            id: true,
            entityId: true,
            detail: true,
            createdAt: true,
          },
          orderBy: { createdAt: "asc" },
          take: 2000,
        })
      : [],
  ]);

  const eventsByEmp = new Map<string, typeof dayTimeEvents>();
  for (const ev of dayTimeEvents) {
    const arr = eventsByEmp.get(ev.employeeId) ?? [];
    arr.push(ev);
    eventsByEmp.set(ev.employeeId, arr);
  }

  const lastKnownPunchByEmp = new Map<string, (typeof recentFallbackEvents)[number]>();
  for (const ev of recentFallbackEvents) {
    if (!lastKnownPunchByEmp.has(ev.employeeId)) {
      lastKnownPunchByEmp.set(ev.employeeId, ev);
    }
  }

  const liveByUser = new Map<string, (typeof liveLinks)[number]>();
  for (const link of liveLinks) {
    liveByUser.set(link.userId, link);
  }

  const pingsByEmp = new Map<string, typeof pingAuditLogs>();
  for (const log of pingAuditLogs) {
    if (!log.entityId) continue;
    const arr = pingsByEmp.get(log.entityId) ?? [];
    arr.push(log);
    pingsByEmp.set(log.entityId, arr);
  }

  const freshThresholdMs = LIVE_FRESH_MINUTES * 60_000;

  const snapshots: EmployeeLocationSnapshot[] = employees.map((emp) => {
    const dayEvs = eventsByEmp.get(emp.id) ?? [];
    const dayPings = pingsByEmp.get(emp.id) ?? [];
    const liveLink = emp.userId ? liveByUser.get(emp.userId) : undefined;
    const fallbackPunch = lastKnownPunchByEmp.get(emp.id);

    const trail: LocationTrailPoint[] = [];

    for (const ev of dayEvs) {
      if (ev.lat != null && ev.lng != null) {
        const label =
          ev.tripFrom || ev.tripTo
            ? `Official Trip (${ev.stampType?.name ?? ev.type})`
            : ev.stampType?.name ?? ev.type.replace(/_/g, " ");
        trail.push({
          id: `te-${ev.id}`,
          at: ev.at.toISOString(),
          lat: ev.lat,
          lng: ev.lng,
          accuracy: ev.accuracy ?? null,
          source: "TIME_EVENT",
          label,
          workContext: ev.workContext,
          tripFrom: ev.tripFrom,
          tripTo: ev.tripTo,
          tripReason: ev.tripReason,
          note: ev.note,
          device: ev.device,
        });
      }
    }

    let latestPingDetail: {
      workContext?: string;
      tripStatus?: string;
      tripFrom?: string;
      tripTo?: string;
      note?: string;
    } | null = null;

    for (const ping of dayPings) {
      const det = (ping.detail ?? {}) as Record<string, unknown>;
      const lat = typeof det.lat === "number" ? det.lat : null;
      const lng = typeof det.lng === "number" ? det.lng : null;
      if (lat == null || lng == null) continue;
      const accuracy = typeof det.accuracy === "number" ? det.accuracy : null;
      const workContext = typeof det.workContext === "string" ? det.workContext : "FIELD";
      const tripStatus = typeof det.tripStatus === "string" ? det.tripStatus : undefined;
      const tripFrom = typeof det.tripFrom === "string" ? det.tripFrom : null;
      const tripTo = typeof det.tripTo === "string" ? det.tripTo : null;
      const note = typeof det.note === "string" ? det.note : null;

      latestPingDetail = { workContext, tripStatus, tripFrom: tripFrom ?? undefined, tripTo: tripTo ?? undefined, note: note ?? undefined };

      trail.push({
        id: `ping-${ping.id}`,
        at: ping.createdAt.toISOString(),
        lat,
        lng,
        accuracy,
        source: "LIVE_PING",
        label:
          tripStatus === "ON_TRIP"
            ? "Live Trip GPS Check-In"
            : workContext === "FIELD" || workContext === "CLIENT_SITE"
            ? "Live Field GPS Check-In"
            : "Live GPS Check-In",
        workContext,
        tripFrom,
        tripTo,
        note,
      });
    }

    trail.sort((a, b) => a.at.localeCompare(b.at));

    // Determine active official trip from today's events or live trip ping
    let activeTrip: EmployeeLocationSnapshot["activeTrip"] = null;
    const latestEvent = dayEvs.length > 0 ? dayEvs[dayEvs.length - 1] : null;
    const latestTripStart = [...dayEvs]
      .reverse()
      .find(
        (ev) =>
          ev.type !== "PAUSE_END" &&
          ev.type !== "OUT" &&
          !!(ev.tripFrom || ev.tripTo || ev.stampType?.key?.toUpperCase().includes("TRIP"))
      );

    if (latestTripStart) {
      const endedAfter = dayEvs.some(
        (ev) =>
          ev.at > latestTripStart.at &&
          (ev.type === "OUT" || (ev.type === "PAUSE_END" && ev.stampType?.key === latestTripStart.stampType?.key))
      );
      if (!endedAfter) {
        activeTrip = {
          from: latestTripStart.tripFrom,
          to: latestTripStart.tripTo,
          reason: latestTripStart.tripReason,
          startedAt: latestTripStart.at.toISOString(),
        };
      }
    }

    if (!activeTrip && latestPingDetail?.tripStatus === "ON_TRIP") {
      activeTrip = {
        from: latestPingDetail.tripFrom ?? null,
        to: latestPingDetail.tripTo ?? null,
        reason: latestPingDetail.note ?? "Live trip sharing active",
        startedAt: dayPings[dayPings.length - 1]?.createdAt.toISOString() ?? now.toISOString(),
      };
    }

    // Choose freshest GPS fix (live heartbeat vs trail vs last-known 14d punch)
    const latestTrailPoint = trail.length > 0 ? trail[trail.length - 1] : null;
    let currentFix: EmployeeLocationSnapshot["currentFix"] = null;

    if (isViewingToday && liveLink?.lat != null && liveLink?.lng != null && liveLink.fixedAt) {
      const liveIso = liveLink.fixedAt.toISOString();
      if (!latestTrailPoint || liveIso >= latestTrailPoint.at) {
        currentFix = {
          lat: liveLink.lat,
          lng: liveLink.lng,
          accuracy: liveLink.accuracy ?? null,
          at: liveIso,
          source: "LIVE_PING",
          locSource: "LIVE_GPS",
          workContext: latestPingDetail?.workContext ?? latestEvent?.workContext ?? "FIELD",
          label: activeTrip ? "Live Trip GPS" : "Live GPS Ping",
          note: latestPingDetail?.note ?? null,
        };
      }
    }

    if (!currentFix && latestTrailPoint) {
      currentFix = {
        lat: latestTrailPoint.lat,
        lng: latestTrailPoint.lng,
        accuracy: latestTrailPoint.accuracy,
        at: latestTrailPoint.at,
        source: latestTrailPoint.source,
        locSource: latestTrailPoint.source === "LIVE_PING" ? "LIVE_GPS" : "PUNCH_GPS",
        workContext: latestTrailPoint.workContext,
        label: latestTrailPoint.label,
        note: latestTrailPoint.note ?? null,
      };
    }

    if (!currentFix && isViewingToday && fallbackPunch && fallbackPunch.lat != null && fallbackPunch.lng != null) {
      currentFix = {
        lat: fallbackPunch.lat,
        lng: fallbackPunch.lng,
        accuracy: fallbackPunch.accuracy ?? null,
        at: fallbackPunch.at.toISOString(),
        source: "TIME_EVENT",
        locSource: fallbackPunch.locSource ?? "PUNCH_GPS",
        workContext: fallbackPunch.workContext,
        label: `Last Known (${fallbackPunch.stampType?.name ?? fallbackPunch.type.replace(/_/g, " ")})`,
        note: fallbackPunch.note ?? null,
      };
    }

    const isLiveActive =
      isViewingToday &&
      !!currentFix &&
      now.getTime() - new Date(currentFix.at).getTime() <= freshThresholdMs;

    const effectiveContext =
      currentFix?.workContext ?? latestEvent?.workContext ?? null;
    const isOnTrip = !!activeTrip;
    const isOnField =
      effectiveContext === "FIELD" || effectiveContext === "CLIENT_SITE";

    const status = classifyLocationStatus({
      hasFix: !!currentFix,
      isLiveActive,
      isOnTrip,
      workContext: effectiveContext,
    });

    return {
      employeeId: emp.id,
      userId: emp.userId,
      employeeNo: emp.employeeNo,
      firstName: emp.firstName,
      lastName: emp.lastName,
      fullName: `${emp.firstName} ${emp.lastName}`,
      photoKey: emp.photoKey,
      departmentName: emp.department?.name ?? null,
      positionTitle: emp.position?.title ?? null,
      status,
      isLiveActive,
      isOnTrip,
      isOnField,
      currentFix,
      activeTrip,
      trail,
      totalDistanceKm: computeTrailDistanceKm(trail),
    };
  });

  // Sort: On Trip first, then Field/Client Site, then Live GPS Active, then freshest timestamp
  snapshots.sort((a, b) => {
    const rankDiff = LOCATION_STATUS_META[a.status].rank - LOCATION_STATUS_META[b.status].rank;
    if (rankDiff !== 0) return rankDiff;
    if (a.isLiveActive !== b.isLiveActive) return a.isLiveActive ? -1 : 1;
    const aTime = a.currentFix?.at ?? "";
    const bTime = b.currentFix?.at ?? "";
    if (aTime !== bTime) return bTime.localeCompare(aTime);
    return a.lastName.localeCompare(b.lastName);
  });

  return {
    day,
    generatedAt: now.toISOString(),
    employees: snapshots,
  };
}
