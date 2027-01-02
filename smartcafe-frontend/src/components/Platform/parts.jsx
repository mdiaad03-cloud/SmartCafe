import { useI18n } from "../../i18n";
import { inputClass, secondaryButton } from "../Dashboard/ui";
import { waLink } from "../Dashboard/format";
import { cafeName, cafeState, PLAN_PRICE, renewalText } from "./cafes";

const STATE_STYLE = { ACTIVE: "bg-mint", TRIAL: "bg-lavender", EXPIRED: "bg-peach", SUSPENDED: "bg-pink", DEMO: "bg-sky" };

export function StatePill({ cafe }) {
  const { t } = useI18n();
  const state = cafeState(cafe);
  return <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold text-ink ${STATE_STYLE[state]}`}>{t(`own.super.${state}`)}</span>;
}

export function LetterAvatar({ text, className = "bg-cream text-ink" }) {
  return (
    <span aria-hidden="true" className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full font-display text-lg font-extrabold ${className}`}>
      {text.trim().charAt(0).toUpperCase()}
    </span>
  );
}

export function StatTile({ label, value, children }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-display text-xl sm:text-2xl font-extrabold text-ink">{value}</p>
      {children && <p className="mt-1 text-xs text-muted">{children}</p>}
    </div>
  );
}

// Nothing when the cafe has no phone.
export function WhatsAppLink({ cafe }) {
  const { t, lang } = useI18n();
  if (!cafe.phone) return null;
  const name = cafeName(cafe, lang);
  const reminder = renewalText(cafe, lang);
  return (
    <a
      href={waLink(cafe.phone, reminder && t(...reminder))}
      target="_blank"
      rel="noreferrer"
      aria-label={reminder ? `${t("own.super.remind")}: ${name}` : t("own.super.whatsappName", { name })}
      className={secondaryButton}
    >
      {t(reminder ? "own.super.remind" : "own.super.whatsapp")}
    </a>
  );
}

export function PlanSelect({ value, onChange, help }) {
  const { t } = useI18n();
  return (
    <label className="block text-xs font-semibold text-ink">
      {t("own.super.plan")}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={`${inputClass} mt-1 font-normal`}>
        {Object.keys(PLAN_PRICE).map((plan) => (
          <option key={plan} value={plan}>{t(`own.super.${plan}`)}</option>
        ))}
      </select>
      {help && <span className="mt-1 block text-[11px] font-normal text-muted">{help}</span>}
    </label>
  );
}
