import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { CheckCircle2, Loader2, Minus, Plus, Users } from "lucide-react";
import { api, ApiError } from "../api";
import { ErrorState, Spinner } from "../components/Feedback";
import LoginPromptModal from "../components/LoginPromptModal";
import Modal from "../components/Modal";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import type { AddOn, BookedRange, Booking, PaymentMethod, Station } from "../types";
import {
  CATEGORY_LABELS,
  formatDate,
  formatDay,
  formatTime,
  hourLabel,
  money,
  nextDays,
  toDateKey,
} from "../utils";

const OPENING_HOUR = 9;
const CLOSING_HOUR = 22;
const START_HOURS = Array.from(
  { length: CLOSING_HOUR - OPENING_HOUR },
  (_, i) => OPENING_HOUR + i,
);

function overlaps(start: Date, end: Date, booked: BookedRange[]): boolean {
  return booked.some((range) => start < new Date(range.endAt) && new Date(range.startAt) < end);
}

export default function BookingPage() {
  const { stationId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();

  const days = useMemo(() => nextDays(7), []);
  const [station, setStation] = useState<Station | null>(null);
  const [addOnCatalogue, setAddOnCatalogue] = useState<AddOn[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedDay, setSelectedDay] = useState<Date>(
    () => days.find((day) => toDateKey(day) === searchParams.get("date")) ?? days[0],
  );
  const [booked, setBooked] = useState<BookedRange[]>([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [startHour, setStartHour] = useState<number | null>(null);
  const [duration, setDuration] = useState(1);
  const [players, setPlayers] = useState(() => {
    const requested = Number(searchParams.get("players"));
    return Number.isInteger(requested) && requested >= 1 ? Math.min(requested, 8) : 1;
  });
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pay_at_desk");
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState<Booking | null>(null);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);

  const load = useCallback(async () => {
    if (!stationId) return;
    setLoading(true);
    setError(null);
    try {
      const [{ stations }, { addOns }] = await Promise.all([api.stations(), api.addOns()]);
      const found = stations.find((s) => s._id === stationId);
      if (!found) {
        setError("This station is not available for booking right now.");
        return;
      }
      setStation(found);
      setPlayers((current) => Math.min(current, found.maxPlayers));
      setAddOnCatalogue(addOns);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load this station.");
    } finally {
      setLoading(false);
    }
  }, [stationId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!station) return;
    let cancelled = false;
    setAvailabilityLoading(true);
    api
      .availability(station._id, toDateKey(selectedDay))
      .then(({ booked: ranges }) => {
        if (!cancelled) setBooked(ranges);
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(
            err instanceof ApiError ? err.message : "Could not load availability.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setAvailabilityLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // toast is stable enough; availability reloads on station/day change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [station, selectedDay]);

  function slotStart(hour: number): Date {
    const start = new Date(selectedDay);
    start.setHours(hour, 0, 0, 0);
    return start;
  }

  function slotDisabled(hour: number, hours: number): boolean {
    const start = slotStart(hour);
    const end = new Date(start.getTime() + hours * 60 * 60 * 1000);
    if (start.getTime() <= Date.now()) return true;
    if (hour + hours > CLOSING_HOUR) return true;
    return overlaps(start, end, booked);
  }

  function chooseDay(day: Date) {
    setSelectedDay(day);
    setStartHour(null);
  }

  function chooseDuration(hours: number) {
    setDuration(hours);
    if (startHour !== null && slotDisabled(startHour, hours)) {
      setStartHour(null);
      toast.warning("That start time does not fit the new duration. Pick another time.");
    }
  }

  const pricing = useMemo(() => {
    if (!station) return { stationCost: 0, addOnsTotal: 0, discount: 0, total: 0 };
    const stationCost = station.pricePerHour * duration;
    const addOnsTotal = addOnCatalogue.reduce(
      (sum, addOn) => sum + addOn.price * (quantities[addOn.key] ?? 0),
      0,
    );
    const discount = duration >= 3 ? Math.round(stationCost * 0.1) : 0;
    return {
      stationCost,
      addOnsTotal,
      discount,
      total: stationCost + addOnsTotal - discount,
    };
  }, [station, duration, addOnCatalogue, quantities]);

  async function handleConfirm() {
    if (!station) return;
    if (!user) {
      setShowLoginPrompt(true);
      return;
    }
    if (startHour === null) {
      toast.warning("Choose a start time first.");
      return;
    }
    setSubmitting(true);
    try {
      const { booking, message } = await api.createBooking({
        stationId: station._id,
        startAt: slotStart(startHour).toISOString(),
        durationHours: duration,
        players,
        addOns: Object.entries(quantities)
          .filter(([, quantity]) => quantity > 0)
          .map(([key, quantity]) => ({ key, quantity })),
        paymentMethod,
      });
      setConfirmed(booking);
      toast.success(message);
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Could not create your booking.";
      toast.error(message);
      if (err instanceof ApiError && err.status === 409) {
        // Someone took the slot — refresh availability so it shows as booked.
        const { booked: ranges } = await api
          .availability(station._id, toDateKey(selectedDay))
          .catch(() => ({ booked }));
        setBooked(ranges);
        setStartHour(null);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || authLoading) return <Spinner label="Loading station…" />;
  if (error || !station) {
    return (
      <section className="container section">
        <ErrorState message={error ?? "Station not found."} onRetry={() => void load()} />
        <p className="center-link">
          <Link to="/">Back to stations</Link>
        </p>
      </section>
    );
  }

  return (
    <section className="container section booking-page">
      <Link to="/" className="back-link">
        ← All stations
      </Link>
      <div className="booking-layout">
        <div className="booking-main">
          <p className="station-category">{CATEGORY_LABELS[station.category]}</p>
          <h1>{station.name}</h1>
          {station.description && <p className="muted">{station.description}</p>}
          <p className="muted">
            {money(station.pricePerHour)}/hr · up to {station.maxPlayers}{" "}
            {station.maxPlayers === 1 ? "player" : "players"} · open 09:00–22:00
          </p>

          <h2 className="step-title">1. Choose a day</h2>
          <div className="day-row">
            {days.map((day) => (
              <button
                key={toDateKey(day)}
                type="button"
                className={`day-chip${toDateKey(day) === toDateKey(selectedDay) ? " active" : ""}`}
                onClick={() => chooseDay(day)}
              >
                <span>{formatDay(day)}</span>
                <strong>{day.getDate()}</strong>
                <span>{day.toLocaleDateString("en-GB", { month: "short" })}</span>
              </button>
            ))}
          </div>

          <h2 className="step-title">2. Start time</h2>
          {availabilityLoading ? (
            <Spinner label="Checking availability…" />
          ) : (
            <div className="slot-grid">
              {START_HOURS.map((hour) => {
                const disabled = slotDisabled(hour, duration);
                return (
                  <button
                    key={hour}
                    type="button"
                    disabled={disabled}
                    className={`slot-chip${startHour === hour ? " active" : ""}`}
                    onClick={() => setStartHour(hour)}
                  >
                    {hourLabel(hour)}
                  </button>
                );
              })}
            </div>
          )}
          <p className="hint">Greyed-out times are booked, already passed, or too close to closing.</p>

          <h2 className="step-title">3. Duration</h2>
          <div className="chip-row">
            {[1, 2, 3, 4, 5, 6].map((hours) => (
              <button
                key={hours}
                type="button"
                className={`filter-chip${duration === hours ? " active" : ""}`}
                onClick={() => chooseDuration(hours)}
              >
                {hours} hr{hours > 1 ? "s" : ""}
                {hours >= 3 ? " · 10% off" : ""}
              </button>
            ))}
          </div>

          <h2 className="step-title">4. Players</h2>
          <div className="stepper">
            <button
              type="button"
              aria-label="One fewer player"
              disabled={players <= 1}
              onClick={() => setPlayers((p) => Math.max(1, p - 1))}
            >
              <Minus size={16} aria-hidden />
            </button>
            <span>
              <Users size={16} aria-hidden /> {players}
            </span>
            <button
              type="button"
              aria-label="One more player"
              disabled={players >= station.maxPlayers}
              onClick={() => setPlayers((p) => Math.min(station.maxPlayers, p + 1))}
            >
              <Plus size={16} aria-hidden />
            </button>
            <small>Max {station.maxPlayers} for this station</small>
          </div>

          <h2 className="step-title">5. Add-ons</h2>
          <div className="addon-list">
            {addOnCatalogue.map((addOn) => {
              const quantity = quantities[addOn.key] ?? 0;
              return (
                <div key={addOn.key} className="addon-row">
                  <div>
                    <strong>{addOn.name}</strong>
                    <span>{money(addOn.price)} each</span>
                  </div>
                  <div className="stepper stepper-small">
                    <button
                      type="button"
                      aria-label={`Remove one ${addOn.name}`}
                      disabled={quantity <= 0}
                      onClick={() =>
                        setQuantities((q) => ({ ...q, [addOn.key]: Math.max(0, quantity - 1) }))
                      }
                    >
                      <Minus size={14} aria-hidden />
                    </button>
                    <span>{quantity}</span>
                    <button
                      type="button"
                      aria-label={`Add one ${addOn.name}`}
                      disabled={quantity >= 10}
                      onClick={() =>
                        setQuantities((q) => ({ ...q, [addOn.key]: Math.min(10, quantity + 1) }))
                      }
                    >
                      <Plus size={14} aria-hidden />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <h2 className="step-title">6. Payment</h2>
          <div className="payment-options">
            <label className={`payment-option${paymentMethod === "pay_at_desk" ? " active" : ""}`}>
              <input
                type="radio"
                name="paymentMethod"
                checked={paymentMethod === "pay_at_desk"}
                onChange={() => setPaymentMethod("pay_at_desk")}
              />
              <span>
                <strong>Pay at desk</strong>
                <small>Pay when you check in with your booking code.</small>
              </span>
            </label>
            <label className={`payment-option${paymentMethod === "mobile_money" ? " active" : ""}`}>
              <input
                type="radio"
                name="paymentMethod"
                checked={paymentMethod === "mobile_money"}
                onChange={() => setPaymentMethod("mobile_money")}
              />
              <span>
                <strong>Mobile Money</strong>
                <small>We will confirm payment details at check-in.</small>
              </span>
            </label>
          </div>
        </div>

        <aside className="summary-card">
          <h2>Booking summary</h2>
          <dl>
            <div>
              <dt>Station</dt>
              <dd>{station.name}</dd>
            </div>
            <div>
              <dt>Date</dt>
              <dd>{formatDate(selectedDay)}</dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>
                {startHour === null
                  ? "Choose a start time"
                  : `${hourLabel(startHour)} – ${hourLabel(startHour + duration)}`}
              </dd>
            </div>
            <div>
              <dt>Players</dt>
              <dd>{players}</dd>
            </div>
            <div>
              <dt>
                {money(station.pricePerHour)} × {duration} hr{duration > 1 ? "s" : ""}
              </dt>
              <dd>{money(pricing.stationCost)}</dd>
            </div>
            {pricing.addOnsTotal > 0 && (
              <div>
                <dt>Add-ons</dt>
                <dd>{money(pricing.addOnsTotal)}</dd>
              </div>
            )}
            {pricing.discount > 0 && (
              <div className="summary-discount">
                <dt>3+ hour discount (10%)</dt>
                <dd>−{money(pricing.discount)}</dd>
              </div>
            )}
            <div className="summary-total">
              <dt>Total</dt>
              <dd>{money(pricing.total)}</dd>
            </div>
          </dl>
          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={submitting || startHour === null}
            onClick={() => void handleConfirm()}
          >
            {submitting ? <Loader2 className="spin" size={18} aria-hidden /> : null}
            {submitting ? "Confirming…" : "Confirm booking"}
          </button>
          {startHour === null && <p className="hint">Choose a start time to continue.</p>}
        </aside>
      </div>

      <div className="mobile-booking-bar">
        <div>
          <span>Total</span>
          <strong>{money(pricing.total)}</strong>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          disabled={submitting || startHour === null}
          onClick={() => void handleConfirm()}
        >
          {submitting ? "Confirming…" : "Confirm booking"}
        </button>
      </div>

      {showLoginPrompt && (
        <LoginPromptModal
          returnTo={`/book/${station._id}`}
          onClose={() => setShowLoginPrompt(false)}
        />
      )}

      {confirmed && (
        <Modal title="Booking confirmed" onClose={() => navigate("/my-bookings")}>
          <div className="modal-body">
            <span className="modal-icon">
              <CheckCircle2 size={28} aria-hidden />
            </span>
            <p>
              Show this code at the desk when you arrive:
            </p>
            <p className="booking-code">{confirmed.code}</p>
            <dl className="confirm-details">
              <div>
                <dt>Station</dt>
                <dd>{station.name}</dd>
              </div>
              <div>
                <dt>When</dt>
                <dd>
                  {formatDate(confirmed.startAt)} · {formatTime(confirmed.startAt)} –{" "}
                  {formatTime(confirmed.endAt)}
                </dd>
              </div>
              <div>
                <dt>Players</dt>
                <dd>{confirmed.players}</dd>
              </div>
              <div>
                <dt>Total</dt>
                <dd>
                  {money(confirmed.total)} (
                  {confirmed.paymentMethod === "mobile_money" ? "Mobile Money" : "pay at desk"})
                </dd>
              </div>
            </dl>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => navigate("/my-bookings")}
              >
                View my bookings
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => navigate("/")}>
                Back to stations
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
