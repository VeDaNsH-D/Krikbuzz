import { useState } from "react";
import { api } from "../api";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

interface WicketAlertButtonProps {
  matchId: string;
  enabled: boolean;
  onToggleLocal: (enabled: boolean) => void;
}

export function WicketAlertButton({
  matchId,
  enabled,
  onToggleLocal,
}: WicketAlertButtonProps) {
  const [busy, setBusy] = useState(false);

  async function handleClick() {
    if (enabled) {
      onToggleLocal(false);
      return;
    }

    if (!("Notification" in window)) {
      return;
    }

    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        onToggleLocal(false);
        return;
      }

      // If backend has VAPID keys configured, register full Web Push subscription
      const cfg = await api.getPushConfig().catch(() => ({ enabled: false, publicKey: null }));
      if (cfg.enabled && cfg.publicKey && "serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(cfg.publicKey),
        });
        await api.subscribePush(matchId, sub.toJSON());
      }

      onToggleLocal(true);
    } catch {
      onToggleLocal(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className={`btn btn-sm ${enabled ? "btn-primary" : ""}`}
      aria-pressed={enabled}
      aria-label={enabled ? "Disable wicket alerts" : "Enable wicket alerts"}
      title="Wicket notifications"
      disabled={busy}
      onClick={handleClick}
    >
      {enabled ? "Alerts On" : "Alerts"}
    </button>
  );
}
