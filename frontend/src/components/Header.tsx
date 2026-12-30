import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Gamepad2, LogOut, Menu, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

export default function Header() {
  const { user, loading, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const overlay = pathname === "/";
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleLogout() {
    setMenuOpen(false);
    await logout();
    toast.success("You have been logged out");
    navigate("/");
  }

  const links = (
    <>
      <NavLink to="/" end onClick={() => setMenuOpen(false)}>
        Stations
      </NavLink>
      {user?.role === "customer" && (
        <NavLink to="/my-bookings" onClick={() => setMenuOpen(false)}>
          My bookings
        </NavLink>
      )}
      {user?.role === "admin" && (
        <NavLink to="/admin" onClick={() => setMenuOpen(false)}>
          Admin
        </NavLink>
      )}
    </>
  );

  return (
    <header className={`site-header${overlay ? " header-overlay" : ""}`}>
      <div className={`${overlay ? "wide" : "container"} header-inner`}>
        <Link to="/" className="wordmark" aria-label="Pixel Arena home">
          <span className="wordmark-icon">
            <Gamepad2 size={20} aria-hidden />
          </span>
          Pixel<span className="wordmark-accent">Arena</span>
        </Link>

        <nav className="main-nav" aria-label="Main">
          {links}
        </nav>

        <div className="header-actions">
          {loading ? (
            <span className="header-loading" aria-label="Checking session" />
          ) : user ? (
            <>
              <span className="header-user">{user.name}</span>
              <button type="button" className="btn btn-ghost btn-small" onClick={handleLogout}>
                <LogOut size={16} aria-hidden /> Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-small">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary btn-small">
                Register
              </Link>
            </>
          )}
          <button
            type="button"
            className="menu-button"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="mobile-nav" aria-label="Mobile">
          {links}
          {!loading && !user && (
            <>
              <NavLink to="/login" onClick={() => setMenuOpen(false)}>
                Login
              </NavLink>
              <NavLink to="/register" onClick={() => setMenuOpen(false)}>
                Register
              </NavLink>
            </>
          )}
          {!loading && user && (
            <button type="button" className="mobile-nav-logout" onClick={handleLogout}>
              Logout ({user.name})
            </button>
          )}
        </nav>
      )}
    </header>
  );
}
