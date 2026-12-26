import { useState } from "react";
import { subscribeNewsletter } from "../../services/api";

export default function NewsletterForm({ compact = false }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState({ type: "", text: "" });
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setState({ type: "error", text: "Enter a valid email address." });
      return;
    }

    setSubmitting(true);
    setState({ type: "", text: "" });
    try {
      const response = await subscribeNewsletter(email.trim());
      setState({ type: "success", text: response.message });
      setEmail("");
    } catch (err) {
      setState({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className={`newsletter-form ${compact ? "compact" : ""}`} onSubmit={submit} noValidate aria-busy={submitting}>
      <label htmlFor={compact ? "nl-footer" : "nl-home"} className="sr-only">Email address</label>
      <div className="newsletter-row">
        <input id={compact ? "nl-footer" : "nl-home"} type="email" maxLength={254} required placeholder="Your email address" value={email}
          disabled={submitting} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn btn-gold" type="submit" disabled={submitting}>{submitting ? "Subscribing…" : "Subscribe"}</button>
      </div>
      {state.text && <p className={`form-msg ${state.type}`} role={state.type === "error" ? "alert" : "status"}>{state.text}</p>}
    </form>
  );
}
