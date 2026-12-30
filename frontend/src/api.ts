import type {
  AddOn,
  Availability,
  Booking,
  BookingStatus,
  PaymentMethod,
  Station,
  User,
} from "./types";

const API_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:5000").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(0, "Could not reach the Pixel Arena server. Check that the backend is running.");
  }

  const data = (await response.json().catch(() => null)) as
    | { error?: { message?: string } }
    | null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data?.error?.message ?? "Something went wrong. Please try again.",
    );
  }
  return data as T;
}

export const api = {
  register(body: {
    name: string;
    email: string;
    phone?: string;
    password: string;
    confirmPassword: string;
  }) {
    return request<{ user: User; message: string }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  login(body: { email: string; password: string }) {
    return request<{ user: User; message: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  logout() {
    return request<{ message: string }>("/api/auth/logout", { method: "POST" });
  },

  me() {
    return request<{ user: User }>("/api/auth/me");
  },

  stations(includeInactive = false) {
    const query = includeInactive ? "?includeInactive=true" : "";
    return request<{ stations: Station[] }>(`/api/stations${query}`);
  },

  availability(stationId: string, date: string) {
    return request<Availability>(
      `/api/stations/${stationId}/availability?date=${encodeURIComponent(date)}`,
    );
  },

  updateStation(stationId: string, body: Partial<Pick<Station, "isActive">>) {
    return request<{ station: Station; message: string }>(`/api/stations/${stationId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  },

  addOns() {
    return request<{ addOns: AddOn[] }>("/api/bookings/addons");
  },

  createBooking(body: {
    stationId: string;
    startAt: string;
    durationHours: number;
    players: number;
    addOns: { key: string; quantity: number }[];
    paymentMethod: PaymentMethod;
  }) {
    return request<{ booking: Booking; message: string }>("/api/bookings", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  myBookings() {
    return request<{ bookings: Booking[] }>("/api/bookings/mine");
  },

  cancelBooking(bookingId: string) {
    return request<{ booking: Booking; message: string }>(
      `/api/bookings/${bookingId}/cancel`,
      { method: "PATCH" },
    );
  },

  adminBookings(date: string) {
    return request<{ bookings: Booking[] }>(
      `/api/bookings?date=${encodeURIComponent(date)}`,
    );
  },

  updateBookingStatus(bookingId: string, status: BookingStatus) {
    return request<{ booking: Booking; message: string }>(
      `/api/bookings/${bookingId}/status`,
      { method: "PATCH", body: JSON.stringify({ status }) },
    );
  },
};
