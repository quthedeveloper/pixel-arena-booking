/**
 * Pure booking domain logic — no database access, so it is unit-testable.
 * The routes use these helpers; the server always recalculates prices and
 * never trusts totals sent by the client.
 */

export const OPENING_HOUR = 9; // 09:00
export const CLOSING_HOUR = 22; // 22:00
export const MIN_DURATION_HOURS = 1;
export const MAX_DURATION_HOURS = 6;
export const LONG_BOOKING_DISCOUNT = 0.1; // 10% off station cost at 3+ hours

export interface AddOn {
  key: string;
  name: string;
  price: number; // GH₵
}

/** Server-side add-on catalogue. Clients send keys + quantities, never prices. */
export const ADD_ONS: AddOn[] = [
  { key: "extra-controller", name: "Extra controller", price: 15 },
  { key: "snack-pack", name: "Snack pack", price: 20 },
  { key: "drink", name: "Drink", price: 10 },
];

export interface PricedAddOn extends AddOn {
  quantity: number;
  lineTotal: number;
}

export interface PriceBreakdown {
  stationCost: number;
  addOns: PricedAddOn[];
  addOnsTotal: number;
  discount: number;
  total: number;
}

export function priceBooking(
  pricePerHour: number,
  durationHours: number,
  requestedAddOns: { key: string; quantity: number }[] = [],
): PriceBreakdown {
  const stationCost = pricePerHour * durationHours;

  const addOns: PricedAddOn[] = requestedAddOns.map((requested) => {
    const catalogueItem = ADD_ONS.find((item) => item.key === requested.key);
    if (!catalogueItem) {
      throw new Error(`Unknown add-on: ${requested.key}`);
    }
    return {
      ...catalogueItem,
      quantity: requested.quantity,
      lineTotal: catalogueItem.price * requested.quantity,
    };
  });

  const addOnsTotal = addOns.reduce((sum, item) => sum + item.lineTotal, 0);
  const discount =
    durationHours >= 3 ? Math.round(stationCost * LONG_BOOKING_DISCOUNT) : 0;

  return {
    stationCost,
    addOns,
    addOnsTotal,
    discount,
    total: stationCost + addOnsTotal - discount,
  };
}

/** True when [aStart, aEnd) overlaps [bStart, bEnd). Touching edges do not overlap. */
export function rangesOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function bookingEnd(start: Date, durationHours: number): Date {
  return new Date(start.getTime() + durationHours * 60 * 60 * 1000);
}

/** Validate a requested slot against opening hours. Returns an error message or null. */
export function slotError(start: Date, durationHours: number, now = new Date()): string | null {
  if (!Number.isInteger(durationHours) || durationHours < MIN_DURATION_HOURS || durationHours > MAX_DURATION_HOURS) {
    return `Duration must be between ${MIN_DURATION_HOURS} and ${MAX_DURATION_HOURS} hours`;
  }
  if (start.getTime() <= now.getTime()) {
    return "Booking start time must be in the future";
  }
  const end = bookingEnd(start, durationHours);
  if (start.getHours() < OPENING_HOUR) {
    return `We open at ${OPENING_HOUR}:00`;
  }
  if (end.getDate() !== start.getDate() || end.getHours() > CLOSING_HOUR || (end.getHours() === CLOSING_HOUR && end.getMinutes() > 0)) {
    return `Bookings must end by ${CLOSING_HOUR}:00`;
  }
  return null;
}

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no easily-confused characters

/** Short desk check-in code, e.g. PA-7K2QX. Uniqueness is enforced in MongoDB. */
export function generateBookingCode(random: () => number = Math.random): string {
  let suffix = "";
  for (let i = 0; i < 5; i += 1) {
    suffix += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  }
  return `PA-${suffix}`;
}
