import { useEffect, useState } from "react";

export function App() {
  const [status, setStatus] = useState<"checking" | "ok" | "offline">("checking");

  useEffect(() => {
    let active = true;
    fetch("/api/health")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("unhealthy"))))
      .then((data) => {
        if (active) setStatus(data?.status === "ok" ? "ok" : "offline");
      })
      .catch(() => {
        if (active) setStatus("offline");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main style={{ maxWidth: 480, margin: "0 auto", padding: "3rem 1.25rem" }}>
      <h1 style={{ marginBottom: "0.5rem" }}>Krikbuzz Live</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>
        Live cricket match centre with AI commentary, predictions, and chat.
      </p>
      <div
        style={{
          marginTop: "1.5rem",
          padding: "1rem",
          borderRadius: 12,
          background: "var(--surface)",
          border: "1px solid var(--border)",
        }}
      >
        API status:{" "}
        <strong style={{ color: status === "ok" ? "var(--accent)" : "var(--muted)" }}>
          {status}
        </strong>
      </div>
    </main>
  );
}
