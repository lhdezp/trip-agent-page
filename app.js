import { API_BASE, AUTH_STORAGE_KEY } from "./config.js";
import "./pwa.js";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

const state = {
  imageDataUrl: null,
  gps: null,
  loading: false,
};

function getApiKey() {
  try {
    const key = window.localStorage.getItem(AUTH_STORAGE_KEY);
    return key && key.trim() ? key.trim() : null;
  } catch {
    return null;
  }
}

function storageAvailable() {
  try {
    window.localStorage.getItem(AUTH_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

function clearStoredKey() {
  try {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Storage can be unavailable in private mode; the key simply stops being sent.
  }
}

function goToLogin(reason) {
  window.location.replace(`login.html?reason=${encodeURIComponent(reason)}`);
}

// No authenticated request leaves without a key: send the user to log in first.
function requireApiKey() {
  if (!storageAvailable()) {
    goToLogin("storage");
    return null;
  }
  const apiKey = getApiKey();
  if (!apiKey) {
    goToLogin("missing");
    return null;
  }
  return apiKey;
}

function handleUnauthorized() {
  clearStoredKey();
  goToLogin("invalid");
}

const dom = {
  form: document.querySelector("#analyze-form"),
  imageInput: document.querySelector("#image-input"),
  dropzone: document.querySelector("#dropzone"),
  dropzoneEmpty: document.querySelector("#dropzone-empty"),
  imagePreview: document.querySelector("#image-preview"),
  previewImg: document.querySelector("#preview-img"),
  removeImage: document.querySelector("#remove-image"),
  geolocateButton: document.querySelector("#geolocate-button"),
  locationStatus: document.querySelector("#location-status"),
  gpsCard: document.querySelector("#gps-card"),
  gpsDetail: document.querySelector("#gps-detail"),
  clearLocation: document.querySelector("#clear-location"),
  manualLocation: document.querySelector("#manual-location"),
  locationInput: document.querySelector("#location-input"),
  formError: document.querySelector("#form-error"),
  submitButton: document.querySelector("#submit-button"),
  submitLabel: document.querySelector("#submit-label"),
  submitSpinner: document.querySelector("#submit-spinner"),
  results: document.querySelector("#results"),
  resultsStatus: document.querySelector("#results-status"),
  emptyState: document.querySelector("#empty-state"),
  toast: document.querySelector("#toast"),
  historyList: document.querySelector("#history-list"),
  historyStatus: document.querySelector("#history-status"),
};

const moneyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const integerFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});
const historyDateFormatter = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "medium",
  timeStyle: "short",
});

const RECOMMENDATION = {
  accept: { label: "Aceptar", tone: "green", icon: "✅" },
  negotiate: { label: "Negociar", tone: "yellow", icon: "🤝" },
  reject: { label: "Rechazar", tone: "red", icon: "⛔" },
};
const STATUS = {
  green: { label: "Bueno", tone: "green" },
  yellow: { label: "Precaución", tone: "yellow" },
  red: { label: "Malo", tone: "red" },
  unknown: { label: "Sin datos", tone: "unknown" },
};
const LEVELS = {
  green: { label: "Empieza aquí", tone: "green" },
  yellow: { label: "Buen precio", tone: "yellow" },
  red: { label: "No bajes de aquí", tone: "red" },
};
const DISTANCE_BASIS = {
  road: "Distancias por camino",
  mixed: "Distancias mixtas (camino + estimadas)",
  approximate: "Distancias aproximadas (línea recta)",
  unavailable: "Distancias no disponibles",
};
const POSTED_LEVEL = {
  green: { label: "Verde", tone: "green" },
  yellow: { label: "Amarillo", tone: "yellow" },
  red: { label: "Rojo", tone: "red" },
};
const COVERAGE = {
  state: "Estado",
  padd: "PADD",
  national: "Nacional",
  lane: "Lane",
  route: "Ruta",
  endpoints: "Extremos",
  unavailable: "No disponible",
};
const WEIGHT = {
  light: "Liviano",
  normal: "Normal",
  heavy: "Pesado",
  unknown: "Desconocido",
};
const TRANSIT = {
  road: "Ruta",
  estimated: "Estimado",
  unavailable: "No disponible",
};
const APPOINTMENT = {
  ok: { label: "En horario", tone: "green" },
  at_risk: { label: "En riesgo", tone: "yellow" },
  expired: { label: "Vencida", tone: "red" },
  unknown: { label: "Sin datos", tone: "unknown" },
};
const DRIVER = {
  solo: "Solo",
  team: "Equipo",
  unknown: "Desconocido",
};

function isFiniteNumber(value) {
  return (
    value !== null &&
    value !== undefined &&
    value !== "" &&
    Number.isFinite(Number(value))
  );
}

function money(value) {
  return isFiniteNumber(value) ? moneyFormatter.format(Number(value)) : "n/d";
}

function miles(value) {
  return isFiniteNumber(value)
    ? `${integerFormatter.format(Math.round(Number(value)))} mi`
    : "n/d";
}

function number(value, digits = 1) {
  return isFiniteNumber(value)
    ? Number(value).toLocaleString("en-US", { maximumFractionDigits: digits })
    : "n/d";
}

function rpm(value) {
  return isFiniteNumber(value) ? `${money(value)}/mi` : "n/d";
}

function durationText(seconds) {
  return isFiniteNumber(seconds)
    ? `${(Number(seconds) / 3600).toFixed(1)} h`
    : "n/d";
}

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "text") node.textContent = value;
    else if (key === "dataset") Object.assign(node.dataset, value);
    else if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) {
      node.setAttribute(key, "");
    } else {
      node.setAttribute(key, String(value));
    }
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

function card(title, ...children) {
  return el(
    "section",
    { class: "card" },
    el("h2", { class: "card-title", text: title }),
    ...children.filter(Boolean),
  );
}

function metric(label, value) {
  return el(
    "div",
    { class: "metric" },
    el("span", { class: "metric-label", text: label }),
    el("strong", {
      class: "metric-value",
      text: value === null || value === undefined || value === "" ? "n/d" : String(value),
    }),
  );
}

function badge(label, tone = "unknown") {
  return el("span", {
    class: `pill tone-${tone}`,
    text: label || "Sin datos",
  });
}

function ul(items, className = "plain-list") {
  return el(
    "ul",
    { class: className },
    ...(items || []).map((item) => el("li", { text: String(item) })),
  );
}

function isSafeUrl(value) {
  return typeof value === "string" && /^https:\/\//i.test(value);
}

function link(label, href) {
  if (!isSafeUrl(href)) return null;
  return el(
    "a",
    {
      class: "text-link",
      href,
      target: "_blank",
      rel: "noopener noreferrer",
    },
    label,
  );
}

function detail(label, value) {
  return el(
    "div",
    { class: "detail" },
    el("dt", { text: label }),
    el("dd", { text: value ?? "n/d" }),
  );
}

function stat(label, value) {
  return el(
    "div",
    { class: "hero-stat" },
    el("span", { class: "hero-stat-label", text: label }),
    el("strong", { class: "hero-stat-value", text: value ?? "n/d" }),
  );
}

function buildRouteLink(geocoding) {
  const points = (geocoding || [])
    .filter((item) => isFiniteNumber(item?.lat) && isFiniteNumber(item?.lon))
    .map((item) => [Number(item.lat), Number(item.lon)]);
  if (points.length < 2) return null;
  const origin = points[0];
  const destination = points[points.length - 1];
  const waypoints = points.slice(1, -1);
  const parts = [
    "api=1",
    `origin=${origin[0]},${origin[1]}`,
    `destination=${destination[0]},${destination[1]}`,
    "travelmode=driving",
  ];
  if (waypoints.length) {
    parts.push(
      `waypoints=${waypoints.map(([lat, lon]) => `${lat},${lon}`).join("|")}`,
    );
  }
  return `https://www.google.com/maps/dir/?${parts.join("&")}`;
}

function routePoint(label, geo, icon, stop) {
  const place =
    [geo?.city, geo?.state].filter(Boolean).join(", ") || geo?.label || "n/d";
  const windowText =
    stop?.window_text ||
    [stop?.window_start, stop?.window_end].filter(Boolean).join(" → ");
  return el(
    "div",
    { class: "route-point" },
    el("span", { class: "route-icon", "aria-hidden": "true", text: icon }),
    el(
      "div",
      { class: "route-copy" },
      el("span", { class: "route-label", text: label }),
      el("strong", { class: "route-place", text: place }),
      windowText
        ? el("span", { class: "hint", text: `Ventana: ${windowText}` })
        : null,
      stop?.notes ? el("span", { class: "hint", text: stop.notes }) : null,
    ),
  );
}

function segment(label, routeSegment, captureMiles) {
  const fromCapture = isFiniteNumber(captureMiles);
  const hasRoute = isFiniteNumber(routeSegment?.distance_miles);
  const value = fromCapture ? captureMiles : routeSegment?.distance_miles;
  const method =
    routeSegment?.method === "haversine"
      ? "Distancia aproximada"
      : routeSegment?.method === "road"
        ? "Ruta por camino"
        : null;
  const parts = [durationText(routeSegment?.duration_seconds)];
  parts.push(
    fromCapture ? "Millas de la oferta" : hasRoute ? "Millas calculadas" : "Sin millas",
  );
  if (hasRoute && !fromCapture && method) parts.push(method);
  return el(
    "div",
    { class: "segment" },
    el("span", { class: "segment-label", text: label }),
    el("strong", {
      class: "segment-value",
      text: miles(value),
    }),
    el("span", {
      class: "hint",
      text: parts.join(" · "),
    }),
  );
}

function calculatedDistances(route) {
  const rows = [
    { label: "Vacío hasta la recogida", seg: route?.deadhead },
    { label: "Cargado", seg: route?.loaded },
  ].filter(({ seg }) => isFiniteNumber(seg?.distance_miles));
  if (!rows.length) return null;
  return el(
    "div",
    { class: "subsection" },
    el("h3", { text: "Distancia calculada entre los puntos" }),
    el(
      "ul",
      { class: "plain-list" },
      ...rows.map(({ label, seg }) =>
        el("li", {
          text: `${label}: ${miles(seg.distance_miles)} · ${
            seg.method === "road"
              ? "por camino"
              : seg.method === "haversine"
                ? "línea recta"
                : "sin ruta"
          }`,
        }),
      ),
    ),
  );
}

function tollText(value) {
  if (value === true) return "Presentes (costo no disponible)";
  if (value === false) return "Ninguno reportado";
  return "No disponible";
}

function extrasHint(calc) {
  if (!calc) return null;
  const parts = [];
  if (calc.extra_stops) {
    parts.push(`${calc.extra_stops} parada(s) extra ${money(calc.extra_stops_cost)}`);
  }
  if (isFiniteNumber(calc.liftgate_cost) && Number(calc.liftgate_cost) > 0) {
    parts.push(`liftgate ${money(calc.liftgate_cost)}`);
  }
  if (isFiniteNumber(calc.heavy_surcharge) && Number(calc.heavy_surcharge) > 0) {
    parts.push(`recargo pesado ${money(calc.heavy_surcharge)}`);
  }
  if (isFiniteNumber(calc.direct_surcharge) && Number(calc.direct_surcharge) > 0) {
    parts.push(`recargo directo ${money(calc.direct_surcharge)}`);
  }
  if (isFiniteNumber(calc.accessorial_total) && Number(calc.accessorial_total) > 0) {
    parts.push(`total ${money(calc.accessorial_total)}`);
  }
  if (!parts.length) return null;
  return el(
    "p",
    {
      class: "hint",
      text: `Extras y recargos incluidos en los precios: ${parts.join(" · ")}`,
    },
  );
}

function dieselLine(price) {
  const parts = [`${price.location}: ${money(price.price_per_gallon)}/gal`];
  if (price.state) parts.push(price.state);
  if (price.coverage) parts.push(COVERAGE[price.coverage] || price.coverage);
  if (price.series) parts.push(price.series);
  if (price.period) parts.push(`semana ${price.period}`);
  return parts.join(" · ");
}

function weightText(load, calc) {
  const weightClass = WEIGHT[calc?.weight_class] || "n/d";
  if (!isFiniteNumber(load?.weight_lbs)) return weightClass;
  return `${integerFormatter.format(Number(load.weight_lbs))} lb (${weightClass})`;
}

function transitText(calc) {
  if (!isFiniteNumber(calc?.transit_hours)) return "n/d";
  const basis =
    TRANSIT[calc?.transit_hours_basis] || calc?.transit_hours_basis || "n/d";
  return `${Number(calc.transit_hours).toFixed(1)} h (${basis})`;
}

function hoursText(hours) {
  if (!isFiniteNumber(hours)) return "n/d";
  const totalMinutes = Math.round(Number(hours) * 60);
  const wholeHours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (wholeHours <= 0) return `${minutes} min`;
  return minutes ? `${wholeHours} h ${minutes} min` : `${wholeHours} h`;
}

function dateTimeText(value) {
  if (!value) return "n/d";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "n/d";
  return date.toLocaleString("es-AR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function percentText(value) {
  return isFiniteNumber(value) ? `${Math.round(Number(value) * 100)}%` : "n/d";
}

function boolLabel(value) {
  if (value === true) return "Sí";
  if (value === false) return "No";
  return "n/d";
}

function stopItem(stop) {
  const isDelivery = stop.type === "delivery";
  const type = isDelivery ? "Entrega" : "Recogida";
  const icon = isDelivery ? "🏁" : "📦";
  const tone = isDelivery ? "green" : "yellow";
  const place =
    [stop.city, stop.state].filter(Boolean).join(", ") || stop.zip || "n/d";
  const windowText =
    stop.window_text ||
    [stop.window_start, stop.window_end].filter(Boolean).join(" → ");
  return el(
    "article",
    { class: `stop tone-${tone}` },
    el(
      "div",
      { class: "stop-head" },
      el("span", { class: "stop-icon", "aria-hidden": "true", text: icon }),
      el(
        "div",
        {},
        el("strong", { text: type }),
        el("span", { class: "stop-place", text: place }),
      ),
      badge(type, tone),
    ),
    windowText
      ? el("p", { class: "hint", text: `Ventana: ${windowText}` })
      : null,
    stop.notes ? el("p", { class: "hint", text: stop.notes }) : null,
  );
}

function copyButton(text) {
  const button = el("button", {
    class: "button button-small button-ghost",
    type: "button",
    text: "Copiar",
  });
  button.addEventListener("click", () => copyText(text));
  return button;
}

function renderHero(data) {
  const rec = RECOMMENDATION[data.recommendation] || {
    label: "Sin recomendación",
    tone: "unknown",
    icon: "❔",
  };
  const calc = data.calculations || {};
  const negotiation = data.negotiation || {};
  const recommendedAsk = negotiation.recommended_ask ?? calc.recommended_ask;
  const reset = el("button", {
    class: "button button-small button-ghost",
    type: "button",
    text: "Nuevo análisis",
  });
  reset.addEventListener("click", resetAll);
  return el(
    "section",
    { class: `hero card tone-${rec.tone}` },
    el(
      "div",
      { class: "hero-top" },
      el(
        "div",
        { class: "hero-heading" },
        el("span", { class: "hero-icon", "aria-hidden": "true", text: rec.icon }),
        el(
          "div",
          {},
          el("p", { class: "kicker", text: "Recomendación" }),
          el("h2", { class: "hero-title", text: rec.label }),
        ),
      ),
      reset,
    ),
    el("p", {
      class: "hero-summary",
      text: data.summary || "Sin resumen.",
    }),
    el(
      "div",
      { class: "hero-stats" },
      stat("Pedido recomendado", money(recommendedAsk)),
      stat("Tarifa publicada", money(calc.posted_rate)),
      stat("Nivel de la oferta", POSTED_LEVEL[calc.posted_level]?.label || "n/d"),
      stat("Margen vs. costo", money(calc.margin_vs_cost)),
      stat("Al pick up", hoursText(calc.deadhead_hours)),
      stat("Llegada estimada", dateTimeText(calc.arrival_at)),
    ),
  );
}

function renderMetrics(data) {
  const calc = data.calculations || {};
  const sourceNote =
    calc.miles_source === "capture"
      ? "Las millas usadas en el cálculo son las que muestra la oferta (captura)."
      : calc.miles_source === "mixed"
        ? "Algunas millas vienen de la oferta y otras se calcularon por carretera."
        : null;
  return card(
    "Métricas clave",
    el(
      "div",
      { class: "metric-grid" },
      metric("Millas totales", miles(calc.total_miles)),
      metric("Cargadas", miles(calc.loaded_miles)),
      metric("Vacías", miles(calc.deadhead_miles)),
      metric("% cargado", percentText(calc.loaded_share)),
      metric("$/mi total", rpm(calc.posted_rpm_total)),
      metric("$/mi cargado", rpm(calc.posted_rpm_loaded)),
      metric("Break-even $/mi", rpm(calc.break_even_rpm_total)),
    ),
    sourceNote ? el("p", { class: "note", text: sourceNote }) : null,
  );
}

function renderRoute(data) {
  const geo = data.geocoding || [];
  const stops = data.load?.stops || [];
  const pickup = stops.find(
    (stop) => stop.type === "pickup" && (stop.city || stop.zip),
  );
  const delivery = [...stops]
    .reverse()
    .find((stop) => stop.type === "delivery" && (stop.city || stop.zip));
  const route = data.routes || {};
  const appointment =
    APPOINTMENT[data.calculations?.appointment_status] || APPOINTMENT.unknown;
  const links = [
    link("Ver tráfico", route.traffic_link),
    link("Ruta completa en Google Maps", buildRouteLink(geo)),
  ].filter(Boolean);
  return card(
    "Ruta",
    el(
      "div",
      { class: "route-timeline" },
      routePoint("Actual", geo[0], "🚚"),
      routePoint("Recogida", geo[1], "📦", pickup),
      routePoint("Entrega", geo[2], "🏁", delivery),
    ),
    el(
      "div",
      { class: "route-segments" },
      segment("Vacío hasta la recogida", route.deadhead, data.load?.deadhead_miles),
      segment("Cargado", route.loaded, data.load?.loaded_miles),
    ),
    calculatedDistances(route),
    el(
      "div",
      { class: "badges" },
      badge(`Cita: ${appointment.label}`, appointment.tone),
      data.calculations?.appointment_note
        ? el("p", {
            class: "hint",
            text: data.calculations.appointment_note,
          })
        : null,
    ),
    el("p", {
      class: "hint",
      text:
        DISTANCE_BASIS[data.calculations?.distance_basis] ||
        data.calculations?.distance_basis ||
        "Distancias n/d",
    }),
    routeDetails(data),
    links.length ? el("div", { class: "link-row" }, ...links) : null,
  );
}

function routeDetails(data) {
  const geo = data.geocoding || [];
  const route = data.routes || {};
  const lines = [];
  for (const item of geo) {
    if (!item) continue;
    const parts = [item.label || "n/d"];
    if (item.source && item.source !== "unavailable") parts.push(`fuente ${item.source}`);
    if (isFiniteNumber(item.confidence)) parts.push(`confianza ${Math.round(item.confidence * 100)}%`);
    if (item.postcode) parts.push(`código ${item.postcode}`);
    lines.push(parts.join(" · "));
    if (item.error) lines.push(`⚠ ${item.error}`);
  }
  for (const key of ["deadhead", "loaded"]) {
    const seg = route[key];
    if (!seg) continue;
    const parts = [`${seg.from_label} → ${seg.to_label}`];
    if (seg.provider) parts.push(seg.provider);
    if (seg.method) parts.push(seg.method === "road" ? "por camino" : seg.method === "haversine" ? "línea recta" : "sin ruta");
    if (seg.toll === true) parts.push("peajes");
    lines.push(parts.join(" · "));
    if (seg.error) lines.push(`⚠ ${seg.error}`);
  }
  if (!lines.length) return null;
  return el(
    "details",
    { class: "details" },
    el("summary", { text: "Detalle de ubicaciones y ruta" }),
    el("ul", { class: "plain-list" }, ...lines.map((line) => el("li", { text: line }))),
  );
}

function renderNegotiation(data) {
  const neg = data.negotiation || {};
  const calc = data.calculations || {};
  const levels = ["green", "yellow", "red"].map((key) => {
    const level = neg[key];
    const meta = LEVELS[key];
    const recommended = neg.recommended_level === key;
    return el(
      "article",
      {
        class: `price-card tone-${meta.tone}${recommended ? " is-recommended" : ""}`,
      },
      el(
        "div",
        { class: "price-head" },
        el("span", { class: "price-dot", "aria-hidden": "true" }),
        el("h3", { text: meta.label }),
        recommended
          ? el("span", {
              class: `pill tone-${meta.tone}`,
              text: "Recomendado",
            })
          : null,
      ),
      el("p", { class: "price-total", text: money(level?.total_price) }),
      el(
        "dl",
        { class: "price-details" },
        detail("$/mi total", rpm(level?.rate_per_total_mile)),
        detail("$/mi cargado", rpm(level?.rate_per_loaded_mile)),
        detail("Chofer", money(level?.driver_pay)),
        detail("Neto dueño", money(level?.owner_net)),
      ),
      level?.owner_net_note
        ? el("p", { class: "hint", text: level.owner_net_note })
        : null,
    );
  });
  const phrases = (neg.broker_phrases || []).map((phrase) => {
    const en = typeof phrase === "string" ? phrase : phrase?.en || "";
    const es = typeof phrase === "string" ? "" : phrase?.es || "";
    return el(
      "li",
      { class: "phrase" },
      el("p", { text: `"${en}"` }),
      es ? el("p", { class: "hint", text: es }) : null,
      copyButton(en || es),
    );
  });
  const basis =
    neg.basis === "rate-based"
      ? "Rates por milla + extras"
      : "Heurística de costos";
  return card(
    "Precios y negociación",
    el("p", { class: "hint", text: `Base: ${basis}` }),
    el("div", { class: "price-grid" }, ...levels),
    calc.below_minimum
      ? el("p", {
          class: "hint",
          text: "La tarifa publicada está por debajo de tu mínimo (nivel rojo).",
        })
      : null,
    neg.rationale?.length
      ? el(
          "div",
          { class: "subsection" },
          el("h3", { text: "Por qué" }),
          ul(neg.rationale),
        )
      : null,
    el(
      "div",
      { class: "subsection" },
      el("h3", { text: "Qué decir al broker" }),
      phrases.length
        ? el("ul", { class: "phrase-list" }, ...phrases)
        : el("p", { class: "hint", text: "Sin frases disponibles." }),
    ),
  );
}

function renderCosts(data) {
  const calc = data.calculations || {};
  const fuel = data.fuel || {};
  const load = data.load || {};
  const diesel = isFiniteNumber(fuel.used_price_per_gallon)
    ? `${money(fuel.used_price_per_gallon)}/gal`
    : "n/d";
  const coverage =
    COVERAGE[fuel.used_coverage] || fuel.used_coverage || "n/d";
  const period = fuel.used_period ? ` · semana del ${fuel.used_period}` : "";
  const prices = fuel.prices || [];
  return card(
    "Costos y operación",
    el(
      "div",
      { class: "metric-grid" },
      metric("Diésel", diesel),
      metric("Rendimiento", isFiniteNumber(calc.mpg) ? `${calc.mpg} MPG` : "n/d"),
      metric("Galones", number(calc.fuel_gallons, 2)),
      metric("Costo combustible", money(calc.fuel_cost)),
      metric("Diésel $/mi", rpm(calc.fuel_cost_per_mile)),
      metric("Peajes", calc.toll_cost_note || tollText(calc.toll_present)),
      isFiniteNumber(calc.surcharge_total) && Number(calc.surcharge_total) > 0
        ? metric("Recargos", money(calc.surcharge_total))
        : null,
      metric("Piso de costo", money(calc.cost_floor)),
      metric("Margen vs. costo", money(calc.margin_vs_cost)),
      metric("Peso", weightText(load, calc)),
      metric("Tránsito cargado", transitText(calc)),
    ),
    extrasHint(calc),
    el("p", {
      class: "hint",
      text: `Cobertura de diésel: ${coverage}${period}`,
    }),
    calc.computed_at
      ? el("p", { class: "hint", text: `Calculado: ${dateTimeText(calc.computed_at)}` })
      : null,
    fuel.error
      ? el("p", { class: "hint", text: `Diésel: ${fuel.error}` })
      : null,
    el(
      "details",
      { class: "details" },
      el("summary", { text: "Precios de diésel consultados" }),
      prices.length
        ? el(
            "ul",
            { class: "plain-list" },
            ...prices.map((price) => el("li", { text: dieselLine(price) })),
          )
        : el("p", { class: "hint", text: "Sin detalle disponible." }),
    ),
  );
}

function renderTrafficLight(data) {
  const items = data.traffic_light || [];
  if (!items.length) return null;
  return card(
    "Semáforo",
    el(
      "ul",
      { class: "status-list" },
      ...items.map((item) => {
        const status = STATUS[item.status] || STATUS.unknown;
        return el(
          "li",
          { class: `status-item tone-${status.tone}` },
          el("span", { class: "status-dot", "aria-hidden": "true" }),
          el(
            "div",
            {},
            el("strong", { text: item.factor }),
            el("p", { class: "hint", text: item.reason }),
          ),
          badge(status.label, status.tone),
        );
      }),
    ),
  );
}

function renderAlerts(data) {
  const alerts = data.alerts || [];
  const risks = data.risks || [];
  if (!alerts.length && !risks.length) return null;
  return card(
    "Alertas y riesgos",
    alerts.length
      ? el(
          "div",
          { class: "subsection" },
          el("h3", { text: "Alertas" }),
          ul(alerts, "alert-list"),
        )
      : null,
    risks.length
      ? el(
          "div",
          { class: "subsection" },
          el("h3", { text: "Riesgos" }),
          ul(risks, "risk-list"),
        )
      : null,
  );
}

function renderWeather(data) {
  const weather = data.weather || {};
  const alerts = weather.alerts || [];
  const trafficLink = link("Ver tráfico en vivo", weather.traffic_link);
  return card(
    "Clima y tráfico",
    alerts.length
      ? el(
          "ul",
          { class: "weather-list" },
          ...alerts.map((alert) =>
            el(
              "li",
              { class: "weather-item" },
              el(
                "div",
                { class: "weather-head" },
                el("strong", { text: alert.event }),
                alert.severity ? badge(alert.severity, "yellow") : null,
              ),
              alert.area ? el("p", { class: "hint", text: alert.area }) : null,
              alert.effective || alert.expires
                ? el("p", {
                    class: "hint",
                    text: [
                      alert.effective ? `Desde ${alert.effective}` : null,
                      alert.expires ? `hasta ${alert.expires}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · "),
                  })
                : null,
              alert.matched_points?.length
                ? el("p", {
                    class: "hint",
                    text: `Puntos: ${alert.matched_points.join(", ")}`,
                  })
                : null,
              alert.description
                ? el("p", {
                    class: "weather-description",
                    text: alert.description,
                  })
                : null,
            ),
          ),
        )
      : el("p", { class: "hint", text: "Sin alertas activas en la ruta." }),
    weather.note ? el("p", { class: "note", text: weather.note }) : null,
    el("p", {
      class: "hint",
      text: `Cobertura: ${
        COVERAGE[weather.coverage] || weather.coverage || "n/d"
      }`,
    }),
    trafficLink ? el("div", { class: "link-row" }, trafficLink) : null,
  );
}

function renderMarket(data) {
  const market = data.market || {};
  if (!market.available) {
    return card(
      "Mercado",
      el("p", {
        class: "hint",
        text:
          market.error ||
          "No hay datos de mercado disponibles para este análisis.",
      }),
    );
  }
  const lane = market.matched_lane;
  const laneLabel = lane
    ? [lane.origin, lane.destination].filter(Boolean).join(" → ") || "n/d"
    : "n/d";
  return card(
    "Mercado",
    el("p", {
      class: "hint",
      text: "Solo referencia: estos datos no entran en el cálculo de precios.",
    }),
    market.headline
      ? el("p", { class: "market-headline", text: market.headline })
      : null,
    market.sentiment ? badge(market.sentiment, "unknown") : null,
    market.takeaways?.length ? ul(market.takeaways) : null,
    el(
      "div",
      { class: "metric-grid market-metrics" },
      metric("Cobertura", COVERAGE[market.coverage] || market.coverage || "n/d"),
      metric(
        "Tarifa de referencia",
        isFiniteNumber(market.reference_rate_per_mile)
          ? `${money(market.reference_rate_per_mile)}/mi`
          : "n/d",
      ),
      lane ? metric("Lane", laneLabel) : null,
      lane && isFiniteNumber(lane.rate_per_mile)
        ? metric("Tarifa del lane", `${money(lane.rate_per_mile)}/mi`)
        : null,
      lane?.change_7d ? metric("Cambio 7d", lane.change_7d) : null,
      market.updated_at ? metric("Actualizado", market.updated_at) : null,
    ),
  );
}

function renderLoad(data) {
  const load = data.load || {};
  const calc = data.calculations || {};
  const stops = load.stops || [];
  const equipment = load.equipment_type || "n/d";
  const driver = DRIVER[load.driver_type] || "n/d";
  const broker = load.broker || "n/d";
  const posted = isFiniteNumber(load.posted_rate)
    ? money(load.posted_rate)
    : money(calc.posted_rate);
  const missing = load.missing_fields || [];
  const evidence = load.evidence || [];
  return card(
    "Datos de la carga",
    el(
      "div",
      { class: "metric-grid" },
      metric("Equipo", equipment),
      metric("Peso", weightText(load, calc)),
      metric("Piezas", isFiniteNumber(load.pieces) ? integerFormatter.format(Number(load.pieces)) : "n/d"),
      metric("Tarifa publicada", posted),
      metric("Broker", broker),
      metric("Conductor", driver),
      metric("Directo", boolLabel(load.direct)),
      metric("Liftgate", boolLabel(load.liftgate)),
      metric("Pallet jack", boolLabel(load.pallet_jack)),
      metric("Recogidas", isFiniteNumber(load.pickup_count) ? String(load.pickup_count) : "n/d"),
      metric("Entregas", isFiniteNumber(load.drop_count) ? String(load.drop_count) : "n/d"),
      metric("ID de la oferta", load.post_id || "n/d"),
    ),
    stops.length
      ? el("div", { class: "subsection" }, el("h3", { text: "Paradas" }), el("div", { class: "stops" }, ...stops.map(stopItem)))
      : null,
    evidence.length
      ? el(
          "details",
          { class: "details" },
          el("summary", { text: "Evidencia de la captura" }),
          el(
            "ul",
            { class: "plain-list" },
            ...evidence.map((item) =>
              el("li", {
                text: `${String(item.field).replace(/[._]/g, " ")}: “${item.quote}”`,
              }),
            ),
          ),
        )
      : null,
    load.notes ? el("p", { class: "note", text: load.notes }) : null,
    missing.length
      ? el(
          "div",
          { class: "subsection" },
          el("h3", { text: "Datos faltantes en la oferta" }),
          ul(missing.map((field) => String(field).replace(/_/g, " "))),
        )
      : null,
  );
}

function qualityGroup(title, items) {
  if (!items?.length) return null;
  return el(
    "div",
    { class: "subsection" },
    el("h3", { text: title }),
    ul(items.map((item) => (typeof item === "string" ? item : JSON.stringify(item)))),
  );
}

function renderDataQuality(data) {
  const quality = data.data_quality || {};
  const calc = data.calculations || {};
  const groups = [
    qualityGroup("Fuentes con fallas", quality.failed_sources),
    qualityGroup("Datos faltantes", quality.missing_data),
    qualityGroup("Análisis afectados", quality.affected_analysis),
    qualityGroup("Aproximaciones", quality.approximations),
    qualityGroup("Notas de cobertura", quality.coverage_notes),
    qualityGroup("Datos no disponibles", calc.unavailable),
    qualityGroup("Supuestos", calc.assumptions),
  ].filter(Boolean);
  return card(
    "Calidad de los datos",
    groups.length
      ? el("div", { class: "quality" }, ...groups)
      : el("p", { class: "hint", text: "Sin problemas de datos reportados." }),
  );
}

function renderRaw(data) {
  const id = data.analysis_id;
  return el(
    "details",
    { class: "details details-card card" },
    el("summary", { text: "Ver respuesta completa (JSON)" }),
    id
      ? el(
          "p",
          { class: "hint" },
          el("span", { text: `ID del análisis: ${id} · ` }),
          copyButton(id),
        )
      : null,
    el("pre", { class: "json", text: JSON.stringify(data, null, 2) }),
  );
}

function renderResults(data) {
  dom.results.replaceChildren(
    renderHero(data),
    renderMetrics(data),
    renderRoute(data),
    renderNegotiation(data),
    renderCosts(data),
    renderTrafficLight(data),
    renderAlerts(data),
    renderWeather(data),
    renderMarket(data),
    renderLoad(data),
    renderDataQuality(data),
    renderRaw(data),
  );
  dom.results.hidden = false;
  dom.emptyState.hidden = true;
}

function renderLoading() {
  dom.results.replaceChildren(
    el(
      "section",
      { class: "card loading-card" },
      el("span", { class: "spinner spinner-large", "aria-hidden": "true" }),
      el(
        "div",
        {},
        el("h2", { class: "card-title", text: "Analizando la oferta…" }),
        el("p", {
          class: "hint",
          text: "Estamos leyendo la captura, calculando la ruta y consultando precios. Puede tardar hasta un minuto.",
        }),
      ),
    ),
  );
  dom.results.hidden = false;
  dom.emptyState.hidden = true;
  dom.resultsStatus.textContent = "Analizando la oferta.";
}

function showResultsError(message) {
  dom.results.replaceChildren(
    el(
      "section",
      { class: "card" },
      el("h2", { class: "card-title", text: "No se pudo completar el análisis" }),
      el("div", { class: "alert alert-error" }, el("strong", { text: "Error" }), message),
      el("p", {
        class: "hint",
        text: "Revisá la captura y la ubicación, y volvé a intentar.",
      }),
    ),
  );
  dom.results.hidden = false;
  dom.emptyState.hidden = true;
  dom.resultsStatus.textContent = "El análisis falló.";
}

function clearFormError() {
  dom.formError.hidden = true;
  dom.formError.textContent = "";
}

function showFormError(message, focusTarget) {
  dom.formError.textContent = message;
  dom.formError.hidden = false;
  if (focusTarget) focusTarget.focus();
}

function setLocationStatus(message) {
  dom.locationStatus.textContent = message;
}

function showGps() {
  if (!state.gps) return;
  const accuracy = isFiniteNumber(state.gps.accuracy)
    ? ` · precisión ±${Math.round(Number(state.gps.accuracy))} m`
    : "";
  dom.gpsDetail.textContent = `Lat ${state.gps.lat.toFixed(4)}, Lon ${state.gps.lon.toFixed(4)}${accuracy}`;
  dom.gpsCard.hidden = false;
  dom.manualLocation.hidden = true;
  setLocationStatus("Usando tu ubicación GPS.");
}

function clearGps() {
  state.gps = null;
  dom.gpsCard.hidden = true;
  dom.manualLocation.hidden = false;
  setLocationStatus("Sin ubicación.");
}

function clearImage() {
  state.imageDataUrl = null;
  dom.imageInput.value = "";
  dom.previewImg.removeAttribute("src");
  dom.imagePreview.hidden = true;
  dom.dropzoneEmpty.hidden = false;
}

function fileMime(file) {
  if (ALLOWED_IMAGE_TYPES.has(file.type)) return file.type;
  const extension = (file.name.split(".").pop() || "").toLowerCase();
  const byExtension = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
  };
  return byExtension[extension] || "";
}

function acceptFile(file) {
  if (!file) return;
  if (!fileMime(file)) {
    showFormError("Formato no compatible. Usá PNG, JPEG o WebP.");
    return;
  }
  if (file.size > MAX_IMAGE_BYTES) {
    showFormError("La imagen supera los 10 MB. Probá con una captura más liviana.");
    return;
  }
  clearFormError();
  const reader = new FileReader();
  reader.onload = () => {
    state.imageDataUrl = typeof reader.result === "string" ? reader.result : null;
    if (!state.imageDataUrl) {
      showFormError("No se pudo leer la imagen. Probá con otro archivo.");
      return;
    }
    dom.previewImg.src = state.imageDataUrl;
    dom.imagePreview.hidden = false;
    dom.dropzoneEmpty.hidden = true;
  };
  reader.onerror = () => showFormError("No se pudo leer la imagen. Probá con otro archivo.");
  reader.readAsDataURL(file);
}

function requestLocation() {
  if (!("geolocation" in navigator)) {
    setLocationStatus("Este navegador no soporta geolocalización. Escribí ciudad y estado.");
    return;
  }
  dom.geolocateButton.disabled = true;
  dom.geolocateButton.setAttribute("aria-busy", "true");
  setLocationStatus("Obteniendo tu ubicación…");
  navigator.geolocation.getCurrentPosition(
    (position) => {
      const { latitude, longitude, accuracy } = position.coords;
      state.gps = { lat: latitude, lon: longitude, accuracy };
      showGps();
      dom.geolocateButton.disabled = false;
      dom.geolocateButton.removeAttribute("aria-busy");
    },
    (error) => {
      const messages = {
        1: "Permiso de ubicación denegado. Escribí ciudad y estado.",
        2: "No se pudo determinar tu ubicación. Escribí ciudad y estado.",
        3: "La ubicación tardó demasiado. Escribí ciudad y estado.",
      };
      setLocationStatus(messages[error.code] || "No se pudo obtener la ubicación.");
      dom.geolocateButton.disabled = false;
      dom.geolocateButton.removeAttribute("aria-busy");
    },
    { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 },
  );
}

let toastTimer = null;

function showToast(message) {
  dom.toast.textContent = message;
  dom.toast.hidden = false;
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    dom.toast.hidden = true;
    toastTimer = null;
  }, 2600);
}

async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const area = el("textarea", { class: "visually-hidden" });
      area.value = text;
      document.body.append(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    showToast("Copiado al portapapeles.");
  } catch {
    showToast("No se pudo copiar. Copialo manualmente.");
  }
}

function setLoading(isLoading) {
  state.loading = isLoading;
  dom.submitButton.disabled = isLoading;
  dom.submitSpinner.hidden = !isLoading;
  dom.submitLabel.textContent = isLoading ? "Analizando…" : "Analizar carga";
  dom.form.setAttribute("aria-busy", isLoading ? "true" : "false");
}

function errorMessageFromPayload(payload, fallback) {
  if (!payload) return fallback;
  if (typeof payload.detail === "string" && payload.detail.trim()) {
    return payload.detail.trim();
  }
  if (Array.isArray(payload.detail)) {
    const parts = payload.detail
      .map((item) => (item && typeof item.msg === "string" ? item.msg : null))
      .filter(Boolean);
    if (parts.length) return parts.join(" · ");
  }
  if (typeof payload.message === "string" && payload.message.trim()) {
    return payload.message.trim();
  }
  return fallback;
}

function truncate(text, max = 500) {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function currentLocation() {
  if (state.gps) {
    return { lat: state.gps.lat, lon: state.gps.lon };
  }
  const text = dom.locationInput.value.trim();
  return text ? { text } : null;
}

function revealResults() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  dom.results.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  dom.results.focus({ preventScroll: true });
}

async function submitAnalysis(event) {
  event.preventDefault();
  if (state.loading) return;
  clearFormError();

  if (!state.imageDataUrl) {
    showFormError("Subí una captura de la oferta para continuar.", dom.dropzone);
    return;
  }
  const location = currentLocation();
  if (!location) {
    showFormError("Usá tu ubicación GPS o escribí ciudad y estado.", dom.locationInput);
    return;
  }

  const apiKey = requireApiKey();
  if (!apiKey) return;

  setLoading(true);
  renderLoading();
  revealResults();

  try {
    const response = await fetch(`${API_BASE}/analyze`, {
      method: "POST",
      credentials: "omit",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        images_base64: [state.imageDataUrl],
        location,
      }),
    });

    if (response.status === 401) {
      handleUnauthorized();
      return;
    }

    const contentType = response.headers.get("content-type") || "";
    let payload = null;
    if (contentType.includes("application/json")) {
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
    }

    if (!response.ok) {
      const message = errorMessageFromPayload(
        payload,
        `El servidor respondió con estado ${response.status}.`,
      );
      showResultsError(truncate(message));
      dom.resultsStatus.textContent = "El análisis falló.";
      return;
    }

    if (!payload || typeof payload !== "object") {
      showResultsError("La respuesta del servidor no tiene el formato esperado.");
      return;
    }

    renderResults(payload);
    dom.resultsStatus.textContent = "Análisis listo.";
    revealResults();
    showToast("Análisis listo.");
    void loadHistory();
  } catch {
    showResultsError(
      "No se pudo conectar con la API. Revisá tu conexión, el valor de API_BASE en config.js y la configuración CORS del servidor, y volvé a intentar.",
    );
    dom.resultsStatus.textContent = "El análisis falló.";
  } finally {
    setLoading(false);
  }
}

function resetAll() {
  clearImage();
  clearFormError();
  dom.results.replaceChildren();
  dom.results.hidden = true;
  dom.emptyState.hidden = false;
  dom.resultsStatus.textContent = "";
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  dom.dropzone.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
  dom.dropzone.focus({ preventScroll: true });
}

function bindEvents() {
  dom.form.addEventListener("submit", submitAnalysis);

  dom.dropzone.addEventListener("click", (event) => {
    if (event.target.closest("#remove-image")) return;
    dom.imageInput.click();
  });

  dom.dropzone.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    dom.imageInput.click();
  });

  dom.imageInput.addEventListener("change", () => {
    acceptFile(dom.imageInput.files?.[0]);
    dom.imageInput.value = "";
  });

  dom.removeImage.addEventListener("click", (event) => {
    event.stopPropagation();
    clearImage();
    dom.dropzone.focus();
  });

  for (const eventName of ["dragenter", "dragover"]) {
    dom.dropzone.addEventListener(eventName, (event) => {
      event.preventDefault();
      dom.dropzone.classList.add("is-dragging");
    });
  }
  for (const eventName of ["dragleave", "dragend"]) {
    dom.dropzone.addEventListener(eventName, () => {
      dom.dropzone.classList.remove("is-dragging");
    });
  }
  dom.dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    dom.dropzone.classList.remove("is-dragging");
    acceptFile(event.dataTransfer?.files?.[0]);
  });

  document.addEventListener("paste", (event) => {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          event.preventDefault();
          acceptFile(file);
        }
        return;
      }
    }
  });

  dom.locationInput.addEventListener("input", () => {
    clearFormError();
    if (!state.gps) {
      const text = dom.locationInput.value.trim();
      setLocationStatus(text ? `Ubicación manual: ${text}` : "Sin ubicación.");
    }
  });

  dom.geolocateButton.addEventListener("click", requestLocation);
  dom.clearLocation.addEventListener("click", () => {
    clearGps();
    dom.locationInput.focus();
  });
}

function relativeTime(iso) {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "";
  const minutes = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (minutes < 1) return "ahora mismo";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 7) return `hace ${days} d`;
  return `hace ${Math.round(days / 7)} sem`;
}

// `location` in the history is the LocationInput object sent; rows stored
// before the backend parsed it on read are the raw JSON string of it.
function historyLocationText(raw) {
  let parsed = raw;
  if (typeof parsed === "string") {
    if (!parsed.trim()) return "Ubicación n/d";
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return parsed;
    }
  }
  if (parsed?.text) return parsed.text;
  if (isFiniteNumber(parsed?.lat) && isFiniteNumber(parsed?.lon)) {
    return `GPS (${Number(parsed.lat).toFixed(3)}, ${Number(parsed.lon).toFixed(3)})`;
  }
  return "Ubicación n/d";
}

function historyRow(item) {
  const created = new Date(item.created_at);
  const dateLabel = Number.isFinite(created.getTime())
    ? `${historyDateFormatter.format(created)} · ${relativeTime(item.created_at)}`
    : relativeTime(item.created_at) || "n/d";
  const stats = [
    isFiniteNumber(item.posted_rate) ? `publicada ${money(item.posted_rate)}` : null,
    isFiniteNumber(item.recommended_ask) ? `pedido ${money(item.recommended_ask)}` : null,
    isFiniteNumber(item.total_miles) ? miles(item.total_miles) : null,
  ].filter(Boolean);
  const row = el(
    "button",
    { class: "history-item", type: "button", "data-id": item.id },
    el(
      "span",
      { class: "history-item-head" },
      el("span", { class: "history-item-date", text: dateLabel }),
      item.interface === "telegram"
        ? el("span", { class: "pill tone-unknown", text: "TG" })
        : null,
    ),
    el("span", { class: "history-item-location", text: historyLocationText(item.location) }),
    stats.length
      ? el("span", { class: "history-item-stats", text: stats.join(" · ") })
      : null,
  );
  row.addEventListener("click", () => openStoredAnalysis(item.id, row));
  return row;
}

async function loadHistory() {
  const apiKey = requireApiKey();
  if (!apiKey) return;
  dom.historyStatus.textContent = "Cargando historial…";
  try {
    const response = await fetch(`${API_BASE}/history?limit=20`, {
      credentials: "omit",
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (response.status === 401) {
      handleUnauthorized();
      return;
    }
    if (!response.ok) {
      dom.historyStatus.textContent = "No se pudo cargar el historial. Volvé a intentar en un momento.";
      return;
    }
    const payload = await response.json();
    const analyses = Array.isArray(payload?.analyses) ? payload.analyses : [];
    dom.historyList.replaceChildren(...analyses.map(historyRow));
    dom.historyStatus.textContent = analyses.length
      ? ""
      : "Todavía no hay análisis guardados.";
  } catch {
    dom.historyStatus.textContent = "No se pudo cargar el historial. Volvé a intentar en un momento.";
  }
}

let openingAnalysis = null;

async function openStoredAnalysis(analysisId, button) {
  if (openingAnalysis) return;
  openingAnalysis = analysisId;
  button?.classList.add("is-busy");
  const apiKey = requireApiKey();
  if (!apiKey) {
    openingAnalysis = null;
    button?.classList.remove("is-busy");
    return;
  }
  try {
    const response = await fetch(`${API_BASE}/analyses/${analysisId}`, {
      credentials: "omit",
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (response.status === 404) {
      dom.historyStatus.textContent = "Ese análisis ya no existe en el servidor.";
      return;
    }
    if (response.status === 401) {
      handleUnauthorized();
      return;
    }
    if (!response.ok) {
      dom.historyStatus.textContent = `No se pudo abrir el análisis (estado ${response.status}).`;
      return;
    }
    const payload = await response.json();
    if (!payload || typeof payload !== "object") {
      dom.historyStatus.textContent = "El análisis guardado no tiene el formato esperado.";
      return;
    }
    dom.historyStatus.textContent = "";
    renderResults(payload);
    dom.resultsStatus.textContent = "Análisis guardado cargado.";
    revealResults();
  } catch {
    dom.historyStatus.textContent = "No se pudo abrir el análisis guardado. Volvé a intentar.";
  } finally {
    openingAnalysis = null;
    button?.classList.remove("is-busy");
  }
}

function init() {
  const logoutButton = document.querySelector("#logout-button");
  if (logoutButton) {
    logoutButton.addEventListener("click", () => {
      clearStoredKey();
      window.location.replace("login.html");
    });
  }

  // No usable key (missing or blocked storage): log in before anything else.
  if (!requireApiKey()) return;

  try {
    // The API now uses a fixed server-side MPG; clean up the legacy key.
    window.localStorage.removeItem("trip-agent:mpg");
  } catch {
    // Ignore unavailable storage.
  }
  setLocationStatus("Sin ubicación.");
  bindEvents();
  loadHistory();
}

init();

