import { Link } from "react-router-dom";
import { useSettings } from "../../hooks/useStore";
import Icon from "../common/Icon";
import NewsletterForm from "./NewsletterForm";

export default function Footer() {
  const s = useSettings();
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <Link to="/" className="logo logo-light">
            <span className="logo-mark"><Icon name="compass" size={22} /></span> {s.siteName}
          </Link>
          <p>{s.tagline}</p>
          <div className="social">
            <a href={s.facebook} target="_blank" rel="noreferrer">Facebook</a>
            <a href={s.instagram} target="_blank" rel="noreferrer">Instagram</a>
            <a href={s.x} target="_blank" rel="noreferrer">X</a>
          </div>
        </div>
        <div>
          <h4>Quick Links</h4>
          <Link to="/">Home</Link>
          <Link to="/tours">Tours</Link>
          <Link to="/destinations">Destinations</Link>
          <Link to="/about">About</Link>
        </div>
        <div>
          <h4>Support</h4>
          <Link to="/contact">Contact Us</Link>
          <Link to="/forgot-password">Forgot Password</Link>
          <Link to="/dashboard/bookings">My Bookings</Link>
          <Link to="/login">Login</Link>
        </div>
        <div>
          <h4>Contact</h4>
          <p><Icon name="mail" size={14} /> <a href={`mailto:${s.contactEmail}`}>{s.contactEmail}</a></p>
          <p><Icon name="phone" size={14} /> <a href={`tel:${String(s.contactPhone || "").replace(/[^\d+]/g, "")}`}>{s.contactPhone}</a></p>
          <p><Icon name="pin" size={14} /> {s.address}</p>
          <h4 className="mt">Newsletter</h4>
          <NewsletterForm compact />
        </div>
      </div>
      <div className="footer-bottom">
        <div className="container">© {new Date().getFullYear()} {s.siteName}. All rights reserved.</div>
      </div>
    </footer>
  );
}
