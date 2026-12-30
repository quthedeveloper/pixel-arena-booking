import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarX2, Loader2 } from "lucide-react";
import { api, ApiError } from "../api";
import { ErrorState, Spinner } from "../components/Feedback";
import Modal from "../components/Modal";
import { useToast } from "../context/ToastContext";
import type { Booking } from "../types";
import { formatDate, formatTime, money, paymentLabel, stationName, statusLabel } from "../utils";

type Tab = "upcoming" | "past" | "cancelled";

function tabFor(booking: Booking): Tab {
  if (booking.status === "cancelled") return "cancelled";
  if (booking.status === "in_session") return "upcoming";
  if (booking.status === "confirmed" && new Date(booking.endAt).getTime() > Date.now()) {
    return "upcoming";
  }
  return "past";
}

export default function MyBookings() {
  const toast = useToast();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("upcoming");
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [cancelSubmitting, setCancelSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { bookings: data } = await api.myBookings();
      setBookings(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load your bookings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const grouped = useMemo(() => {
    const groups: Record<Tab, Booking[]> = { upcoming: [], past: [], cancelled: [] };
    for (const booking of bookings) groups[tabFor(booking)].push(booking);
    groups.upcoming.sort(
      (a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime(),
    );
    return groups;
  }, [bookings]);

  async function confirmCancel() {
    if (!cancelling) return;
    setCancelSubmitting(true);
    try {
      const { message } = await api.cancelBooking(cancelling._id);
      toast.success(message);
      setCancelling(null);
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Could not cancel this booking.");
    } finally {
      setCancelSubmitting(false);
    }
  }

  if (loading) return <Spinner label="Loading your bookings…" />;

  return (
    <section className="container section">
      <div className="section-head">
        <h1>My bookings</h1>
        <p>Your booking code is all you need at the desk.</p>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : bookings.length === 0 ? (
        <div className="feedback">
          <CalendarX2 size={34} aria-hidden />
          <p>You have no bookings yet.</p>
          <Link to="/" className="btn btn-primary">
            Browse stations
          </Link>
        </div>
      ) : (
        <>
          <div className="filter-row" role="tablist" aria-label="Booking groups">
            {(["upcoming", "past", "cancelled"] as Tab[]).map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={`filter-chip${tab === key ? " active" : ""}`}
                onClick={() => setTab(key)}
              >
                {key.charAt(0).toUpperCase() + key.slice(1)} ({grouped[key].length})
              </button>
            ))}
          </div>

          {grouped[tab].length === 0 ? (
            <div className="feedback">
              <p>No {tab} bookings.</p>
              {tab === "upcoming" && (
                <Link to="/" className="btn btn-primary">
                  Book a station
                </Link>
              )}
            </div>
          ) : (
            <div className="booking-list">
              {grouped[tab].map((booking) => {
                const canCancel =
                  booking.status === "confirmed" &&
                  new Date(booking.startAt).getTime() > Date.now();
                return (
                  <article key={booking._id} className="booking-card">
                    <div className="booking-card-main">
                      <div className="booking-card-head">
                        <h3>{stationName(booking)}</h3>
                        <span className={`badge badge-${booking.status}`}>
                          {statusLabel(booking.status)}
                        </span>
                      </div>
                      <p>
                        {formatDate(booking.startAt)} · {formatTime(booking.startAt)} –{" "}
                        {formatTime(booking.endAt)} · {booking.players}{" "}
                        {booking.players === 1 ? "player" : "players"}
                      </p>
                      {booking.addOns.length > 0 && (
                        <p className="muted">
                          {booking.addOns
                            .map((addOn) => `${addOn.name} × ${addOn.quantity}`)
                            .join(", ")}
                        </p>
                      )}
                      <p className="muted">{paymentLabel(booking)}</p>
                    </div>
                    <div className="booking-card-side">
                      <span className="booking-code-small">{booking.code}</span>
                      <strong>{money(booking.total)}</strong>
                      {canCancel && (
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-small"
                          onClick={() => setCancelling(booking)}
                        >
                          Cancel booking
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {cancelling && (
        <Modal title="Cancel this booking?" onClose={() => setCancelling(null)}>
          <div className="modal-body">
            <p>
              {stationName(cancelling)} on {formatDate(cancelling.startAt)} at{" "}
              {formatTime(cancelling.startAt)} ({cancelling.code}) will be cancelled
              and the slot freed for other players.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-danger"
                disabled={cancelSubmitting}
                onClick={() => void confirmCancel()}
              >
                {cancelSubmitting ? <Loader2 className="spin" size={16} aria-hidden /> : null}
                Yes, cancel it
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={cancelSubmitting}
                onClick={() => setCancelling(null)}
              >
                Keep my booking
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
