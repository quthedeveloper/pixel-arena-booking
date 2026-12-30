import { describe, expect, it } from "vitest";
import {
  generateBookingCode,
  priceBooking,
  rangesOverlap,
  slotError,
} from "./booking";

describe("priceBooking", () => {
  it("charges pricePerHour × hours with no discount under 3 hours", () => {
    const pricing = priceBooking(40, 2);
    expect(pricing.stationCost).toBe(80);
    expect(pricing.discount).toBe(0);
    expect(pricing.total).toBe(80);
  });

  it("applies 10% off the station cost at 3+ hours", () => {
    const pricing = priceBooking(40, 3);
    expect(pricing.stationCost).toBe(120);
    expect(pricing.discount).toBe(12);
    expect(pricing.total).toBe(108);
  });

  it("prices add-ons from the server catalogue, not the client", () => {
    const pricing = priceBooking(40, 1, [
      { key: "extra-controller", quantity: 1 },
      { key: "drink", quantity: 2 },
    ]);
    expect(pricing.addOnsTotal).toBe(15 + 20);
    expect(pricing.total).toBe(40 + 35);
  });

  it("rejects unknown add-ons", () => {
    expect(() => priceBooking(40, 1, [{ key: "free-money", quantity: 1 }])).toThrow();
  });
});

describe("rangesOverlap", () => {
  const at = (hour: number) => new Date(2026, 11, 30, hour, 0);

  it("detects overlapping ranges", () => {
    expect(rangesOverlap(at(10), at(12), at(11), at(13))).toBe(true);
    expect(rangesOverlap(at(11), at(13), at(10), at(12))).toBe(true);
    expect(rangesOverlap(at(10), at(14), at(11), at(12))).toBe(true);
  });

  it("allows back-to-back bookings that only touch at the edges", () => {
    expect(rangesOverlap(at(10), at(12), at(12), at(14))).toBe(false);
    expect(rangesOverlap(at(12), at(14), at(10), at(12))).toBe(false);
  });
});

describe("slotError", () => {
  const now = new Date(2026, 11, 30, 8, 0); // 08:00, before opening

  it("accepts a valid slot inside opening hours", () => {
    expect(slotError(new Date(2026, 11, 30, 10, 0), 2, now)).toBeNull();
    expect(slotError(new Date(2026, 11, 30, 19, 0), 3, now)).toBeNull(); // ends 22:00
  });

  it("rejects past slots, early starts, late ends and bad durations", () => {
    expect(slotError(new Date(2026, 11, 30, 7, 0), 1, now)).toMatch(/future/);
    expect(slotError(new Date(2026, 11, 31, 8, 0), 1, now)).toMatch(/open/);
    expect(slotError(new Date(2026, 11, 30, 20, 0), 3, now)).toMatch(/end by/);
    expect(slotError(new Date(2026, 11, 30, 10, 0), 0, now)).toMatch(/Duration/);
    expect(slotError(new Date(2026, 11, 30, 10, 0), 7, now)).toMatch(/Duration/);
  });
});

describe("generateBookingCode", () => {
  it("produces PA-XXXXX codes without confusing characters", () => {
    for (let i = 0; i < 50; i += 1) {
      expect(generateBookingCode()).toMatch(/^PA-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/);
    }
  });
});
