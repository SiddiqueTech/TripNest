import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { confirmPasswordReset, requestPasswordReset } from "../../services/db";
import { Field } from "../../components/common/common";
import Icon from "../../components/common/Icon";

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <section className="auth-page">
      <div className="auth-card">
        <Link to="/" className="logo"><span className="logo-mark"><Icon name="compass" size={22} /></span> TripNest</Link>
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
        {children}
        <p className="auth-foot">{footer}</p>
      </div>
    </section>
  );
}

const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

export function Login() {
  const { user, isAdmin, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((current) => ({ ...current, [k]: "", form: "" }));
  };

  if (user) return <Navigate to={isAdmin ? "/admin" : from || "/dashboard"} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const next = {};
    if (!validEmail(form.email.trim())) next.email = "Enter a valid email address";
    if (!form.password) next.password = "Enter your password";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const u = await login(form.email.trim().toLowerCase(), form.password);
      navigate(u.role === "admin" ? "/admin" : from || "/dashboard", { replace: true });
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to manage your bookings and saved tours."
      footer={<>New to TripNest? <Link to="/signup" state={location.state}>Create an account</Link></>}>
      <form onSubmit={submit} noValidate>
        <Field label="Email" htmlFor="l-email" error={errors.email}><input id="l-email" type="email" autoComplete="email" maxLength={254} required value={form.email} onChange={set("email")} /></Field>
        <Field label="Password" htmlFor="l-pass" error={errors.password}><input id="l-pass" type="password" autoComplete="current-password" required value={form.password} onChange={set("password")} /></Field>
        {errors.form && <p className="form-msg error" role="alert">{errors.form}</p>}
        <div className="row-between"><span /><Link to="/forgot-password" className="small">Forgot password?</Link></div>
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
      </form>
    </AuthShell>
  );
}

export function Signup() {
  const { user, signup } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
  const toast = useToast();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((current) => ({ ...current, [k]: "", form: "" }));
  };

  if (user) return <Navigate to={from || "/dashboard"} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const next = {};
    if (form.name.trim().length < 2 || form.name.trim().length > 80) next.name = "Enter a name between 2 and 80 characters";
    if (!validEmail(form.email.trim())) next.email = "Enter a valid email address";
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/\d/.test(form.password)) next.password = "At least 8 characters with a letter and a number";
    if (form.confirmPassword !== form.password) next.confirmPassword = "Passwords do not match";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await signup({ ...form, name: form.name.trim(), email: form.email.trim().toLowerCase() });
      toast.success("Account created. Welcome to TripNest!");
      navigate(from || "/dashboard", { replace: true });
    } catch (err) {
      setErrors({ form: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Create your account" subtitle="Join TripNest to book tours and save your favourites."
      footer={<>Already have an account? <Link to="/login" state={location.state}>Log in</Link></>}>
      <form onSubmit={submit} noValidate>
        <Field label="Full name" htmlFor="s-name" error={errors.name}><input id="s-name" autoComplete="name" minLength={2} maxLength={80} required value={form.name} onChange={set("name")} /></Field>
        <Field label="Email" htmlFor="s-email" error={errors.email}><input id="s-email" type="email" autoComplete="email" maxLength={254} required value={form.email} onChange={set("email")} /></Field>
        <Field label="Password" htmlFor="s-pass" error={errors.password}><input id="s-pass" type="password" autoComplete="new-password" value={form.password} onChange={set("password")} /></Field>
        <Field label="Confirm password" htmlFor="s-pass2" error={errors.confirmPassword}><input id="s-pass2" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set("confirmPassword")} /></Field>
        {errors.form && <p className="form-msg error" role="alert">{errors.form}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Creating…" : "Sign up"}</button>
      </form>
    </AuthShell>
  );
}

export function ForgotPassword() {
  const navigate = useNavigate();
  const toast = useToast();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [devCode, setDevCode] = useState("");
  const [form, setForm] = useState({ code: "", newPassword: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const request = (e) => {
    e.preventDefault();
    setError("");
    try {
      setDevCode(requestPasswordReset(email));
      setStep(2);
    } catch (err) { setError(err.message); }
  };
  const confirm = async (e) => {
    e.preventDefault();
    setError("");
    try {
      await confirmPasswordReset({ email, ...form });
      toast.success("Password updated. You can log in now.");
      navigate("/login");
    } catch (err) { setError(err.message); }
  };

  return (
    <AuthShell title="Reset your password" subtitle={step === 1 ? "Enter your account email to get a reset code." : "Enter the code and choose a new password."}
      footer={<Link to="/login">Back to login</Link>}>
      {step === 1 ? (
        <form onSubmit={request} noValidate>
          <Field label="Email" htmlFor="f-email"><input id="f-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          {error && <p className="form-msg error" role="alert">{error}</p>}
          <button className="btn btn-primary btn-block">Get reset code</button>
        </form>
      ) : (
        <form onSubmit={confirm} noValidate>
          <div className="dev-note">
            <strong>Development mode:</strong> no email provider is connected, so no email was sent. Your code is
            <code>{devCode}</code> (valid for 15 minutes).
          </div>
          <Field label="Reset code" htmlFor="f-code"><input id="f-code" inputMode="numeric" value={form.code} onChange={set("code")} /></Field>
          <Field label="New password" htmlFor="f-new"><input id="f-new" type="password" autoComplete="new-password" value={form.newPassword} onChange={set("newPassword")} /></Field>
          <Field label="Confirm new password" htmlFor="f-new2"><input id="f-new2" type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set("confirmPassword")} /></Field>
          {error && <p className="form-msg error" role="alert">{error}</p>}
          <button className="btn btn-primary btn-block">Reset password</button>
        </form>
      )}
    </AuthShell>
  );
}

export function AdminLogin() {
  const { user, isBackendAdmin, adminLogin } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  if (user && isBackendAdmin) return <Navigate to="/admin" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await adminLogin(form.email, form.password);
      navigate("/admin", { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Admin sign in" subtitle="Authorized staff only." footer={<Link to="/">← Back to website</Link>}>
      <form onSubmit={submit} noValidate>
        <Field label="Admin email" htmlFor="a-email"><input id="a-email" type="email" autoComplete="username" value={form.email} onChange={set("email")} /></Field>
        <Field label="Password" htmlFor="a-pass"><input id="a-pass" type="password" autoComplete="current-password" value={form.password} onChange={set("password")} /></Field>
        {error && <p className="form-msg error" role="alert">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </AuthShell>
  );
}
