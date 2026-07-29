const MAX_WAYPOINTS = 20;

export function splitWaypoints(points, maxPoints = MAX_WAYPOINTS) {
  const limit = Math.min(Math.max(Number(maxPoints) || MAX_WAYPOINTS, 2), MAX_WAYPOINTS);
  if (points.length <= limit) return [points];

  const parts = [];
  for (let start = 0; start < points.length - 1; start += limit - 1) {
    parts.push(points.slice(start, start + limit));
  }
  return parts;
}

export function buildOsrmUrl(points, baseUrl = "https://router.project-osrm.org") {
  const coordinates = points.map((point) => `${point.lng},${point.lat}`).join(";");
  return `${baseUrl.replace(/\/$/, "")}/route/v1/driving/${coordinates}?overview=full&geometries=geojson&steps=false`;
}

function directRoute(error) {
  return {
    mode: "direct",
    geometries: [],
    distanceMeters: null,
    durationSeconds: null,
    error: error instanceof Error ? error.message : String(error)
  };
}

export async function fetchRoadRoute(points, { fetchImpl = fetch, baseUrl, timeoutMs = 15000 } = {}) {
  if (!Array.isArray(points) || points.length < 2) {
    return directRoute(new Error("OSRM_INVALID_POINTS"));
  }

  const controller = new AbortController();
  let rejectTimeout;
  const timeout = new Promise((_, reject) => {
    rejectTimeout = reject;
  });
  const timer = setTimeout(() => {
    controller.abort();
    rejectTimeout(new Error("OSRM_TIMEOUT"));
  }, timeoutMs);

  try {
    const geometries = [];
    let distanceMeters = 0;
    let durationSeconds = 0;

    for (const part of splitWaypoints(points, MAX_WAYPOINTS)) {
      const response = await Promise.race([
        fetchImpl(buildOsrmUrl(part, baseUrl), { signal: controller.signal }),
        timeout
      ]);
      if (!response.ok) throw new Error(`OSRM_HTTP_${response.status}`);

      const body = await Promise.race([response.json(), timeout]);
      const route = body.code === "Ok" && body.routes?.[0];
      if (!route?.geometry) throw new Error("OSRM_INVALID_RESPONSE");

      geometries.push(route.geometry);
      distanceMeters += Number(route.distance) || 0;
      durationSeconds += Number(route.duration) || 0;
    }

    return { mode: "road", geometries, distanceMeters, durationSeconds };
  } catch (error) {
    return directRoute(error);
  } finally {
    clearTimeout(timer);
  }
}
