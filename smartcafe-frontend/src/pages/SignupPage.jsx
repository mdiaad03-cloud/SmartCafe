import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ErrorNote, PasswordField, primaryButton, TextField } from "../components/Dashboard/ui";
import { errorKey } from "../components/Dashboard/errors";
import { signup } from "../services/signupService";
import { autoDir } from "../utils/dir";
import { useI18n } from "../i18n";

const EMPTY = { cafeName: "", ownerName: "", phone: "", email: "", password: "", website: "" };

function problem(form) {
  if (!form.cafeName.trim()) return "own.signup.errCafe";
  if (!form.ownerName.trim()) return "own.signup.errOwner";
  if (!/^\+?\d{10,15}$/.test(form.phone.replace(/[\s()-]/g, ""))) return "own.signup.errPhone";
  if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return "own.signup.errEmail";
  return form.password.length < 8 || form.password.length > 72 ? "own.signup.errPassword" : null;
}

function SignupPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  async function handleSubmit(event) {
    event.preventDefault();
    const invalid = problem(form);
    if (invalid) {
      setError(invalid);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await signup({
        ...form,
        cafeName: form.cafeName.trim(),
        ownerName: form.ownerName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
      });
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(errorKey(err, "own.signup.failed"));
      setLoading(false);
    }
  }

  const link = "inline-flex items-center justify-center min-h-[44px] min-w-[44px] font-bold underline";

  return (
    <>
      <div className="container max-md:!px-4 flex justify-center py-8 md:py-14">
        <section className="w-full max-w-md rounded-[28px] bg-white border border-line p-6 shadow-sm">
          <h1 className="font-display text-2xl font-extrabold text-ink">{t("own.signup.title")}</h1>
          <p className="mb-5 text-sm text-muted">{t("own.signup.sub")}</p>
          <form onSubmit={handleSubmit} noValidate aria-label={t("own.signup.title")} className="space-y-4">
            <TextField label={t("own.signup.cafe")} value={form.cafeName} dir={autoDir(form.cafeName)} maxLength={80} autoComplete="organization" onChange={set("cafeName")} />
            <TextField label={t("own.signup.owner")} value={form.ownerName} dir={autoDir(form.ownerName)} maxLength={80} autoComplete="name" onChange={set("ownerName")} />
            <TextField label={t("own.signup.phone")} type="tel" inputMode="tel" dir="ltr" autoComplete="tel" maxLength={20} value={form.phone} onChange={set("phone")} />
            <TextField label={t("own.auth.email")} type="email" dir="ltr" autoComplete="email" value={form.email} onChange={set("email")} />
            <PasswordField
              id="signup-password"
              label={t("own.auth.password")}
              help={t("own.signup.passwordHelp")}
              autoComplete="new-password"
              maxLength={72}
              value={form.password}
              onChange={set("password")}
            />
            {/* Honeypot: people never see it, form-filling bots do. */}
            <div aria-hidden="true" className="sr-only">
              <label>
                {t("own.signup.website")}
                <input name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
              </label>
            </div>
            <ErrorNote>{error && t(error)}</ErrorNote>
            <button type="submit" disabled={loading} className={`${primaryButton} w-full`}>
              {t(loading ? "own.signup.submitting" : "own.signup.submit")}
            </button>
          </form>
          <p className="mt-3 text-xs text-muted">
            {t("own.signup.terms")} <Link to="/terms" className={link}>{t("own.signup.termsLink")}</Link> {t("own.signup.and")}{" "}
            <Link to="/privacy" className={link}>{t("own.signup.privacyLink")}</Link>.
          </p>
          <p className="text-sm text-ink">
            {t("own.signup.haveAccount")} <Link to="/login" className={link}>{t("own.site.login")}</Link>
          </p>
        </section>
      </div>
    </>
  );
}

export default SignupPage;
