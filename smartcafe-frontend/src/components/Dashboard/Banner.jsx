import { useI18n } from "../../i18n";
import { businessDate, supportLink } from "./format";
import { cardClass, primaryButton } from "./ui";

// Which subscription message the cafe needs, if any.
export function bannerKind(status, today = businessDate()) {
  if (!status) return null;
  if (status.status === "SUSPENDED") return "suspended";
  if (status.active === false) return "expired";
  if (status.daysLeft < 0 || (status.paidUntil && status.paidUntil < today)) return "grace";
  if (status.trial) return "trial";
  if (typeof status.daysLeft === "number" && status.daysLeft <= 7) return "renew";
  return null;
}

// An unpaid cafe keeps orders, tables and settings, to close what is open and see how to pay; a suspended one keeps nothing.
export function isLocked(status, role, pathname) {
  const kind = role === "SUPER_ADMIN" ? null : bannerKind(status);
  return kind === "suspended" || (kind === "expired" && !/^\/dashboard(\/(tables|settings))?\/?$/.test(pathname));
}

// `locked` shows the message as a card in place of the page.
export default function Banner({ status, locked = false }) {
  const { t, lang } = useI18n();
  const kind = bannerKind(status);
  if (!kind) return null;

  const name = (lang === "ar" && status.nameAr) || status.name || "";
  const link = supportLink(t("own.banner.message", { cafe: name }));

  if (locked) {
    return (
      <section role="alert" className={`${cardClass} mx-auto my-8 max-w-lg !p-8 text-center`}>
        <h1 className="font-display text-2xl font-extrabold text-ink">{t(`own.lock.${kind}Title`)}</h1>
        <p className="mt-3 text-sm leading-7 text-ink">{t(`own.lock.${kind}`)}</p>
        {link && (
          <a href={link} target="_blank" rel="noreferrer" className={`${primaryButton} mt-6`}>
            {t("own.lock.contact")}
          </a>
        )}
      </section>
    );
  }

  const text =
    kind === "trial"
      ? t(status.daysLeft > 0 ? "own.banner.trial" : "own.banner.trialLast", { n: status.daysLeft })
      : kind === "renew"
        ? t(status.daysLeft > 0 ? "own.banner.renew" : "own.banner.renewLast", { n: status.daysLeft })
        : t(`own.banner.${kind}`);
  const calm = kind === "trial" || kind === "renew";

  return (
    <div
      role={calm ? "status" : "alert"}
      className={`mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold text-ink ${
        calm ? "bg-lavender" : kind === "grace" ? "bg-brand/40" : "bg-pink"
      }`}
    >
      <span>{text}</span>
      {link && (
        <a href={link} target="_blank" rel="noreferrer" className="inline-flex items-center min-h-[44px] underline">
          {t("own.banner.contact")}
        </a>
      )}
    </div>
  );
}
