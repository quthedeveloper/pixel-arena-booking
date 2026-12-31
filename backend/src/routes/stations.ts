import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../middleware/auth";
import { BLOCKING_STATUSES, BookingModel } from "../models/Booking";
import { STATION_CATEGORIES, StationModel } from "../models/Station";
import { ApiError, asyncHandler } from "../utils/http";

const router = Router();

const stationSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.enum(STATION_CATEGORIES),
  description: z.string().trim().max(300).optional(),
  pricePerHour: z.number().min(0),
  maxPlayers: z.number().int().min(1).max(8).optional(),
  imageUrl: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional(),
});

/**
 * GET /api/stations — public list of active stations.
 * ?includeInactive=true also returns offline stations and is admin-only.
 */
router.get(
  "/",
  (req, res, next) => {
    if (req.query.includeInactive !== "true") return next();
    return requireAuth(req, res, (err?: unknown) =>
      err ? next(err) : requireRole("admin")(req, res, next),
    );
  },
  asyncHandler(async (req, res) => {
    const includeInactive = req.query.includeInactive === "true";
    const filter = includeInactive ? {} : { isActive: true };
    const stations = await StationModel.find(filter).sort({ category: 1, name: 1 }).lean();
    res.json({ stations });
  }),
);

/**
 * GET /api/stations/:id/availability?date=YYYY-MM-DD
 * Booked ranges for that day, so the frontend can block out taken slots.
 */
router.get(
  "/:id/availability",
  asyncHandler(async (req, res) => {
    const dateParam = z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD")
      .parse(req.query.date);

    const station = await StationModel.findById(req.params.id).lean();
    if (!station) throw new ApiError(404, "Station not found");

    const dayStart = new Date(`${dateParam}T00:00:00`);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);

    const bookings = await BookingModel.find({
      station: station._id,
      status: { $in: BLOCKING_STATUSES },
      startAt: { $lt: dayEnd },
      endAt: { $gt: dayStart },
    })
      .select("startAt endAt status")
      .sort({ startAt: 1 })
      .lean();

    res.json({
      stationId: String(station._id),
      date: dateParam,
      booked: bookings.map((booking) => ({
        startAt: booking.startAt,
        endAt: booking.endAt,
        status: booking.status,
      })),
    });
  }),
);

/** POST /api/stations — admin only. */
router.post(
  "/",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const body = stationSchema.parse(req.body);
    const station = await StationModel.create(body);
    res.status(201).json({ station, message: "Station created" });
  }),
);

/** PATCH /api/stations/:id — admin only (edit details, toggle online/offline). */
router.patch(
  "/:id",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const body = stationSchema.partial().parse(req.body);
    const station = await StationModel.findByIdAndUpdate(req.params.id, body, {
      new: true,
      runValidators: true,
    }).lean();
    if (!station) throw new ApiError(404, "Station not found");
    res.json({
      station,
      message: station.isActive ? "Station is online" : "Station is offline",
    });
  }),
);

export default router;
