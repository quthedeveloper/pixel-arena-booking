import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AUTH_IMAGE } from "../images";

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

/** Full-screen split auth: photo panel left, dark form panel right, no site header/footer. */
export default function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  const [imageOk, setImageOk] = useState(true);

  return (
    <section className="auth-split-page">
      <div className="auth-split-card">
        <div className="auth-split-photo">
          {imageOk && (
            <img
              src={AUTH_IMAGE}
              alt=""
              onError={() => setImageOk(false)}
            />
          )}
          <div className="auth-split-photo-shade" aria-hidden />
          <Link to="/" className="auth-back-home">
            ← Back to home
          </Link>
          <Link to="/" className="auth-split-wordmark">
            pixel<span className="auth-split-dot">·</span>arena
          </Link>
          <div className="auth-split-photo-copy">
            <p className="auth-split-headline">Your station is waiting.</p>
            <p className="auth-split-caption">
              PS5, Xbox, PC, VR and racing rigs — booked by the hour.
            </p>
          </div>
        </div>
        <div className="auth-split-panel">
          <div className="auth-split-inner">
            <h1>{title}</h1>
            <p className="auth-split-subtitle">{subtitle}</p>
            {children}
          </div>
        </div>
      </div>
    </section>
  );
}
