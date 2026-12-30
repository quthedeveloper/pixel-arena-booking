import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarCheck, Clock, Wallet } from "lucide-react";
import { api, ApiError } from "../api";
import { ErrorState } from "../components/Feedback";
import LoginPromptModal from "../components/LoginPromptModal";
import StationCard from "../components/StationCard";
import { useAuth } from "../context/AuthContext";
import type { Station, StationCategory } from "../types";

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

  function handleBook(station: Station) {
    const target = `/book/${station._id}`;
    if (authLoading) return;
    if (!user) {
      setLoginReturnTo(target);
      return;
    }
    navigate(target);
  }

  return (
    <>
      <section className="hero">
        <div className="container">
          <p className="hero-eyebrow">Open daily 09:00 – 22:00</p>
          <h1>
            Book your station.
            <br />
            <span className="text-lime">Own the game.</span>
          </h1>
          <p className="hero-copy">
            PS5, Xbox, gaming PCs, VR and a racing rig — booked by the hour,
            confirmed instantly with your own booking code. Pay at the desk or
            with Mobile Money.
          </p>
          <div className="hero-points">
            <span>
              <CalendarCheck size={17} aria-hidden /> Instant confirmation
            </span>
            <span>
              <Clock size={17} aria-hidden /> 10% off 3+ hours
            </span>
            <span>
              <Wallet size={17} aria-hidden /> Pay at desk or Mobile Money
            </span>
          </div>
        </div>
      </section>

      <section className="container section" id="stations">
        <div className="section-head">
          <h2>Stations</h2>
          <p>Pick a station, choose your time, and we will keep it ready for you.</p>
        </div>

        <div className="filter-row" role="tablist" aria-label="Station categories">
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
          <div className="station-grid" aria-label="Loading stations">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="station-card skeleton" aria-hidden />
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : visible.length === 0 ? (
          <div className="feedback">
            <p>No stations are available in this category right now.</p>
            <button type="button" className="btn btn-outline" onClick={() => setFilter("all")}>
              View all stations
            </button>
          </div>
        ) : (
          <div className="station-grid">
            {visible.map((station) => (
              <StationCard key={station._id} station={station} onBook={handleBook} />
            ))}
          </div>
        )}
      </section>

      {loginReturnTo && (
        <LoginPromptModal returnTo={loginReturnTo} onClose={() => setLoginReturnTo(null)} />
      )}
    </>
  );
}
