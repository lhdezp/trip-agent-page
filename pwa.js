// PWA wiring: service worker registration and an explicit install entry point.
// Android/Chromium expose beforeinstallprompt; iOS only supports a manual
// Share -> "Add to Home Screen" flow, so there we show instructions instead.

let deferredPrompt = null;

function installButton() {
  return document.querySelector("#install-button");
}

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.navigator.standalone === true
  );
}

function isIos() {
  const ua = window.navigator.userAgent || "";
  const iPadOS =
    window.navigator.platform === "MacIntel" &&
    window.navigator.maxTouchPoints > 1;
  return /iP(hone|ad|od)/.test(ua) || iPadOS;
}

function isIosSafari() {
  const ua = window.navigator.userAgent || "";
  return isIos() && !/(CriOS|FxiOS|EdgiOS|OPiOS)/.test(ua);
}

function revealInstallButton() {
  const button = installButton();
  if (button && !isStandalone()) button.hidden = false;
}

function hideInstallButton() {
  const button = installButton();
  if (button) button.hidden = true;
}

function showInstructions(title, steps) {
  const previous = document.querySelector(".install-backdrop");
  if (previous) previous.remove();

  const backdrop = document.createElement("div");
  backdrop.className = "install-backdrop";
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) backdrop.remove();
  });

  const dialog = document.createElement("div");
  dialog.className = "install-dialog";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-labelledby", "install-dialog-title");

  const heading = document.createElement("h2");
  heading.id = "install-dialog-title";
  heading.className = "install-dialog-title";
  heading.textContent = title;

  const list = document.createElement("ol");
  list.className = "install-steps";
  for (const step of steps) {
    const item = document.createElement("li");
    item.textContent = step;
    list.append(item);
  }

  const close = document.createElement("button");
  close.type = "button";
  close.className = "button button-primary button-block";
  close.textContent = "Entendido";
  close.addEventListener("click", () => backdrop.remove());

  dialog.append(heading, list, close);
  backdrop.append(dialog);
  document.body.append(backdrop);
  close.focus();
}

function showIosInstructions() {
  if (!isIosSafari()) {
    showInstructions("Instalá desde Safari", [
      "Este navegador no puede instalar apps web en iPhone o iPad.",
      "Abrí esta página en Safari y tocá el botón Compartir → «Agregar a pantalla de inicio».",
    ]);
    return;
  }
  showInstructions("Instalar en iPhone o iPad", [
    "Tocá el botón Compartir (el cuadrado con la flecha hacia arriba) en la barra de Safari.",
    "Elegí «Agregar a pantalla de inicio».",
    "Tocá «Agregar» para confirmar.",
  ]);
}

function showGenericInstructions() {
  showInstructions("Instalar la app", [
    "Abrí el menú del navegador (⋮ o el ícono de compartir).",
    "Elegí «Instalar app» o «Agregar a pantalla de inicio».",
  ]);
}

async function handleInstallClick() {
  if (deferredPrompt) {
    const prompt = deferredPrompt;
    deferredPrompt = null;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch {
      // A prompt can only be used once; ignore reuse failures.
    }
    hideInstallButton();
    return;
  }
  if (isIos()) {
    showIosInstructions();
    return;
  }
  showGenericInstructions();
}

const installButtonNode = installButton();
if (installButtonNode) {
  installButtonNode.addEventListener("click", handleInstallClick);
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredPrompt = event;
  revealInstallButton();
});

window.addEventListener("appinstalled", () => {
  deferredPrompt = null;
  hideInstallButton();
});

if (isIos() && !isStandalone()) revealInstallButton();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // A failed registration only degrades installability; the app keeps working.
    });
  });
}
