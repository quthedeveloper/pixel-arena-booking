import { useCallback, useEffect, useMemo, useState } from "react";
import { Banknote, CalendarDays, PlayCircle, Search } from "lucide-react";
import { api, ApiError } from "../api";
import { ErrorState, Spinner } from "../components/Feedback";
import { useToast } from "../context/ToastContext";
import type { Booking, BookingStatus, Station } from "../types";
import {
  CATEGORY_LABELS,
  customerEmail,
  customerName,
  formatTime,
  money,
  paymentLabel,
  stationName,
  statusLabel,
  toDateKey,
} from "../utils";

const STATUS_FILTERS: { key: BookingStatus | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "confirmed", label: "Confirmed" },
  { key: "in_session", label: "In session" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
  { key: "no_show", label: "No-show" },
];

export default function Admin() {
  const toast = useToast();
  const [date, setDate] = useState(() => toDateKey(new Date()));
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<BookingStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [{ bookings: bookingData }, { stations: stationData }] = await Promise.all([
        api.adminBookings(date),
        api.stations(true),
      ]);
      setBookings(bookingData);
      setStations(stationData);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load the dashboard.");
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = useMemo(() => {
    const active = bookings.filter(
      (b) => b.status !== "cancelled" && b.status !== "no_show",
    );
    return {
      total: bookings.length,
      inSession: bookings.filter((b) => b.status === "in_session").length,
      revenue: active.reduce((sum, b) => sum + b.total, 0),
      paid: bookings
        .filter((b) => b.paymentStatus === "paid")
        .reduce((sum, b) => sum + b.total, 0),
    };
  }, [bookings]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return bookings.filter((booking) => {
      if (statusFilter !== "all" && booking.status !== statusFilter) return false;
      if (!term) return true;
      return (
        booking.code.toLowerCase().includes(term) ||
        customerName(booking).toLowerCase().includes(term) ||
        customerEmail(booking).toLowerCase().includes(term) ||
        stationName(booking).toLowerCase().includes(term)
      );
    });
  }, [bookings, statusFilter, search]);

  async function changeStatus(booking: Booking, status: BookingStatus) {
    setBusyId(booking._id);
    try {
      const { booking: updated, message } = await api.updateBookingStatus(booking._id, status);
      setBookings((current) =>
        current.map((b) => (b._id === updated._id ? updated : b)),
      );
      toast.success(message);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not update this booking.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleStation(station: Station) {
    setBusyId(station._id);
    try {
      const { station: updated, message } = await api.updateStation(station._id, {
        isActive: !station.isActive,
      });
      setStations((current) =>
        current.map((s) => (s._id === updated._id ? updated : s)),
      );
      toast.success(`${updated.name}: ${message.toLowerCase()}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not update this station.");
    } finally {
      setBusyId(null);
    }
  }

  if (loading && bookings.length === 0 && stations.length === 0) {
    return <Spinner label="Loading admin dashboard…" />;
  }

  return (
    <section className="container section">
      <div className="section-head">
        <h1>Admin dashboard</h1>
        <p>Today&apos;s schedule, check-ins and station control.</p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : (
        <>
          <div className="stats-grid">
            <article className="stat-card">
              <CalendarDays size={20} aria-hidden />
              <strong>{stats.total}</strong>
              <span>Bookings on this day</span>
            </article>
            <article className="stat-card">
              <PlayCircle size={20} aria-hidden />
              <strong>{stats.inSession}</strong>
              <span>Currently in session</span>
            </article>
            <article className="stat-card">
              <Banknote size={20} aria-hidden />
              <strong>{money(stats.revenue)}</strong>
              <span>Booked revenue</span>
            </article>
            <article className="stat-card">
              <Banknote size={20} aria-hidden />
              <strong>{money(stats.paid)}</strong>
              <span>Collected (paid)</span>
            </article>
          </div>

          <div className="admin-toolbar">
            <label className="field field-inline">
              <span>Date</span>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value || toDateKey(new Date()))}
              />
            </label>
            <label className="search-box">
              <Search size={16} aria-hidden />
              <input
                type="search"
                placeholder="Search code, customer or station"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          </div>

          <div className="filter-row" role="tablist" aria-label="Booking status filter">
            {STATUS_FILTERS.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={statusFilter === item.key}
                className={`filter-chip${statusFilter === item.key ? " active" : ""}`}
                onClick={() => setStatusFilter(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <h2 className="step-title">Schedule</h2>
          {visible.length === 0 ? (
            <div className="feedback">
              <p>No bookings match this day and filter.</p>
            </div>
          ) : (
            <div className="booking-list">
              {visible.map((booking) => (
                <article key={booking._id} className="booking-card">
                  <div className="booking-card-main">
                    <div className="booking-card-head">
                      <h3>
                        {formatTime(booking.startAt)} – {formatTime(booking.endAt)} ·{" "}
                        {stationName(booking)}
                      </h3>
                      <span className={`badge badge-${booking.status}`}>
                        {statusLabel(booking.status)}
                      </span>
                    </div>
                    <p>
                      {customerName(booking)}
                      {customerEmail(booking) ? ` · ${customerEmail(booking)}` : ""} ·{" "}
                      {booking.players} {booking.players === 1 ? "player" : "players"}
                    </p>
                    {booking.addOns.length > 0 && (
                      <p className="muted">
                        {booking.addOns
                          .map((addOn) => `${addOn.name} × ${addOn.quantity}`)
                          .join(", ")}
                      </p>
                    )}
                    <p className="muted">{paymentLabel(booking)}</p>
                    <div className="admin-actions">
                      {booking.status === "confirmed" && (
                        <>
                          <button
                            type="button"
                            className="btn btn-primary btn-small"
                            disabled={busyId === booking._id}
                            onClick={() => void changeStatus(booking, "in_session")}
                          >
                            Check in
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-small"
                            disabled={busyId === booking._id}
                            onClick={() => void changeStatus(booking, "no_show")}
                          >
                            No-show
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-small"
                            disabled={busyId === booking._id}
                            onClick={() => void changeStatus(booking, "cancelled")}
                          >
                            Cancel
                          </button>
                        </>
                      )}
                      {booking.status === "in_session" && (
                        <button
                          type="button"
                          className="btn btn-primary btn-small"
                          disabled={busyId === booking._id}
                          onClick={() => void changeStatus(booking, "completed")}
                        >
                          Complete session
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="booking-card-side">
                    <span className="booking-code-small">{booking.code}</span>
                    <strong>{money(booking.total)}</strong>
                  </div>
                </article>
              ))}
            </div>
          )}

          <h2 className="step-title">Stations</h2>
          <div className="station-admin-list">
            {stations.map((station) => (
              <article key={station._id} className="station-admin-row">
                <div>
                  <strong>{station.name}</strong>
                  <span>
                    {CATEGORY_LABELS[station.category]} · {money(station.pricePerHour)}/hr ·
                    up to {station.maxPlayers}
                  </span>
                </div>
                <span className={`badge ${station.isActive ? "badge-lime" : "badge-offline"}`}>
                  {station.isActive ? "Online" : "Offline"}
                </span>
                <button
                  type="button"
                  className={`btn btn-small ${station.isActive ? "btn-danger-outline" : "btn-primary"}`}
                  disabled={busyId === station._id}
                  onClick={() => void toggleStation(station)}
                >
                  {station.isActive ? "Take offline" : "Bring online"}
                </button>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
