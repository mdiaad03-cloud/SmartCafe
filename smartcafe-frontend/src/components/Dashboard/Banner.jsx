import { useI18n } from "../../i18n";
import { businessDate, supportLink } from "./format";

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

export default function Banner({ status }) {
  const { t, lang } = useI18n();
  const kind = bannerKind(status);
  if (!kind) return null;

  const name = (lang === "ar" && status.nameAr) || status.name || "";
  const link = supportLink(t("own.banner.message", { cafe: name }));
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
