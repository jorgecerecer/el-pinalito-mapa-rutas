const ERROR_MESSAGES = {
  MISSING_CONFIG_SHEET: "No se encontró la hoja CONFIG.",
  INVALID_ROUTE_SHEET: "Selecciona una hoja cuyo nombre comience con RUTA.",
  INVALID_WAREHOUSE: "CONFIG!B2:B3 debe contener coordenadas válidas para la bodega.",
  MISSING_HEADER_ROW: "No se encontró la fila de encabezados.",
  MISSING_CLIENT_COLUMN: "Falta la columna CLIENTE en la fila de encabezados.",
  MISSING_COORDINATE_COLUMNS: "Faltan las columnas LATITUD/LONGITUD o COORDENADAS.",
  NO_VALID_CLIENTS: "No hay clientes con coordenadas válidas para mostrar.",
  OSRM_INVALID_POINTS: "No hay suficientes puntos para calcular la ruta.",
  OSRM_TIMEOUT: "El cálculo de la ruta tardó demasiado. Intenta actualizar.",
  OSRM_INVALID_RESPONSE: "El servicio de rutas devolvió una respuesta no válida.",
  EXCEL_REQUIRED: "Este complemento debe abrirse desde Microsoft Excel."
};

function errorMessage(error) {
  const code = error instanceof Error ? error.message : String(error ?? "");
  if (ERROR_MESSAGES[code]) return ERROR_MESSAGES[code];
  if (/^OSRM_HTTP_\d+$/.test(code)) return "El servicio de rutas no está disponible. Intenta actualizar.";
  return "No se pudo actualizar el mapa. Intenta de nuevo.";
}

function formatDistance(distanceMeters) {
  if (!Number.isFinite(distanceMeters)) return "";
  return `${(distanceMeters / 1000).toFixed(1)} km`;
}

function formatDuration(durationSeconds) {
  if (!Number.isFinite(durationSeconds)) return "";
  const totalMinutes = Math.max(1, Math.round(durationSeconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours ? `${hours} h ${minutes} min` : `${minutes} min`;
}

function clientSummary(count) {
  return `${count} ${count === 1 ? "cliente" : "clientes"}`;
}

function omittedSummary(count) {
  return count ? `${count} ${count === 1 ? "cliente sin coordenadas válidas" : "clientes sin coordenadas válidas"}` : "";
}

export function createUiState(document) {
  const status = document.querySelector("#status");
  const summary = document.querySelector("#summary");
  const refresh = document.querySelector("#refresh");
  const fit = document.querySelector("#fit");
  const title = document.querySelector("#route-title");

  function showLoading(message) {
    status.textContent = message;
    summary.textContent = "";
  }

  function showWarning(message) {
    status.textContent = message;
  }

  function showError(error) {
    status.textContent = errorMessage(error);
    summary.textContent = "";
  }

  function showReady({ model, route }) {
    if (model?.routeName) title.textContent = model.routeName;
    const parts = [clientSummary(model?.clients?.length ?? 0)];
    if (route?.mode === "road") {
      const distance = formatDistance(route.distanceMeters);
      const duration = formatDuration(route.durationSeconds);
      if (distance) parts.push(distance);
      if (duration) parts.push(duration);
    } else {
      parts.push("trayecto directo aproximado");
    }
    const omitted = omittedSummary(model?.omitted ?? 0);
    if (omitted) parts.push(omitted);
    summary.textContent = parts.join(" · ");
    status.textContent = route?.mode === "direct"
      ? "No se pudo obtener la ruta vial. Se muestra una línea directa como respaldo."
      : "Ruta lista.";
  }

  function setButtonsEnabled(value) {
    refresh.disabled = !value;
    fit.disabled = !value;
  }

  function currentMessage() {
    return status.textContent;
  }

  return { showLoading, showReady, showWarning, showError, setButtonsEnabled, currentMessage };
}
