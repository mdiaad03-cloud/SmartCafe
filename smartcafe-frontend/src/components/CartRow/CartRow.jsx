import DrinkPhoto from "../DrinkPhoto/DrinkPhoto";
import { useI18n } from "../../i18n";
import { linePrice, roundMoney } from "../../utils/pricing";
import OptionsLine from "../OptionsLine/OptionsLine";
import QuantityStepper from "../QuantityStepper/QuantityStepper";

function CartRow({ item, onRemoveItem, onUpdateQuantity }) {
  const { t, itemName } = useI18n();
  const name = itemName(item.menuItem);
  return (
    <div>
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <DrinkPhoto item={item.menuItem} alt={name} className="w-9 h-9 rounded-lg shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink truncate">{name}</p>
            <OptionsLine options={item.options} />
            {item.note && (
              <p dir="auto" className="text-[11px] text-muted truncate">{item.note}</p>
            )}
            {item.menuItem.available === false && <p className="text-[11px] text-coral">{t("product.soldOut")}</p>}
          </div>
        </div>
        <span className="text-xs font-bold text-ink shrink-0">{roundMoney(item.quantity * linePrice(item))}</span>
      </div>
      <div className="flex items-center justify-between gap-2">
        {onUpdateQuantity ? (
          <QuantityStepper value={item.quantity} onChange={(quantity) => onUpdateQuantity(item.id, quantity)} lessLabel={t("cart.less", { name })} moreLabel={t("cart.more", { name })} />
        ) : (
          <span className="text-xs text-muted">{t("common.qty", { n: item.quantity })}</span>
        )}
        {onRemoveItem && (
          <button type="button" onClick={() => onRemoveItem(item.id)} aria-label={t("cart.remove", { name })} className="inline-flex items-center justify-center w-11 h-11 text-muted hover:text-coral text-xs cursor-pointer">
            ✕
          </button>
        )}
      </div>
    </div>
  );
}
export default CartRow;
