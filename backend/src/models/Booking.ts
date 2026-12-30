import { Schema, model, type InferSchemaType } from "mongoose";

export const BOOKING_STATUSES = [
  "confirmed",
  "in_session",
  "completed",
  "cancelled",
  "no_show",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** Statuses that block a station's time slot. */
export const BLOCKING_STATUSES: BookingStatus[] = ["confirmed", "in_session"];

export const PAYMENT_METHODS = ["pay_at_desk", "mobile_money"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const bookingAddOnSchema = new Schema(
  {
    key: { type: String, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 10 },
    lineTotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const bookingSchema = new Schema(
  {
    code: { type: String, required: true, unique: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    station: { type: Schema.Types.ObjectId, ref: "Station", required: true, index: true },
    startAt: { type: Date, required: true, index: true },
    endAt: { type: Date, required: true },
    durationHours: { type: Number, required: true, min: 1, max: 6 },
    players: { type: Number, required: true, min: 1, max: 8 },
    addOns: { type: [bookingAddOnSchema], default: [] },
    // All money values are GH₵, calculated on the server at booking time and
    // stored as a snapshot so later price changes never rewrite history.
    stationCost: { type: Number, required: true, min: 0 },
    addOnsTotal: { type: Number, required: true, min: 0, default: 0 },
    discount: { type: Number, required: true, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: "confirmed",
      index: true,
    },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, default: "pay_at_desk" },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "refunded"],
      default: "pending",
    },
  },
  { timestamps: true },
);

// Fast overlap lookups: same station, blocking status, overlapping range.
bookingSchema.index({ station: 1, status: 1, startAt: 1, endAt: 1 });

export type Booking = InferSchemaType<typeof bookingSchema>;
export const BookingModel = model("Booking", bookingSchema);
