import { Car, Gamepad2, Glasses, Monitor, Users } from "lucide-react";
import type { Station, StationCategory } from "../types";
import { CATEGORY_LABELS, money } from "../utils";

const CATEGORY_ICONS: Record<StationCategory, typeof Gamepad2> = {
  ps5: Gamepad2,
  xbox: Gamepad2,
  pc: Monitor,
  vr: Glasses,
  racing: Car,
};

interface Props {
  station: Station;
  onBook: (station: Station) => void;
}

export default function StationCard({ station, onBook }: Props) {
  const Icon = CATEGORY_ICONS[station.category];
  return (
    <article className="station-card">
      <div className="station-card-top">
        <span className="station-icon">
          <Icon size={26} aria-hidden />
        </span>
        <span className="badge badge-lime">Available now</span>
      </div>
      <p className="station-category">{CATEGORY_LABELS[station.category]}</p>
      <h3>{station.name}</h3>
      {station.description && <p className="station-description">{station.description}</p>}
      <div className="station-meta">
        <span className="station-price">
          {money(station.pricePerHour)}
          <small>/hr</small>
        </span>
        <span className="station-players">
          <Users size={15} aria-hidden /> Up to {station.maxPlayers}{" "}
          {station.maxPlayers === 1 ? "player" : "players"}
        </span>
      </div>
      <button type="button" className="btn btn-primary btn-block" onClick={() => onBook(station)}>
        Book station
      </button>
    </article>
  );
}
