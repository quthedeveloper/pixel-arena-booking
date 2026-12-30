import type { ReactNode } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import BackToTop from "./components/BackToTop";
import { Spinner } from "./components/Feedback";
import Header from "./components/Header";
import { useAuth } from "./context/AuthContext";
import Admin from "./pages/Admin";
import BookingPage from "./pages/BookingPage";
import Home from "./pages/Home";
import Login from "./pages/Login";
import MyBookings from "./pages/MyBookings";
import Register from "./pages/Register";

function ProtectedRoute({
  children,
  adminOnly = false,
}: {
  children: ReactNode;
  adminOnly?: boolean;
}) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner label="Checking your session…" />;
  if (!user) {
    return (
      <Navigate to="/login" replace state={{ returnTo: location.pathname }} />
    );
  }
  if (adminOnly && user.role !== "admin") {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function NotFound() {
  return (
    <section className="container section">
      <div className="feedback">
        <h1>Page not found</h1>
        <p>That page does not exist at Pixel Arena.</p>
        <Link to="/" className="btn btn-primary">
          Back to stations
        </Link>
      </div>
    </section>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const isAuthPage = pathname === "/login" || pathname === "/register";
  return (
    <div className="app-shell">
      {!isAuthPage && <Header />}
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/book/:stationId" element={<BookingPage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/my-bookings"
            element={
              <ProtectedRoute>
                <MyBookings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute adminOnly>
                <Admin />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!isAuthPage && (
      <footer className="site-footer">
        <div className="container footer-inner">
          <span>
            Pixel<span className="text-lime">Arena</span>
          </span>
          <span>Open daily 09:00 – 22:00 · Book by the hour, pay at the desk or Mobile Money.</span>
          <nav className="footer-nav" aria-label="Footer">
            <Link to="/">Stations</Link>
            <Link to="/my-bookings">My bookings</Link>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </nav>
        </div>
      </footer>
      )}
      <BackToTop />
    </div>
  );
}
