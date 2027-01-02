import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ErrorNote, PasswordField, primaryButton, TextField } from "../components/Dashboard/ui";
import { errorKey } from "../components/Dashboard/errors";
import { getRole, login, STAFF_ROLES } from "../services/authService";
import { useI18n } from "../i18n";

// The platform owner lands on the platform page, every other role on the dashboard.
const homeOf = (role) => (role === "SUPER_ADMIN" ? "/super" : "/dashboard");

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const from = location.state?.from;
  const role = getRole();

  if (STAFF_ROLES.includes(role)) {
    return <Navigate to={from || homeOf(role)} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("own.auth.missing");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const view = await login(email, password);
      navigate(from || homeOf(view.role), { replace: true });
    } catch (err) {
      setError(err.response?.status === 401 ? "own.auth.invalid" : errorKey(err));
      setLoading(false);
    }
  }

  return (
    <>
      <div className="container max-md:!px-4 flex justify-center py-10 md:py-16">
        <section className="w-full max-w-md rounded-[28px] bg-white border border-line p-6 shadow-sm">
          <h1 className="font-display text-2xl font-extrabold text-ink">{t("own.auth.loginTitle")}</h1>
          <p className="mb-5 text-sm text-muted">{t("own.auth.loginSub")}</p>
          <ErrorNote>{error && t(error)}</ErrorNote>
          <form onSubmit={handleSubmit} noValidate aria-label={t("own.auth.loginTitle")} className="space-y-4">
            <TextField label={t("own.auth.email")} type="email" dir="ltr" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
            <PasswordField id="login-password" label={t("own.auth.password")} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="submit" disabled={loading} className={`${primaryButton} w-full`}>
              {t(loading ? "own.auth.submitting" : "own.auth.submit")}
            </button>
          </form>
          <p className="mt-4 text-sm text-ink">
            {t("own.auth.noAccount")}{" "}
            <Link to="/signup" className="inline-flex items-center min-h-[44px] font-bold underline">{t("own.auth.signupLink")}</Link>
          </p>
        </section>
      </div>
    </>
  );
}

export default LoginPage;
