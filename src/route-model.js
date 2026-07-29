export function normalizeHeader(value) {
  return String(value ?? "").trim().toUpperCase();
}

export function parseCoordinate(value, axis) {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") {
    value = value.trim();
    if (!value) return null;
    value = value.replace(",", ".");
  }
  const number = Number(value);
  const limit = axis === "lat" ? 90 : 180;
  return Number.isFinite(number) && number >= -limit && number <= limit ? number : null;
}

export function parseCoordinatePair(value) {
  const text = String(value ?? "").trim();
  const match = text.match(/^\s*(-?\d+(?:[.,]\d+)?)\s*[,;|]\s*(-?\d+(?:[.,]\d+)?)\s*$/);
  if (!match) return null;
  const lat = parseCoordinate(match[1], "lat");
  const lng = parseCoordinate(match[2], "lng");
  return lat === null || lng === null ? null : { lat, lng };
}

export function extractRouteModel({ activeSheetName, configValues, routeValues, routeRangeStartRow = 0 }) {
  if (!String(activeSheetName).startsWith("RUTA ")) throw new Error("INVALID_ROUTE_SHEET");
  const warehouse = {
    lat: parseCoordinate(configValues?.[0]?.[0], "lat"),
    lng: parseCoordinate(configValues?.[1]?.[0], "lng")
  };
  if (warehouse.lat === null || warehouse.lng === null) throw new Error("INVALID_WAREHOUSE");
  const headerOffset = 8 - routeRangeStartRow;
  if (headerOffset < 0 || headerOffset >= routeValues.length) throw new Error("MISSING_HEADER_ROW");
  const headers = (routeValues[headerOffset] ?? []).map(normalizeHeader);
  const clientIndex = headers.indexOf("CLIENTE");
  const latIndex = headers.indexOf("LATITUD");
  const lngIndex = headers.indexOf("LONGITUD");
  const pairIndex = headers.indexOf("COORDENADAS");
  if (clientIndex < 0) throw new Error("MISSING_CLIENT_COLUMN");
  if ((latIndex < 0 || lngIndex < 0) && pairIndex < 0) throw new Error("MISSING_COORDINATE_COLUMNS");
  const clients = [];
  let omitted = 0;
  for (const row of routeValues.slice(headerOffset + 1)) {
    const name = String(row[clientIndex] ?? "").trim();
    if (!name || name === "0") continue;
    let point = null;
    if (latIndex >= 0 && lngIndex >= 0) {
      const lat = parseCoordinate(row[latIndex], "lat");
      const lng = parseCoordinate(row[lngIndex], "lng");
      if (lat !== null && lng !== null) point = { lat, lng };
    }
    if (!point && pairIndex >= 0) point = parseCoordinatePair(row[pairIndex]);
    if (!point) { omitted += 1; continue; }
    clients.push({ ...point, name, order: clients.length + 1 });
  }
  if (!clients.length) throw new Error("NO_VALID_CLIENTS");
  return {
    routeName: activeSheetName,
    warehouse: { ...warehouse, name: "BODEGA" },
    clients,
    omitted,
    waypoints: [warehouse, ...clients.map(({ lat, lng }) => ({ lat, lng })), warehouse]
  };
}
