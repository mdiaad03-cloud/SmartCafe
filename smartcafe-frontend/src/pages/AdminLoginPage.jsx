import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import Button from "../components/ui/Button";
import { isAdmin, login } from "../services/authService";
import { useI18n } from "../i18n";

const inputClass =
  "w-full min-h-[44px] rounded-xl border border-line bg-white px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral";

function AdminLoginPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const from = location.state && location.state.from ? location.state.from : "/dashboard";

  if (isAdmin()) {
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!email.trim() || !password) {
      setError("login.missing");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const user = await login(email, password);

      if (user.role !== "ADMIN") {
        setError("login.forbidden");
        return;
      }

      navigate(from, { replace: true });
    } catch (err) {
      setError(
        err.response && err.response.status === 401
          ? "login.invalid"
          : "login.unreachable"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container py-16 flex justify-center">
      <section className="w-full max-w-md rounded-[28px] bg-white border border-line p-6 shadow-sm">
        <h1 className="font-display text-2xl font-extrabold text-ink mb-1">{t("login.title")}</h1>
        <p className="text-xs text-muted mb-5">{t("login.subtitle")}</p>

        {error && (
          <p role="alert" className="mb-4 rounded-xl px-3 py-2 text-xs bg-pink text-ink">
            {t(error)}
          </p>
        )}

        <form onSubmit={handleSubmit} noValidate aria-label={t("login.title")} className="space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-xs font-semibold text-ink mb-1">
              {t("login.email")}
            </label>
            <input
              id="admin-email"
              type="email"
              dir="ltr"
              className={`${inputClass} rtl:text-right`}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="block text-xs font-semibold text-ink mb-1">
              {t("login.password")}
            </label>
            <input
              id="admin-password"
              type="password"
              dir="ltr"
              className={`${inputClass} rtl:text-right`}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
            />
          </div>

          <Button type="submit" disabled={loading} className="w-full min-h-[44px] disabled:opacity-60 disabled:cursor-not-allowed">
            {loading ? t("login.submitting") : t("login.submit")}
          </Button>
        </form>
      </section>
    </div>
  );
}

export default AdminLoginPage;
