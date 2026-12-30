export type UserRole = "customer" | "admin";

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
}

export type StationCategory = "ps5" | "xbox" | "pc" | "vr" | "racing";

export interface Station {
  _id: string;
  name: string;
  category: StationCategory;
  description: string;
  pricePerHour: number;
  maxPlayers: number;
  imageUrl: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AddOn {
  key: string;
  name: string;
  price: number;
}

export type BookingStatus =
  | "confirmed"
  | "in_session"
  | "completed"
  | "cancelled"
  | "no_show";

export type PaymentMethod = "pay_at_desk" | "mobile_money";
export type PaymentStatus = "pending" | "paid" | "refunded";

export interface BookingAddOn extends AddOn {
  quantity: number;
  lineTotal: number;
}

export interface StationRef {
  _id: string;
  name: string;
  category: StationCategory;
  pricePerHour: number;
}

export interface BookingUserRef {
  _id: string;
  name: string;
  email: string;
  phone?: string | null;
}

export interface Booking {
  _id: string;
  code: string;
  user: BookingUserRef | string;
  station: StationRef | string;
  startAt: string;
  endAt: string;
  durationHours: number;
  players: number;
  addOns: BookingAddOn[];
  stationCost: number;
  addOnsTotal: number;
  discount: number;
  total: number;
  status: BookingStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BookedRange {
  startAt: string;
  endAt: string;
  status: BookingStatus;
}

export interface Availability {
  stationId: string;
  date: string;
  booked: BookedRange[];
}
