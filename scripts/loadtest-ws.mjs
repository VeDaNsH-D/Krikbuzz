/**
 * Standalone 50-client WebSocket fan-out & latency test.
 * Usage:
 *   node scripts/loadtest-ws.mjs --url ws://localhost:4000 --matchId demo --clients 50 --waitMs 10000
 */
import WebSocket from "ws";

function parseArg(name, fallback) {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return fallback;
}

const baseUrl = parseArg("url", "ws://localhost:4000").replace(/\/$/, "");
const matchId = parseArg("matchId", "demo");
const clientCount = Number.parseInt(parseArg("clients", "50"), 10);
const waitMs = Number.parseInt(parseArg("waitMs", "10000"), 10);

console.log(
  `Connecting ${clientCount} clients to ${baseUrl}/ws?matchId=${matchId}&since=0 ...`
);

const firstArrivalBySeq = new Map();
const arrivalSpreads = new Map();
const sockets = [];
let opened = 0;

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

await new Promise((resolve) => {
  const start = Date.now();
  for (let i = 0; i < clientCount; i += 1) {
    const ws = new WebSocket(`${baseUrl}/ws?matchId=${encodeURIComponent(matchId)}&since=0`);
    let replayed = false;

    ws.on("open", () => {
      opened += 1;
      if (opened === clientCount) {
        console.log(`All ${opened} clients connected in ${Date.now() - start}ms. Waiting ${waitMs}ms for live balls...`);
      }
    });

    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === "replay_complete") {
          replayed = true;
          return;
        }
        if (msg.type === "ball" && replayed && typeof msg.seq === "number") {
          const now = Date.now();
          if (!firstArrivalBySeq.has(msg.seq)) {
            firstArrivalBySeq.set(msg.seq, now);
            arrivalSpreads.set(msg.seq, [0]);
          } else {
            arrivalSpreads.get(msg.seq).push(now - firstArrivalBySeq.get(msg.seq));
          }
        }
      } catch {
        // ignore
      }
    });

    sockets.push(ws);
  }

  setTimeout(resolve, waitMs);
});

for (const ws of sockets) {
  ws.close();
}

const seqs = Array.from(arrivalSpreads.keys()).sort((a, b) => a - b);
if (seqs.length === 0) {
  console.log("No live balls received during the test window. Is the simulator running?");
  process.exit(1);
}

let allWithinSla = true;
for (const seq of seqs) {
  const deltas = arrivalSpreads.get(seq).sort((a, b) => a - b);
  const max = deltas[deltas.length - 1];
  const p95 = percentile(deltas, 95);
  const pass = deltas.length === clientCount && max < 1000;
  if (!pass) allWithinSla = false;
  console.log(
    `seq=${seq} | delivered=${deltas.length}/${clientCount} | p95=${p95}ms | maxSpread=${max}ms | ${pass ? "PASS" : "FAIL"}`
  );
}

console.log(allWithinSla ? "\nSLA PASSED: all clients received every ball within 1s." : "\nSLA FAILED: see rows above.");
process.exit(allWithinSla ? 0 : 1);
