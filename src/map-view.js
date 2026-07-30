const TILE_URL = "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png";
const TILE_OPTIONS = {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
  maxZoom: 20,
  subdomains: "abcd"
};

const ROAD_STYLE = { color: "#1769aa", weight: 5, opacity: 0.85 };
const DIRECT_STYLE = { color: "#d97706", weight: 4, opacity: 0.9, dashArray: "8 8" };

function pointOf({ lat, lng }) {
  return [lat, lng];
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    "\"": "&quot;"
  })[character]);
}

function clientIcon(L, order) {
  return L.divIcon({
    className: "route-client-icon",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<span style="display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#c62828;color:#fff;font-weight:700;border:2px solid #fff">${escapeHtml(order)}</span>`
  });
}

export function createMapView({ L, element }) {
  const map = L.map(element);
  const ownerWindow = element?.ownerDocument?.defaultView;
  const ResizeObserverClass = ownerWindow?.ResizeObserver;
  const requestFrame = ownerWindow?.requestAnimationFrame?.bind(ownerWindow);

  if (typeof ResizeObserverClass === "function" && typeof requestFrame === "function") {
    let updateScheduled = false;
    const resizeObserver = new ResizeObserverClass((entries) => {
      const entry = entries.find(({ target }) => target === element);
      if (!(entry?.contentRect?.width > 0 && entry.contentRect.height > 0) || updateScheduled) return;

      const invalidateMapSize = () => {
        updateScheduled = false;
        map.invalidateSize({ animate: false, debounceMoveend: true });
      };
      updateScheduled = true;
      requestFrame(invalidateMapSize);
    });
    resizeObserver.observe(element);
  }

  const routeLayers = L.layerGroup().addTo(map);
  let routePoints = [];
  let tileErrorNotice;
  let tileErrorCount = 0;

  const tiles = L.tileLayer(TILE_URL, TILE_OPTIONS).addTo(map);
  tiles.on("tileerror", () => {
    tileErrorCount += 1;
    if (tileErrorCount < 3 || tileErrorNotice || !element?.appendChild) return;
    const ownerDocument = element.ownerDocument ?? (typeof document === "undefined" ? null : document);
    if (!ownerDocument?.createElement) return;
    tileErrorNotice = ownerDocument.createElement("div");
    tileErrorNotice.className = "route-map-tile-error";
    tileErrorNotice.setAttribute("role", "status");
    tileErrorNotice.textContent = "No se pudo cargar el mapa base.";
    if (tileErrorNotice.style) {
      tileErrorNotice.style.cssText = "position:absolute;z-index:1000;left:0.75rem;right:0.75rem;bottom:0.75rem;padding:0.5rem;background:#fff;color:#7f1d1d;border:1px solid #b91c1c;border-radius:0.25rem";
    }
    element.appendChild(tileErrorNotice);
  });
  tiles.on("tileload", () => {
    tileErrorCount = 0;
    if (!tileErrorNotice) return;
    if (tileErrorNotice.parentNode?.removeChild) tileErrorNotice.parentNode.removeChild(tileErrorNotice);
    else element?.removeChild?.(tileErrorNotice);
    tileErrorNotice = undefined;
  });

  function renderRoute(model, routeResult) {
    routeLayers.clearLayers();
    routePoints = (model?.waypoints ?? []).map(pointOf);

    const warehouse = model?.warehouse;
    if (warehouse) {
      L.circleMarker(pointOf(warehouse), {
        color: "#16803c",
        fillColor: "#16803c",
        fillOpacity: 1,
        radius: 9,
        weight: 2
      })
        .bindPopup(escapeHtml(warehouse.name || "BODEGA"))
        .addTo(routeLayers);
    }

    for (const client of model?.clients ?? []) {
      L.marker(pointOf(client), { icon: clientIcon(L, client.order) })
        .bindPopup(`${client.order}. ${escapeHtml(client.name)}`)
        .addTo(routeLayers);
    }

    const geometries = routeResult?.mode === "road" ? routeResult.geometries ?? [] : [];
    if (geometries.length) {
      for (const geometry of geometries) L.geoJSON(geometry, { style: ROAD_STYLE }).addTo(routeLayers);
    } else if (routePoints.length >= 2) {
      L.polyline(routePoints, DIRECT_STYLE).addTo(routeLayers);
    }
    fitRoute();
  }

  function fitRoute() {
    if (!routePoints.length) return false;
    map.fitBounds(L.latLngBounds(routePoints).pad(0.12));
    return true;
  }

  return { renderRoute, fitRoute };
}
