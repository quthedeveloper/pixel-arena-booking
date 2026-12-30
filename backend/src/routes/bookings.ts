import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../middleware/auth";
import {
  BLOCKING_STATUSES,
  BOOKING_STATUSES,
  BookingModel,
  PAYMENT_METHODS,
  type BookingStatus,
} from "../models/Booking";
import { StationModel } from "../models/Station";
import {
  ADD_ONS,
  bookingEnd,
  generateBookingCode,
  priceBooking,
  slotError,
} from "../utils/booking";
import { ApiError, asyncHandler } from "../utils/http";

const router = Router();

const createBookingSchema = z.object({
  stationId: z.string().min(1, "Please choose a station"),
  startAt: z.string().datetime({ message: "Please choose a date and time" }),
  durationHours: z.number().int().min(1).max(6),
  players: z.number().int().min(1).max(8),
  addOns: z
    .array(
      z.object({
        key: z.string().min(1),
        quantity: z.number().int().min(1).max(10),
      }),
    )
    .max(10)
    .optional()
    .default([]),
  paymentMethod: z.enum(PAYMENT_METHODS).optional().default("pay_at_desk"),
});

/** GET /api/bookings/addons — server-priced add-on catalogue. */
router.get("/addons", (_req, res) => {
  res.json({ addOns: ADD_ONS });
});

/**
 * POST /api/bookings — signed-in customers only.
 * The server checks the slot, prevents double-booking, and calculates the
 * price. Totals sent by the client are never trusted.
 */
router.post(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = createBookingSchema.parse(req.body);

    const station = await StationModel.findById(body.stationId).lean();
    if (!station) throw new ApiError(404, "Station not found");
    if (!station.isActive) {
      throw new ApiError(409, "This station is currently offline");
    }
    if (body.players > station.maxPlayers) {
      throw new ApiError(
        400,
        `${station.name} takes up to ${station.maxPlayers} player${station.maxPlayers === 1 ? "" : "s"}`,
      );
    }

    const startAt = new Date(body.startAt);
    const endAt = bookingEnd(startAt, body.durationHours);
    const invalidSlot = slotError(startAt, body.durationHours);
    if (invalidSlot) throw new ApiError(400, invalidSlot);

    // Double-booking guard: any blocking booking for this station whose
    // range overlaps the requested range rejects the request.
    const clash = await BookingModel.findOne({
      station: station._id,
      status: { $in: BLOCKING_STATUSES },
      startAt: { $lt: endAt },
      endAt: { $gt: startAt },
    }).lean();
    if (clash) {
      throw new ApiError(409, "That time slot is already booked for this station");
    }

    let pricing;
    try {
      pricing = priceBooking(station.pricePerHour, body.durationHours, body.addOns);
    } catch {
      throw new ApiError(400, "One of the selected add-ons is not available");
    }

    // Booking codes are unique in MongoDB; retry a few times on a clash.
    let booking = null;
    for (let attempt = 0; attempt < 5 && !booking; attempt += 1) {
      try {
        booking = await BookingModel.create({
          code: generateBookingCode(),
          user: req.user!.id,
          station: station._id,
          startAt,
          endAt,
          durationHours: body.durationHours,
          players: body.players,
          addOns: pricing.addOns,
          stationCost: pricing.stationCost,
          addOnsTotal: pricing.addOnsTotal,
          discount: pricing.discount,
          total: pricing.total,
          paymentMethod: body.paymentMethod,
        });
      } catch (err) {
        if ((err as { code?: number }).code !== 11000) throw err;
      }
    }
    if (!booking) throw new ApiError(500, "Could not create booking. Please try again");

    const populated = await booking.populate([
      { path: "station", select: "name category pricePerHour" },
      { path: "user", select: "name email phone" },
    ]);
    res.status(201).json({
      booking: populated,
      message: `Booking confirmed. Your code is ${booking.code}`,
    });
  }),
);

/** GET /api/bookings/mine — the signed-in customer's bookings, newest first. */
router.get(
  "/mine",
  requireAuth,
  asyncHandler(async (req, res) => {
    const bookings = await BookingModel.find({ user: req.user!.id })
      .populate("station", "name category pricePerHour")
      .sort({ startAt: -1 })
      .lean();
    res.json({ bookings });
  }),
);

/** PATCH /api/bookings/:id/cancel — owner or admin, before the session starts. */
router.patch(
  "/:id/cancel",
  requireAuth,
  asyncHandler(async (req, res) => {
    const booking = await BookingModel.findById(req.params.id);
    if (!booking) throw new ApiError(404, "Booking not found");

    const isOwner = String(booking.user) === req.user!.id;
    if (!isOwner && req.user!.role !== "admin") {
      throw new ApiError(403, "You can only cancel your own bookings");
    }
    if (booking.status !== "confirmed") {
      throw new ApiError(409, `A ${booking.status.replace("_", " ")} booking cannot be cancelled`);
    }
    if (booking.startAt.getTime() <= Date.now()) {
      throw new ApiError(409, "This booking has already started");
    }

    booking.status = "cancelled";
    await booking.save();
    res.json({ booking, message: "Booking cancelled" });
  }),
);

/** GET /api/bookings — admin schedule. Optional ?date=YYYY-MM-DD and ?status= */
router.get(
  "/",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const query = z
      .object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
        status: z.enum(BOOKING_STATUSES).optional(),
      })
      .parse(req.query);

    const filter: Record<string, unknown> = {};
    if (query.status) filter.status = query.status;
    if (query.date) {
      const dayStart = new Date(`${query.date}T00:00:00`);
      filter.startAt = {
        $gte: dayStart,
        $lt: new Date(dayStart.getTime() + 24 * 60 * 60 * 1000),
      };
    }

    const bookings = await BookingModel.find(filter)
      .populate("station", "name category pricePerHour")
      .populate("user", "name email phone")
      .sort({ startAt: 1 })
      .lean();
    res.json({ bookings });
  }),
);

// Allowed admin status transitions. Anything else is rejected so the
// schedule can never end up in an impossible state.
const TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  confirmed: ["in_session", "cancelled", "no_show"],
  in_session: ["completed"],
  completed: [],
  cancelled: [],
  no_show: [],
};

const STATUS_MESSAGES: Partial<Record<BookingStatus, string>> = {
  in_session: "Checked in. Session started",
  completed: "Session completed",
  cancelled: "Booking cancelled",
  no_show: "Marked as no-show",
};

/** PATCH /api/bookings/:id/status — admin check-in / complete / no-show. */
router.patch(
  "/:id/status",
  requireAuth,
  requireRole("admin"),
  asyncHandler(async (req, res) => {
    const { status } = z
      .object({ status: z.enum(BOOKING_STATUSES) })
      .parse(req.body);

    const booking = await BookingModel.findById(req.params.id);
    if (!booking) throw new ApiError(404, "Booking not found");

    if (!TRANSITIONS[booking.status as BookingStatus].includes(status)) {
      throw new ApiError(
        409,
        `Cannot move a ${booking.status.replace("_", " ")} booking to ${status.replace("_", " ")}`,
      );
    }

    booking.status = status;
    if (status === "in_session" && booking.paymentMethod === "pay_at_desk") {
      booking.paymentStatus = "paid";
    }
    await booking.save();

    const populated = await booking.populate([
      { path: "station", select: "name category pricePerHour" },
      { path: "user", select: "name email phone" },
    ]);
    res.json({ booking: populated, message: STATUS_MESSAGES[status] ?? "Booking updated" });
  }),
);

export default router;
