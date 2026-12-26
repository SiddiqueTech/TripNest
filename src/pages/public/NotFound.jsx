import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="container section not-found">
      <h1>404</h1>
      <h2>Page not found</h2>
      <p className="muted">The page you are looking for does not exist or has moved.</p>
      <Link to="/" className="btn btn-primary">Back to Home</Link>
    </div>
  );
}
