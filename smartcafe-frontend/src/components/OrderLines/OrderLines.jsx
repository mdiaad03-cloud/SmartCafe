import DrinkPhoto from "../DrinkPhoto/DrinkPhoto";
import { roundMoney } from "../../utils/pricing";
import { useI18n } from "../../i18n";
import OptionsLine from "../OptionsLine/OptionsLine";

// Lines of an OrderView, with the numbers the server stored.
function OrderLines({ items = [], showName = true }) {
  const { t, itemName } = useI18n();
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.id} className="flex items-center justify-between gap-3 text-sm">
          <span className="flex items-center gap-2.5 min-w-0">
            <DrinkPhoto item={item} className="w-9 h-9 rounded-lg shrink-0" />
            <span className="min-w-0">
              <span className="block text-ink break-words">
                {itemName(item)} <span className="text-muted">{t("common.qty", { n: item.quantity })}</span>
              </span>
              <OptionsLine options={item.options} />
              {showName && item.addedBy && <span dir="auto" className="block text-[11px] text-muted">{item.addedBy}</span>}
              {item.note && <span dir="auto" className="block text-[11px] text-muted break-words">{item.note}</span>}
            </span>
          </span>
          <span className="font-semibold text-ink shrink-0">{roundMoney(item.quantity * item.unitPrice)} {t("common.egp")}</span>
        </li>
      ))}
    </ul>
  );
}

export default OrderLines;
