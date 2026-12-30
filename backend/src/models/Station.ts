import { Schema, model, type InferSchemaType } from "mongoose";

export const STATION_CATEGORIES = ["ps5", "xbox", "pc", "vr", "racing"] as const;
export type StationCategory = (typeof STATION_CATEGORIES)[number];

const stationSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, enum: STATION_CATEGORIES, required: true, index: true },
    description: { type: String, trim: true, maxlength: 300, default: "" },
    pricePerHour: { type: Number, required: true, min: 0 }, // GH₵
    maxPlayers: { type: Number, required: true, min: 1, max: 8, default: 2 },
    imageUrl: { type: String, trim: true, default: "" },
    // Admin can take a station offline (maintenance) without deleting it.
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export type Station = InferSchemaType<typeof stationSchema>;
export const StationModel = model("Station", stationSchema);
