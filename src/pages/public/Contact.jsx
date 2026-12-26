import { useState } from "react";
import { useSettings } from "../../hooks/useStore";
import { useAuth } from "../../context/AuthContext";
import { Field } from "../../components/common/common";
import Icon from "../../components/common/Icon";
import { sendContactMessage } from "../../services/api";

export default function Contact() {
  const s = useSettings();
  const { user } = useAuth();
  const [form, setForm] = useState({ name: user?.name || "", email: user?.email || "", subject: "", message: "" });
  const [status, setStatus] = useState({ type: "", text: "" });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const set = (key) => (event) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    const validationErrors = {};
    if (form.name.trim().length < 2 || form.name.trim().length > 100) validationErrors.name = "Enter a name between 2 and 100 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) validationErrors.email = "Enter a valid email address.";
    if (form.subject.trim().length < 3 || form.subject.trim().length > 200) validationErrors.subject = "Enter a subject between 3 and 200 characters.";
    if (form.message.trim().length < 10 || form.message.trim().length > 2000) validationErrors.message = "Message must be between 10 and 2000 characters.";
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length) {
      setStatus({ type: "error", text: "Please correct the highlighted fields." });
      return;
    }

    setSubmitting(true);
    setStatus({ type: "", text: "" });
    try {
      const response = await sendContactMessage({
        name: form.name.trim(),
        email: form.email.trim(),
        subject: form.subject.trim(),
        message: form.message.trim(),
      });
      setStatus({ type: "success", text: response.message });
      setForm((f) => ({ ...f, subject: "", message: "" }));
    } catch (err) {
      setStatus({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="page-banner"><div className="container"><h1>Contact Us</h1><p>Questions about a trip? We are happy to help.</p></div></section>
      <section className="section">
        <div className="container two-col">
          <div>
            <h2>Get in touch</h2>
            <p className="muted">Contact details below are placeholders you can change from the admin settings.</p>
            <ul className="contact-list">
              <li><Icon name="mail" /> <a href={`mailto:${s.contactEmail}`}>{s.contactEmail}</a></li>
              <li><Icon name="phone" /> <a href={`tel:${String(s.contactPhone || "").replace(/[^\d+]/g, "")}`}>{s.contactPhone}</a></li>
              <li><Icon name="pin" /> {s.address}</li>
            </ul>
          </div>
          <form className="form-card" onSubmit={submit} noValidate aria-busy={submitting}>
            <Field label="Your name" htmlFor="c-name" error={errors.name}><input id="c-name" value={form.name} onChange={set("name")} autoComplete="name" minLength={2} maxLength={100} required disabled={submitting} /></Field>
            <Field label="Email" htmlFor="c-email" error={errors.email}><input id="c-email" type="email" value={form.email} onChange={set("email")} autoComplete="email" maxLength={254} required disabled={submitting} /></Field>
            <Field label="Subject" htmlFor="c-subject" error={errors.subject}><input id="c-subject" value={form.subject} onChange={set("subject")} minLength={3} maxLength={200} required disabled={submitting} /></Field>
            <Field label="Message" htmlFor="c-msg" error={errors.message}><textarea id="c-msg" rows="5" value={form.message} onChange={set("message")} minLength={10} maxLength={2000} required disabled={submitting} /></Field>
            {status.text && <p className={`form-msg ${status.type}`} role={status.type === "error" ? "alert" : "status"}>{status.text}</p>}
            <button className="btn btn-primary" type="submit" disabled={submitting}>{submitting ? "Sending…" : "Send message"}</button>
          </form>
        </div>
      </section>
    </>
  );
}
