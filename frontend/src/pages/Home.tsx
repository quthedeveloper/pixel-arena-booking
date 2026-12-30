import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarCheck,
  ChevronDown,
  Clock,
  Gamepad2,
  Wallet,
} from "lucide-react";
import { api, ApiError } from "../api";
import { ErrorState } from "../components/Feedback";
import LoginPromptModal from "../components/LoginPromptModal";
import StationAccordion from "../components/StationAccordion";
import { useAuth } from "../context/AuthContext";
import { FEATURE_IMAGE, HERO_IMAGE } from "../images";
import type { Station, StationCategory } from "../types";
import { formatDate, nextDays, toDateKey } from "../utils";

const FILTERS: { key: StationCategory | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "ps5", label: "PS5" },
  { key: "xbox", label: "Xbox" },
  { key: "pc", label: "PC" },
  { key: "vr", label: "VR" },
  { key: "racing", label: "Racing" },
];

export default function Home() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StationCategory | "all">("all");
  const [loginReturnTo, setLoginReturnTo] = useState<string | null>(null);
  const stationsRef = useRef<HTMLElement>(null);

  // Pill booking bar state — carried into the booking page as preselections.
  const days = useMemo(() => nextDays(7), []);
  const [barDate, setBarDate] = useState(toDateKey(days[0]));
  const [barPlayers, setBarPlayers] = useState(2);
  const [barType, setBarType] = useState<StationCategory | "all">("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { stations: data } = await api.stations();
      setStations(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not load stations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(
    () => (filter === "all" ? stations : stations.filter((s) => s.category === filter)),
    [stations, filter],
  );

  function scrollToStations() {
    stationsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function handleBookNow() {
    setFilter(barType);
    scrollToStations();
  }

  function handleViewAll() {
    setFilter("all");
    setBarType("all");
    scrollToStations();
  }

  function handleBook(station: Station) {
    const target = `/book/${station._id}?date=${barDate}&players=${barPlayers}`;
    if (authLoading) return;
    if (!user) {
      setLoginReturnTo(target);
      return;
    }
    navigate(target);
  }

  return (
    <>
      {/* Full-bleed photo hero, zero-space style */}
      <section className="hero-full">
        <img
          className="hero-photo"
          src={HERO_IMAGE}
          alt=""
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
        <div className="hero-shade" aria-hidden />
        <div className="hero-content">
          <h1 className="hero-wordmark">
            pixel<span className="hero-dot">·</span>arena
          </h1>
          <div className="hero-bottom">
            <p className="hero-tagline">
              Book a station, squad up and play
              <span>PS5, Xbox, PC, VR and racing rigs — by the hour.</span>
            </p>
            <p className="hero-side">
              Open every day 09:00 – 22:00. Instant confirmation with your own
              booking code, pay at the desk or with Mobile Money.
            </p>
          </div>

          <form
            className="booking-bar"
            onSubmit={(event) => {
              event.preventDefault();
              handleBookNow();
            }}
          >
            <label className="booking-bar-field">
              <span>Date</span>
              <select
                value={barDate}
                onChange={(event) => setBarDate(event.target.value)}
                aria-label="Booking date"
              >
                {days.map((day) => (
                  <option key={toDateKey(day)} value={toDateKey(day)}>
                    {formatDate(day)}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} aria-hidden />
            </label>
            <label className="booking-bar-field">
              <span>Players</span>
              <select
                value={barPlayers}
                onChange={(event) => setBarPlayers(Number(event.target.value))}
                aria-label="Number of players"
              >
                {[1, 2, 3, 4].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "player" : "players"}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} aria-hidden />
            </label>
            <label className="booking-bar-field">
              <span>Station type</span>
              <select
                value={barType}
                onChange={(event) =>
                  setBarType(event.target.value as StationCategory | "all")
                }
                aria-label="Station type"
              >
                {FILTERS.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.key === "all" ? "All stations" : item.label}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} aria-hidden />
            </label>
            <button type="submit" className="booking-bar-button">
              Book now
            </button>
          </form>
        </div>
      </section>

      {/* Light intro + accordion + stats, like the reference middle section */}
      <section className="light-section" ref={stationsRef} id="stations">
        <div className="wide">
          <div className="intro-row">
            <p className="intro-small">
              We keep your station ready, your slot locked in, and your squad
              playing — all in one place.
            </p>
            <h2>
              From PS5 showdowns to VR worlds and racing rigs — everything you
              need to play in one arena
            </h2>
          </div>

          <div className="filter-row light-filters" role="tablist" aria-label="Station categories">
            {FILTERS.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={filter === item.key}
                className={`filter-chip${filter === item.key ? " active" : ""}`}
                onClick={() => setFilter(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="station-accordion" aria-label="Loading stations">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="accordion-panel skeleton" aria-hidden />
              ))}
            </div>
          ) : error ? (
            <ErrorState message={error} onRetry={() => void load()} />
          ) : visible.length === 0 ? (
            <div className="feedback light-feedback">
              <p>No stations are available in this category right now.</p>
              <button type="button" className="btn btn-dark" onClick={handleViewAll}>
                View all stations
              </button>
            </div>
          ) : (
            <StationAccordion stations={visible} onBook={handleBook} />
          )}

          <div className="view-all-row">
            <button type="button" className="btn btn-dark" onClick={handleViewAll}>
              View all stations
            </button>
          </div>

          <div className="stats-row">
            <div className="stat">
              <strong>09:00–22:00</strong>
              <span>Open every day, booked by the hour with instant confirmation.</span>
            </div>
            <div className="stat">
              <strong>10% off</strong>
              <span>On the station cost for every booking of 3 hours or more.</span>
            </div>
            <div className="stat">
              <strong>5 ways to play</strong>
              <span>PS5 · Xbox · PC · VR · Racing — pick your arena.</span>
            </div>
          </div>
        </div>
      </section>

      {/* Dark feature section, like the reference bottom */}
      <section className="feature-section">
        <div className="wide feature-grid">
          <div className="feature-copy">
            <p className="hero-eyebrow">Comfortable stations for serious sessions</p>
            <h2>
              Everything you need
              <br />
              to play — in one place
            </h2>
            <p>
              Big screens, extra controllers, snacks and drinks as add-ons, and
              a booking code that gets you checked in at the desk in seconds.
            </p>
            <button type="button" className="btn btn-primary" onClick={scrollToStations}>
              Book a station
            </button>
          </div>
          <div className="feature-media">
            <img
              src={FEATURE_IMAGE}
              alt=""
              loading="lazy"
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
            />
            <div className="feature-cards">
              <div className="feature-card">
                <Gamepad2 size={20} aria-hidden />
                <div>
                  <strong>Fully equipped stations</strong>
                  <span>4K TVs, 165Hz PCs, VR headsets and a racing rig.</span>
                </div>
              </div>
              <div className="feature-card">
                <CalendarCheck size={20} aria-hidden />
                <div>
                  <strong>Book in under a minute</strong>
                  <span>Pick a time, get your code, show up and play.</span>
                </div>
              </div>
              <div className="feature-card">
                <Wallet size={20} aria-hidden />
                <div>
                  <strong>Pay your way</strong>
                  <span>At the desk or with Mobile Money. 10% off 3+ hours.</span>
                </div>
              </div>
              <div className="feature-card">
                <Clock size={20} aria-hidden />
                <div>
                  <strong>Open daily 09:00 – 22:00</strong>
                  <span>Book up to 7 days ahead, 1–6 hours per session.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {loginReturnTo && (
        <LoginPromptModal returnTo={loginReturnTo} onClose={() => setLoginReturnTo(null)} />
      )}
    </>
  );
}
