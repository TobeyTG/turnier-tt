declare global {
  interface Window {
    /** Set by index.html when the main window opens, not when it reloads. */
    logoShown?: Promise<void>;
  }
}

/** The logo of index.html fades out, then the app fades in. */
export async function revealApp() {
  const loading = document.getElementById("loading");
  const logo = loading?.querySelector("svg");
  if (window.logoShown && loading && logo) {
    await window.logoShown;
    loading.style.pointerEvents = "none";
    await logo.animate({ opacity: 0 }, { duration: 200, easing: "ease-in", fill: "forwards" }).finished;
    await loading.animate({ opacity: 0 }, { duration: 350, easing: "ease-out", fill: "forwards" }).finished;
  }
  loading?.remove();
}
