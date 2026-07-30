import { readRouteFromWorkbook } from "./workbook-reader.js?v=20260730-1";
import { fetchRoadRoute } from "./route-service.js?v=20260730-1";
import { createMapView } from "./map-view.js?v=20260730-1";
import { createUiState } from "./ui-state.js?v=20260730-1";

export function createRouteMapController({ readRoute, fetchRoute, mapView, ui }) {
  async function refreshMap() {
    ui.setButtonsEnabled(false);
    ui.showLoading("Leyendo hoja…");
    try {
      const model = await readRoute();
      ui.showLoading("Calculando ruta…");
      const route = await fetchRoute(model.waypoints);
      mapView.renderRoute(model, route);
      ui.showReady({ model, route });
    } catch (error) {
      ui.showError(error);
    } finally {
      ui.setButtonsEnabled(true);
    }
  }

  return { refreshMap };
}

export function bootstrapRouteMap({
  Office,
  Excel,
  L,
  document,
  readRouteFromWorkbook: readWorkbook = readRouteFromWorkbook,
  fetchRoadRoute: fetchRoute = fetchRoadRoute,
  createMapView: makeMapView = createMapView,
  createUiState: makeUiState = createUiState
}) {
  const ui = makeUiState(document);
  const mapView = makeMapView({ L, element: document.querySelector("#map") });
  const controller = createRouteMapController({
    readRoute: () => readWorkbook(Excel),
    fetchRoute,
    mapView,
    ui
  });

  Office.onReady(async ({ host }) => {
    if (host !== Office.HostType.Excel) {
      ui.showError(new Error("EXCEL_REQUIRED"));
      return;
    }

    document.querySelector("#refresh").addEventListener("click", controller.refreshMap);
    document.querySelector("#fit").addEventListener("click", () => mapView.fitRoute());
    await controller.refreshMap();
  });

  return controller;
}

export function bootstrapBrowser(browser) {
  return bootstrapRouteMap({
    Office: browser.Office,
    Excel: browser.Excel,
    L: browser.L,
    document: browser.document
  });
}

if (typeof window !== "undefined" && window === globalThis) {
  bootstrapBrowser(window);
}
