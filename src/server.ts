import "dotenv/config";
import express from "express";
import cookie_parser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { config } from "./config/env.js";

import { error_handler, not_found_handler } from "./middleware/error.js";
import auth_routes from "./routes/auth_routes.js";
import admin_routes from "./routes/admin_routes.js";
import public_routes from "./routes/public_routes.js";
import connectMongo from "./db/index.js";

const app = express();
app.set("trust proxy", 1); // trust first proxy
app.use(helmet());
app.use(cors({ origin: config.frontend_url, credentials: true }));
app.use(express.json({ limit: "5mb" }));
app.use(cookie_parser());
app.use(morgan("dev"));

app.get("/", (_req, res) => {
  res.send("Lant imports api is running");
});
app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/admin/auth", auth_routes);
app.use("/api/admin", admin_routes);
app.use("/api/public", public_routes);
app.use(not_found_handler);
app.use(error_handler);

async function start_server(): Promise<void> {
  try {
    await connectMongo();
    app.listen(config.port, () =>
      console.log(`Lant backend listening on port ${config.port}`),
    );
  } catch (error: unknown) {
    console.error(
      "Could not connect to MongoDB",
      error instanceof Error ? error.name : "UnknownError",
    );
    process.exit(1);
  }
}

await start_server();
