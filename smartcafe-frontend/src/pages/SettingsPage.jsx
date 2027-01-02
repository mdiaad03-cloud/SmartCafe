import { useEffect, useState } from "react";
import { useDashboard } from "../components/Dashboard/context";
import { errorKey } from "../components/Dashboard/errors";
import { publicOrigin, supportLink } from "../components/Dashboard/format";
import { cardClass, ErrorNote, PageHead, PasswordField, primaryButton, secondaryButton, TextField } from "../components/Dashboard/ui";
import { getSettings, saveSettings } from "../services/settingsService";
import { uploadImage } from "../services/menuAdminService";
import { ADMIN_ROLES, changePassword, hasRole, isSupport } from "../services/authService";
import { preparePhoto } from "../utils/image";
import { assetUrl } from "../utils/assets";
import { readableAccent } from "../utils/contrast";
import { dayMonthYear } from "../utils/date";
import { autoDir } from "../utils/dir";
import { useI18n } from "../i18n";

const DEFAULT_COLOR = "#F25A3C";

const toForm = (s) => ({
  name: s.name || "",
  nameAr: s.nameAr || "",
  phone: s.phone || "",
  whatsapp: s.whatsapp || "",
  dailyMessage: s.dailyMessage === true,
  logo: s.logo || null,
  accentColor: s.accentColor || null,
  rate: String(Math.round((s.serviceRate || 0) * 1000) / 10),
  instapayHandle: s.instapayHandle || "",
  bookingEnabled: Boolean(s.bookingEnabled),
});

function CopyLink({ label, url }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard access: the link is on screen to copy by hand.
    }
  }

  return (
    <div className="flex items-center gap-2 border-t border-dashed border-line py-2">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-ink">{label}</p>
        <a href={url} target="_blank" rel="noreferrer" dir="ltr" className="flex items-center min-h-[44px] text-xs text-muted break-all underline rtl:justify-end">
          {url}
        </a>
      </div>
      <button type="button" onClick={copy} aria-label={t("own.set.copyName", { name: label })} className={`${secondaryButton} shrink-0`}>
        {t(copied ? "own.copied" : "own.copy")}
      </button>
    </div>
  );
}

function SubscriptionCard({ subscription }) {
  const { t, lang } = useI18n();
  const state = subscription.status === "SUSPENDED"
    ? "SUSPENDED"
    : subscription.active === false
      ? "EXPIRED"
      : subscription.trial
        ? "TRIAL"
        : "ACTIVE";
  const badgeColor = state === "ACTIVE" ? "bg-mint" : state === "TRIAL" ? "bg-lavender" : "bg-pink";
  const name = (lang === "ar" && subscription.nameAr) || subscription.name || subscription.slug || "";
  const whatsapp = supportLink(t("own.set.subMessage", { cafe: name }));

  return (
    <section aria-label={t("own.set.subTitle")} className={`${cardClass} space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-extrabold text-ink">{t("own.set.subTitle")}</h2>
        <span className={`rounded-full px-3 py-1 text-xs font-bold text-ink ${badgeColor}`}>
          {t(`own.super.${state}`)}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted">{t("own.set.subPlan")}</dt>
          <dd className="font-bold text-ink">{t(`own.super.${subscription.plan}`)}</dd>
        </div>
        {subscription.paidUntil && (
          <div>
            <dt className="text-xs text-muted">{t("own.set.subEnds")}</dt>
            <dd dir="ltr" className="font-bold text-ink rtl:text-right">{dayMonthYear(subscription.paidUntil)}</dd>
          </div>
        )}
      </dl>
      {typeof subscription.daysLeft === "number" && (
        <p className="text-xs font-semibold text-muted">
          {subscription.daysLeft >= 0
            ? t("own.set.subDaysLeft", { n: subscription.daysLeft })
            : t("own.set.subDaysOver", { n: Math.abs(subscription.daysLeft) })}
        </p>
      )}
      <p className="rounded-xl bg-cream px-3 py-2 text-xs leading-6 text-ink">{t("own.set.subHow")}</p>
      {whatsapp && (
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={`${primaryButton} w-full`}>
          {t("own.set.subSend")}
        </a>
      )}
    </section>
  );
}

function CafeSettings() {
  const { t } = useI18n();
  const { reloadCafe } = useDashboard();
  const [form, setForm] = useState(null);
  const [slug, setSlug] = useState("");
  const [subscription, setSubscription] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getSettings(controller.signal)
      .then((data) => {
        setForm(toForm(data));
        setSlug(data.slug);
        setSubscription(data.plan ? data : null);
      })
      .catch(() => !controller.signal.aborted && setLoadFailed(true));
    return () => controller.abort();
  }, []);

  if (loadFailed) return <ErrorNote>{t("own.set.loadError")}</ErrorNote>;
  if (!form) return <p className="text-sm text-muted">{t("own.loading")}</p>;

  const update = (patch) => {
    setSaved(false);
    setForm((current) => ({ ...current, ...patch }));
  };
  const set = (field) => (e) => update({ [field]: e.target.value });

  async function pickLogo(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      let blob;
      try {
        blob = await preparePhoto(file);
      } catch {
        setError("own.set.logoBad");
        return;
      }
      const { url } = await uploadImage(blob);
      update({ logo: url });
    } catch (err) {
      setError(errorKey(err, "own.set.saveError"));
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const rate = Number(form.rate);
    if (!form.name.trim() && !form.nameAr.trim()) {
      setError("own.set.nameNeed");
      return;
    }
    if (form.rate.trim() === "" || !(rate >= 0 && rate <= 30)) {
      setError("own.set.rateBad");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveSettings({
        name: form.name.trim() || form.nameAr.trim(),
        nameAr: form.nameAr.trim(),
        phone: form.phone.trim(),
        // Left out when sending is off, so the server keeps the saved number.
        ...(form.dailyMessage && { whatsapp: form.whatsapp.trim() }),
        logo: form.logo,
        accentColor: form.accentColor,
        serviceRate: Math.round(rate * 100) / 10000,
        instapayHandle: form.instapayHandle.trim(),
        bookingEnabled: form.bookingEnabled,
      });
      setSaved(true);
      reloadCafe();
    } catch (err) {
      setError(errorKey(err, "own.set.saveError"));
    } finally {
      setSaving(false);
    }
  }

  const color = form.accentColor || DEFAULT_COLOR;

  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start [&>*]:min-w-0">
      <form onSubmit={handleSubmit} noValidate aria-label={t("own.set.cafe")} className={`${cardClass} space-y-4`}>
        <h2 className="font-display text-lg font-extrabold text-ink">{t("own.set.cafe")}</h2>
        <div className="flex flex-wrap items-center gap-3">
          {form.logo ? (
            <img src={assetUrl(form.logo)} alt={t("own.set.logoPreview")} className="w-20 h-20 rounded-2xl object-cover border border-line" />
          ) : (
            <span aria-hidden="true" className="w-20 h-20 rounded-2xl border border-dashed border-line bg-cream" />
          )}
          <label className={`${secondaryButton} focus-within:ring-2 focus-within:ring-coral`}>
            {t(uploading ? "own.saving" : form.logo ? "own.set.replaceLogo" : "own.set.addLogo")}
            <input type="file" accept="image/*" onChange={pickLogo} disabled={uploading} aria-label={t("own.set.logo")} className="sr-only" />
          </label>
          {form.logo && (
            <button type="button" onClick={() => update({ logo: null })} className={secondaryButton}>
              {t("own.set.removeLogo")}
            </button>
          )}
        </div>
        <TextField label={t("own.set.nameAr")} value={form.nameAr} dir={autoDir(form.nameAr)} maxLength={80} onChange={set("nameAr")} />
        <TextField label={t("own.set.nameEn")} value={form.name} dir={autoDir(form.name)} maxLength={80} onChange={set("name")} />
        <TextField label={t("own.set.phone")} type="tel" inputMode="tel" dir="ltr" value={form.phone} maxLength={20} onChange={set("phone")} />
        {form.dailyMessage && (
          <TextField label={t("own.set.whatsapp")} help={t("own.set.whatsappHelp")} type="tel" inputMode="tel" dir="ltr" value={form.whatsapp} maxLength={20} onChange={set("whatsapp")} />
        )}
        <TextField label={t("own.set.rate")} dir="ltr" inputMode="decimal" value={form.rate} onChange={set("rate")} />
        <TextField label={t("own.set.instapay")} dir="ltr" value={form.instapayHandle} maxLength={60} onChange={set("instapayHandle")} />

        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-xs font-semibold text-ink">
            {t("own.set.color")}
            <input
              type="color"
              value={color.toLowerCase()}
              onChange={(e) => update({ accentColor: e.target.value.toUpperCase() })}
              className="mt-1 block w-20 h-11 rounded-xl border border-line bg-white cursor-pointer"
            />
          </label>
          {form.accentColor && (
            <button type="button" onClick={() => update({ accentColor: null })} className={secondaryButton}>
              {t("own.set.colorDefault")}
            </button>
          )}
        </div>
        <div className="rounded-2xl border border-dashed border-line p-3">
          <p className="text-[11px] text-muted mb-2">{t("own.set.preview")}</p>
          <span data-testid="accent-preview" className="inline-flex items-center min-h-[44px] rounded-full px-5 text-sm font-semibold text-white" style={{ backgroundColor: readableAccent(color) || DEFAULT_COLOR }}>
            {t("own.set.previewButton")}
          </span>
        </div>

        <label className="flex items-center gap-3 min-h-[44px] text-sm text-ink cursor-pointer">
          <input type="checkbox" checked={form.bookingEnabled} onChange={(e) => update({ bookingEnabled: e.target.checked })} className="w-4 h-4 accent-coral" />
          {t("own.set.booking")}
        </label>

        <ErrorNote>{error && t(error)}</ErrorNote>
        {saved && <p role="status" className="rounded-xl bg-mint px-3 py-2 text-sm text-ink">{t("own.saved")}</p>}
        <button type="submit" disabled={saving || uploading} className={primaryButton}>
          {t(saving ? "own.saving" : "own.save")}
        </button>
      </form>

      {(slug || subscription) && (
        <div className="space-y-4">
          {subscription && <SubscriptionCard subscription={subscription} />}
          {slug && (
            <section className={cardClass}>
              <h2 className="font-display text-lg font-extrabold text-ink mb-2">{t("own.set.links")}</h2>
              <CopyLink label={t("own.set.linkMenu")} url={`${publicOrigin()}/c/${slug}`} />
              {form.bookingEnabled && <CopyLink label={t("own.set.linkBooking")} url={`${publicOrigin()}/c/${slug}/booking`} />}
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function PasswordForm() {
  const { t } = useI18n();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setDone(false);
    if (!current || next.length < 8 || next.length > 72) {
      setError("own.staff.passwordShort");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setDone(true);
    } catch (err) {
      const refused = [400, 403].includes(err.response?.status);
      setError(errorKey(err, refused ? "own.err.password" : undefined));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-label={t("own.set.password")} className={`${cardClass} space-y-4 max-w-md`}>
      <h2 className="font-display text-lg font-extrabold text-ink">{t("own.set.password")}</h2>
      <PasswordField id="current-password" label={t("own.set.current")} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
      <PasswordField
        id="new-password"
        label={t("own.set.new")}
        help={t("own.signup.passwordHelp")}
        autoComplete="new-password"
        maxLength={72}
        value={next}
        onChange={(e) => setNext(e.target.value)}
      />
      <ErrorNote>{error && t(error)}</ErrorNote>
      {done && <p role="status" className="rounded-xl bg-mint px-3 py-2 text-sm text-ink">{t("own.set.changed")}</p>}
      <button type="submit" disabled={saving} className={primaryButton}>{t("own.set.change")}</button>
    </form>
  );
}

function SettingsPage() {
  const { t } = useI18n();

  return (
    <div>
      <PageHead title={t("own.set.title")} />
      <div className="space-y-4">
        {hasRole(ADMIN_ROLES) && <CafeSettings />}
        {!isSupport() && <PasswordForm />}
      </div>
    </div>
  );
}

export default SettingsPage;
