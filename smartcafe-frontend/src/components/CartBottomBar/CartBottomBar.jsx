import { useState } from "react";
import Button from "../ui/Button";
import CartPanel from "../CartPanel/CartPanel";
import { calculateCartTotals } from "../../utils/pricing";
import { useCafe } from "../../context/cafe";
import { useI18n } from "../../i18n";
function CartBottomBar({ tableNumber, cartItems = [], onSendOrder, onRemoveItem, onUpdateQuantity, sending }) {
  const { t } = useI18n();
  const { cafe } = useCafe();
  const [open, setOpen] = useState(false);
  const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const { total } = calculateCartTotals(cartItems, cafe?.serviceRate);
  return (
    <>
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line px-4 py-2.5 shadow-lg">
        <div className="container flex items-center justify-between gap-3 px-0">
          <div>
            <p className="text-xs text-muted">{t("cart.summary", { n: itemCount, table: tableNumber ?? "" })}</p>
            <p className="font-display text-base font-extrabold text-ink">{total} {t("common.egp")}</p>
          </div>
          <Button variant="primary" onClick={() => setOpen(true)} className="px-4 py-2.5 min-h-[44px] text-xs">
            {t("cart.view")}
          </Button>
        </div>
      </div>
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 bg-ink/40 flex items-end">
          <div className="w-full max-h-[85vh] overflow-y-auto bg-cream rounded-t-[28px] p-4">
            <div className="flex justify-end mb-2">
              <button type="button" onClick={() => setOpen(false)} className="min-h-[44px] min-w-[44px] text-xs font-semibold text-muted px-3 py-1 cursor-pointer">
                {t("cart.close")}
              </button>
            </div>
            <CartPanel tableNumber={tableNumber} cartItems={cartItems} onSendOrder={onSendOrder} onRemoveItem={onRemoveItem} onUpdateQuantity={onUpdateQuantity} sending={sending} />
          </div>
        </div>
      )}
    </>
  );
}
export default CartBottomBar;
