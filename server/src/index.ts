import { config as dotenvConfig } from "dotenv";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = dirname(fileURLToPath(import.meta.url));
dotenvConfig({ path: join(__dirname, "..", "..", ".env") });

import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { serve } from "@hono/node-server";

import { authApi } from "./routes-auth.js";
import { authContext } from "./auth.js";
import { creatorsApi } from "./routes-creators.js";
import { campaignsApi } from "./routes-campaigns.js";
import { contractsApi } from "./routes-contracts.js";
import { settlementsApi } from "./routes-settlements.js";

const PORT = Number(process.env.PORT ?? 4000);

const app = new Hono();
app.use("*", logger());
app.use(
  "*",
  cors({
    origin: ["http://localhost:5173", "http://localhost:5174", "http://localhost:5175"],
    credentials: true,
  }),
);

// Liveness — outside /api so health checks never get rate-limited or auth-gated
app.get("/healthz", (c) => c.json({ status: "ok" }));
app.get("/readyz", (c) => c.json({ status: "ok" }));

// Public auth endpoints (no auth required to register/login)
app.route("/", authApi);

// All /api/* endpoints get the auth context resolver:
// - Bearer token → real user + their org
// - No token    → demo-mcn fallback (so the "看 Demo" CTA works)
app.use("/api/*", authContext);
app.route("/api", creatorsApi);
app.route("/api", campaignsApi);
app.route("/api", contractsApi);
app.route("/api", settlementsApi);

app.notFound((c) => c.json({ error: "not_found", path: c.req.path }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "internal_error", message: err.message }, 500);
});

serve({ fetch: app.fetch, port: PORT }, (info) => {
  console.log(`Server running on http://localhost:${info.port}`);
});

export default app;
