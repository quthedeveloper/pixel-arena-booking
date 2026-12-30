import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler, notFound } from "./middleware/error";
import authRoutes from "./routes/auth";
import bookingRoutes from "./routes/bookings";
import stationRoutes from "./routes/stations";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_URL,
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
