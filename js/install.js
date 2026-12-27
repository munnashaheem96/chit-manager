(function () {
  const dialog = document.getElementById("install-dialog");
  const installButton = document.getElementById("install-button");
  const closeButton = document.getElementById("install-close");
  const iosHelp = document.getElementById("ios-install-help");
  let deferredPrompt = null;

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(console.error));
  }

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event;
  });

  function isIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  }

  function isStandalone() {
    return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
  }

  window.addEventListener("load", () => {
    if (isStandalone()) return;
    window.setTimeout(() => {
      if (isIOS()) iosHelp.hidden = false;
      if (typeof dialog.showModal === "function") dialog.showModal();
      else dialog.setAttribute("open", "");
    }, 800);
  });

  installButton.addEventListener("click", async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      dialog.close();
      return;
    }
    if (isIOS()) {
      iosHelp.hidden = false;
      return;
    }
    document.getElementById("install-description").textContent =
      "Use your browser menu and choose Install app or Add to Home screen.";
  });

  closeButton.addEventListener("click", () => dialog.close());
})();
