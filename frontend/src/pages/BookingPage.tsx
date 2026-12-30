import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Loader2, Minus, Plus, Users } from "lucide-react";
import { api, ApiError } from "../api";
import { ErrorState, Spinner } from "../components/Feedback";
import LoginPromptModal from "../components/LoginPromptModal";
import Modal from "../components/Modal";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { CATEGORY_IMAGES } from "../images";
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

const STEPS = ["Date & time", "Duration & players", "Add-ons", "Payment", "Summary"];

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
  const [step, setStep] = useState(0);
  const [maxStepReached, setMaxStepReached] = useState(0);
  const [stepHint, setStepHint] = useState<string | null>(null);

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

  function goToStep(next: number) {
    if (next > 0 && startHour === null) {
      setStep(0);
      setStepHint("Choose a start time first.");
      return;
    }
    setStepHint(null);
    setStep(next);
    setMaxStepReached((m) => Math.max(m, next));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goNext() {
    if (step === 0 && startHour === null) {
      setStepHint("Choose a start time to continue.");
      return;
    }
    if (step === 1 && startHour === null) {
      setStep(0);
      setStepHint("That start time does not fit the duration. Pick another time.");
      return;
    }
    goToStep(Math.min(step + 1, STEPS.length - 1));
  }

  function goBack() {
    setStepHint(null);
    setStep((s) => Math.max(0, s - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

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
        setStep(0);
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

  const selectedAddOns = addOnCatalogue.filter((a) => (quantities[a.key] ?? 0) > 0);
  const isLastStep = step === STEPS.length - 1;

  return (
    <section className="booking-wizard">
      <aside className="booking-sidebar">
        <Link to="/" className="booking-wordmark">
          pixel<span className="booking-wordmark-dot">·</span>arena
        </Link>
        <Link to="/" className="booking-back-link">
          ← All stations
        </Link>

        <div className="booking-station-card">
          <img
            src={CATEGORY_IMAGES[station.category]}
            alt=""
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
          <div className="booking-station-meta">
            <p className="station-category">{CATEGORY_LABELS[station.category]}</p>
            <h2>{station.name}</h2>
            <p>
              {money(station.pricePerHour)}/hr · up to {station.maxPlayers}{" "}
              {station.maxPlayers === 1 ? "player" : "players"}
            </p>
            <p>Open 09:00–22:00</p>
          </div>
        </div>

        <h1 className="booking-sidebar-title">Book your session</h1>

        <ol className="booking-roadmap" aria-label="Booking progress">
          {STEPS.map((label, i) => {
            const state = i < step ? "done" : i === step ? "current" : "todo";
            const clickable = i <= maxStepReached && i !== step;
            return (
              <li key={label} className={`booking-roadmap-item ${state}`}>
                <button
                  type="button"
                  disabled={!clickable}
                  onClick={() => goToStep(i)}
                  aria-current={i === step ? "step" : undefined}
                >
                  <span className="booking-roadmap-circle">
                    {i < step ? <Check size={16} aria-hidden /> : i + 1}
                  </span>
                  <span className="booking-roadmap-label">{label}</span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="booking-sidebar-total">
          <span>Total so far</span>
          <strong>{money(pricing.total)}</strong>
        </div>
      </aside>

      <div className="booking-panel">
        {step === 0 && (
          <div className="booking-step">
            <p className="booking-section-label">Choose a day</p>
            <div className="day-row booking-day-row">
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

            <p className="booking-section-label">Start time</p>
            {availabilityLoading ? (
              <Spinner label="Checking availability…" />
            ) : (
              <div className="slot-grid booking-slot-grid">
                {START_HOURS.map((hour) => {
                  const disabled = slotDisabled(hour, duration);
                  return (
                    <button
                      key={hour}
                      type="button"
                      disabled={disabled}
                      className={`slot-chip${startHour === hour ? " active" : ""}`}
                      onClick={() => {
                        setStartHour(hour);
                        setStepHint(null);
                      }}
                    >
                      {hourLabel(hour)}
                    </button>
                  );
                })}
              </div>
            )}
            <p className="hint">
              Greyed-out times are booked, already passed, or too close to closing.
            </p>
          </div>
        )}

        {step === 1 && (
          <div className="booking-step">
            <p className="booking-section-label">Duration</p>
            <div className="chip-row booking-duration-row">
              {[1, 2, 3, 4, 5, 6].map((hours) => (
                <button
                  key={hours}
                  type="button"
                  className={`filter-chip booking-duration-chip${duration === hours ? " active" : ""}`}
                  onClick={() => chooseDuration(hours)}
                >
                  {hours} hr{hours > 1 ? "s" : ""}
                  {hours >= 3 ? " · 10% off" : ""}
                </button>
              ))}
            </div>
            {startHour !== null && (
              <p className="hint">
                {formatDate(selectedDay)} · {hourLabel(startHour)} –{" "}
                {hourLabel(startHour + duration)}
              </p>
            )}

            <p className="booking-section-label">Players</p>
            <div className="stepper booking-players-stepper">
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
          </div>
        )}

        {step === 2 && (
          <div className="booking-step">
            <p className="booking-section-label">Add-ons (optional)</p>
            <div className="addon-list booking-addon-grid">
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
                          setQuantities((q) => ({
                            ...q,
                            [addOn.key]: Math.max(0, quantity - 1),
                          }))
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
                          setQuantities((q) => ({
                            ...q,
                            [addOn.key]: Math.min(10, quantity + 1),
                          }))
                        }
                      >
                        <Plus size={14} aria-hidden />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
            {addOnCatalogue.length === 0 && (
              <p className="hint">No add-ons available right now — you can continue.</p>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="booking-step">
            <p className="booking-section-label">Payment method</p>
            <div className="payment-options booking-payment-grid">
              <label
                className={`payment-option${paymentMethod === "pay_at_desk" ? " active" : ""}`}
              >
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
              <label
                className={`payment-option${paymentMethod === "mobile_money" ? " active" : ""}`}
              >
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
        )}

        {step === 4 && (
          <div className="booking-step">
            <p className="booking-section-label">Summary</p>
            <dl className="booking-summary">
              <div>
                <dt>Station</dt>
                <dd>
                  {station.name} · {CATEGORY_LABELS[station.category]}
                </dd>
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
                    : `${hourLabel(startHour)} – ${hourLabel(startHour + duration)} (${duration} hr${duration > 1 ? "s" : ""})`}
                </dd>
              </div>
              <div>
                <dt>Players</dt>
                <dd>{players}</dd>
              </div>
              <div>
                <dt>Payment</dt>
                <dd>{paymentMethod === "mobile_money" ? "Mobile Money" : "Pay at desk"}</dd>
              </div>
              <div>
                <dt>
                  {money(station.pricePerHour)} × {duration} hr{duration > 1 ? "s" : ""}
                </dt>
                <dd>{money(pricing.stationCost)}</dd>
              </div>
              {selectedAddOns.map((addOn) => (
                <div key={addOn.key}>
                  <dt>
                    {addOn.name} × {quantities[addOn.key]}
                  </dt>
                  <dd>{money(addOn.price * (quantities[addOn.key] ?? 0))}</dd>
                </div>
              ))}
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
            {!user && (
              <p className="hint">You will be asked to log in before confirming.</p>
            )}
          </div>
        )}

        {stepHint && <p className="booking-step-hint">{stepHint}</p>}

        <div className="booking-nav">
          {step > 0 ? (
            <button type="button" className="btn btn-ghost booking-nav-back" onClick={goBack}>
              <ArrowLeft size={16} aria-hidden /> Back
            </button>
          ) : (
            <span />
          )}
          {isLastStep ? (
            <button
              type="button"
              className="btn btn-primary booking-nav-next"
              disabled={submitting || startHour === null}
              onClick={() => void handleConfirm()}
            >
              {submitting ? <Loader2 className="spin" size={18} aria-hidden /> : null}
              {submitting ? "Confirming…" : "Confirm booking"}
            </button>
          ) : (
            <button type="button" className="btn btn-primary booking-nav-next" onClick={goNext}>
              Next <ArrowRight size={16} aria-hidden />
            </button>
          )}
        </div>
      </div>

      <div className="mobile-booking-bar">
        {step > 0 && (
          <button type="button" className="btn btn-ghost booking-mobile-back" onClick={goBack}>
            Back
          </button>
        )}
        <div>
          <span>Total</span>
          <strong>{money(pricing.total)}</strong>
        </div>
        {isLastStep ? (
          <button
            type="button"
            className="btn btn-primary"
            disabled={submitting || startHour === null}
            onClick={() => void handleConfirm()}
          >
            {submitting ? "Confirming…" : "Confirm booking"}
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={goNext}>
            Next
          </button>
        )}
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
            <p>Show this code at the desk when you arrive:</p>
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
