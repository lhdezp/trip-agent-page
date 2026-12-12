import { AUTH_STORAGE_KEY } from "./config.js";
import "./pwa.js";

const form = document.querySelector("#login-form");
const secretInput = document.querySelector("#secret");
const toggleButton = document.querySelector("#toggle-secret");
const errorBox = document.querySelector("#login-error");
const helpText = document.querySelector("#login-help");
const passwordField = document.querySelector(".password-field");
const secretLabel = document.querySelector('label[for="secret"]');
const submitButton = form?.querySelector('button[type="submit"]');
const retryLink = document.querySelector("#retry-link");

const REASON_MESSAGES = {
  missing: "Ingresá tu clave de acceso para continuar.",
  invalid: "La clave guardada no fue aceptada por la API. Volvé a ingresarla.",
  storage:
    "Este navegador bloquea el almacenamiento local, así que la clave no se puede guardar. Salí del modo privado o usá otro navegador.",
};

const reason = new URLSearchParams(window.location.search).get("reason");
const reasonMessage = REASON_MESSAGES[reason] || "";

function storedKey() {
  try {
    return window.localStorage.getItem(AUTH_STORAGE_KEY);
  } catch {
    return null;
  }
}

function clearStoredKey() {
  try {
    window.localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Storage can be unavailable in private mode.
  }
}

// A rejected key must not skip the form.
if (reason === "invalid" || reason === "storage") {
  clearStoredKey();
}

if (reasonMessage && errorBox) {
  errorBox.textContent = reasonMessage;
  errorBox.hidden = false;
}

// The browser cannot persist the key: entering it would loop back here.
if (reason === "storage") {
  if (secretLabel) secretLabel.hidden = true;
  if (passwordField) passwordField.hidden = true;
  if (submitButton) submitButton.hidden = true;
  if (helpText) helpText.hidden = true;
  // Escape hatch if the storage warning was a false positive.
  if (retryLink) retryLink.hidden = false;
}

// A key is already stored: no need to show the login page.
if (!reasonMessage && storedKey()) {
  window.location.replace("index.html");
}

if (toggleButton && secretInput) {
  toggleButton.addEventListener("click", () => {
    const showing = secretInput.type === "text";
    secretInput.type = showing ? "password" : "text";
    toggleButton.textContent = showing ? "Mostrar" : "Ocultar";
    toggleButton.setAttribute("aria-pressed", showing ? "false" : "true");
    secretInput.focus();
  });
}

if (form && secretInput) {
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const secret = secretInput.value.trim();
    if (!secret) {
      secretInput.focus();
      return;
    }
    try {
      window.localStorage.setItem(AUTH_STORAGE_KEY, secret);
    } catch {
      // Persisting failed: redirecting would bounce back here with no key.
      if (errorBox) {
        errorBox.textContent = REASON_MESSAGES.storage;
        errorBox.hidden = false;
      }
      return;
    }
    window.location.replace("index.html");
  });
  secretInput.focus();
}
