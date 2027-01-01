import { useI18n } from "../../i18n";
import { useCafe } from "../../context/cafe";
import { roundMoney } from "../../utils/pricing";

// Server totals. The percentage is the cafe's; without it the row is just "Service".
function Totals({ subtotal, service, total }) {
  const { t } = useI18n();
  const { cafe } = useCafe();
  const rate = cafe?.serviceRate;
  const label = t("cart.service", { n: rate ? roundMoney(rate * 100) : "" }).replace(/\s*%$/, rate ? "%" : "");

  return (
    <dl className="mt-3 pt-3 border-t border-line space-y-1">
      <div className="flex justify-between text-xs text-muted">
        <dt>{t("cart.subtotal")}</dt>
        <dd>{subtotal} {t("common.egp")}</dd>
      </div>
      {service > 0 && (
        <div className="flex justify-between text-xs text-muted">
          <dt>{label}</dt>
          <dd>{service} {t("common.egp")}</dd>
        </div>
      )}
      <div className="flex justify-between font-display text-base font-extrabold text-ink">
        <dt>{t("cart.total")}</dt>
        <dd>{total} {t("common.egp")}</dd>
      </div>
    </dl>
  );
}

export default Totals;
