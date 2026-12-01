import { AUTH_STORAGE_KEY } from "./config.js";
import "./pwa.js";

const form = document.querySelector("#login-form");
const secretInput = document.querySelector("#secret");
const toggleButton = document.querySelector("#toggle-secret");

function storedKey() {
  try {
    return window.localStorage.getItem(AUTH_STORAGE_KEY);
  } catch {
    return null;
  }
}

// A key is already stored: no need to show the login page.
if (storedKey()) {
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
      // Storage can be unavailable in private mode; the key is still sent.
    }
    window.location.replace("index.html");
  });
  secretInput.focus();
}
