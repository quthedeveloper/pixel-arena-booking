import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { clientOrigins } from "./config/env";
import { errorHandler, notFound } from "./middleware/error";
import authRoutes from "./routes/auth";
import bookingRoutes from "./routes/bookings";
import stationRoutes from "./routes/stations";

export function createApp() {
  const app = express();

  // Render (and most hosts) sit behind one proxy; without this the rate
  // limiter sees the proxy IP for every visitor instead of the real one.
  app.set("trust proxy", 1);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Non-browser requests (health checks, curl) send no Origin.
        // Disallowed origins simply get no CORS headers; the browser blocks.
        callback(null, !origin || clientOrigins.includes(origin));
      },
      credentials: true, // allow the auth cookie from the frontend origin
    }),
  );
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: "pixel-arena-backend" });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/stations", stationRoutes);
  app.use("/api/bookings", bookingRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
