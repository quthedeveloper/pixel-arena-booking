import { useState } from "react";
import { Users } from "lucide-react";
import { CATEGORY_IMAGES } from "../images";
import type { Station } from "../types";
import { CATEGORY_LABELS, money } from "../utils";

interface Props {
  stations: Station[];
  onBook: (station: Station) => void;
}

/**
 * Horizontal accordion of station photo panels (zero-space style).
 * The expanded panel grows (flex-grow transition) and reveals the details;
 * collapsed panels show a vertical station name. On mobile the panels stack
 * vertically and tapping expands the height instead.
 */
export default function StationAccordion({ stations, onBook }: Props) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const expanded = stations.some((s) => s._id === expandedId)
    ? expandedId
    : stations[0]?._id;

  return (
    <div className="station-accordion">
      {stations.map((station) => {
        const isOpen = station._id === expanded;
        return (
          <article
            key={station._id}
            className={`accordion-panel${isOpen ? " open" : ""}`}
            onMouseEnter={() => setExpandedId(station._id)}
          >
            <img
              className="accordion-photo"
              src={station.imageUrl || CATEGORY_IMAGES[station.category]}
              alt=""
              loading="lazy"
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
            />
            <div className="accordion-shade" aria-hidden />
            <button
              type="button"
              className="accordion-toggle"
              aria-expanded={isOpen}
              aria-label={`${station.name}, ${CATEGORY_LABELS[station.category]}`}
              onClick={() => setExpandedId(station._id)}
              onFocus={() => setExpandedId(station._id)}
            >
              <span className="accordion-vertical">
                {station.name} · {CATEGORY_LABELS[station.category]}
              </span>
            </button>
            <div className="accordion-details" aria-hidden={!isOpen}>
              <span className="badge badge-lime">Available now</span>
              <p className="accordion-category">{CATEGORY_LABELS[station.category]}</p>
              <h3>{station.name}</h3>
              {station.description && <p>{station.description}</p>}
              <div className="accordion-meta">
                <span className="station-price">
                  {money(station.pricePerHour)}
                  <small>/hr</small>
                </span>
                <span className="accordion-players">
                  <Users size={15} aria-hidden /> Up to {station.maxPlayers}{" "}
                  {station.maxPlayers === 1 ? "player" : "players"}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                tabIndex={isOpen ? 0 : -1}
                onClick={() => onBook(station)}
              >
                Book station
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
