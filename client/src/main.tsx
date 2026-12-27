import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    if (import.meta.env.PROD) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // ignore SW registration failure in restricted environments
      });
    } else {
      // Unregister stale SWs in local dev so UI updates always appear immediately
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .then(() => caches?.keys?.())
        .then((keys) =>
          keys ? Promise.all(keys.filter((k) => k.startsWith("krikbuzz-")).map((k) => caches.delete(k))) : undefined
        )
        .catch(() => {});
    }
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
