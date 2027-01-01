import { Link } from "react-router-dom";
import Button from "../ui/Button";
import CartRow from "../CartRow/CartRow";
import { calculateCartTotals, linePrice, roundMoney } from "../../utils/pricing";
import { useCafe } from "../../context/cafe";
import { useI18n } from "../../i18n";
const AVATAR_COLORS = [
  "bg-coral text-white",
  "bg-indigo-500 text-white",
  "bg-emerald-600 text-white",
  "bg-amber-500 text-white",
];
function CartPanel({ tableNumber, cartItems = [], onSendOrder, onRemoveItem, onUpdateQuantity, sending = false }) {
  const { t } = useI18n();
  const { cafe, closed } = useCafe();
  const serviceRate = cafe?.serviceRate || 0;
  const grouped = {};
  for (const item of cartItems) {
    const person = item.addedBy || t("cart.guest");
    if (!grouped[person]) {
      grouped[person] = [];
    }
    grouped[person].push(item);
  }
  const people = Object.keys(grouped);
  const { service, total } = calculateCartTotals(cartItems, serviceRate);
  return (
    <aside className="rounded-[28px] bg-white border border-line p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-1">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-lg font-extrabold text-ink">
            {tableNumber ? t("cart.titleTable", { n: tableNumber }) : t("cart.title")}
          </h3>
          <span className="w-2 h-2 rounded-full bg-live" />
        </div>
        <div className="flex items-center -space-x-1.5">
          {people.map((person, idx) => (
            <span key={person} className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ring-2 ring-white ${AVATAR_COLORS[idx % AVATAR_COLORS.length]}`}>
              {person.charAt(0).toUpperCase()}
            </span>
          ))}
        </div>
      </div>
      <p className="text-xs text-muted mb-4">
        {people.length > 0 ? t("cart.people", { n: people.length }) : t("cart.empty")}
      </p>
      {cartItems.length === 0 && tableNumber ? (
        <Link to="/bill" className="flex items-center justify-center min-h-[44px] text-xs font-semibold text-ink underline">
          {t("cart.toBill")}
        </Link>
      ) : null}
      {cartItems.length === 0 ? (
        <div className="py-6 text-center text-sm text-muted border-t border-dashed border-line space-y-3">
          <p>{t("cart.empty")}</p>
          {!tableNumber && <p className="text-xs">{t("menu.readOnly")}</p>}
        </div>
      ) : (
        <div className="space-y-3">
          {people.map((person, idx) => {
            const items = grouped[person];
            const personTotal = roundMoney(items.reduce((sum, item) => sum + item.quantity * linePrice(item), 0));
            return (
              <div key={person} className="pt-2.5 border-t border-dashed border-line">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${AVATAR_COLORS[idx % AVATAR_COLORS.length]}`}>
                      {person.charAt(0).toUpperCase()}
                    </span>
                    <span dir="auto" className="text-xs font-bold text-ink">{person}</span>
                  </div>
                  <span className="text-xs font-semibold text-muted">{personTotal} {t("common.egp")}</span>
                </div>
                <div className="space-y-2">
                  {items.map((item) => (
                    <CartRow key={item.id} item={item} onRemoveItem={onRemoveItem} onUpdateQuantity={onUpdateQuantity} />
                  ))}
                </div>
              </div>
            );
          })}
          <div className="pt-2.5 border-t border-line space-y-1">
            {serviceRate > 0 && (
              <div className="flex items-center justify-between text-xs text-muted">
                <span>{t("cart.service", { n: roundMoney(serviceRate * 100) })}</span>
                <span>{service} {t("common.egp")}</span>
              </div>
            )}
            <div className="flex items-center justify-between font-display text-base font-extrabold text-ink">
              <span>{t("cart.total")}</span>
              <span>{total} {t("common.egp")}</span>
            </div>
          </div>
          <Button variant="primary" onClick={onSendOrder} disabled={sending || closed} className="w-full min-h-[44px] mt-1 disabled:opacity-60">
            {sending ? t("cart.sending") : t("cart.send")}
          </Button>
          <Link to="/bill" className="flex items-center justify-center min-h-[44px] text-xs font-semibold text-ink underline">
            {t("cart.toBill")}
          </Link>
        </div>
      )}
    </aside>
  );
}
export default CartPanel;
