import { useState } from "react";
import Button from "../ui/Button";
import CartPanel from "../CartPanel/CartPanel";
import { calculateCartTotals } from "../../utils/pricing";
function CartBottomBar({ tableNumber = 4, cartItems = [], onSendOrder, onRemoveItem }) {
  const [open, setOpen] = useState(false);
  const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const { total } = calculateCartTotals(cartItems);
  return (
    <>
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line px-4 py-2.5 shadow-lg">
        <div className="container flex items-center justify-between gap-3 px-0">
          <div>
            <p className="text-xs text-muted">{itemCount} items · Table {tableNumber}</p>
            <p className="font-display text-base font-extrabold text-ink">{total} EGP</p>
          </div>
          <Button variant="primary" onClick={() => setOpen(true)} className="px-4 py-2.5 min-h-[44px] text-xs">
            View cart →
          </Button>
        </div>
      </div>
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 bg-ink/40 flex items-end">
          <div className="w-full max-h-[85vh] overflow-y-auto bg-cream rounded-t-[28px] p-4">
            <div className="flex justify-end mb-2">
              <button type="button" onClick={() => setOpen(false)} className="min-h-[44px] text-xs font-semibold text-muted px-3 py-1">
                Close ✕
              </button>
            </div>
            <CartPanel tableNumber={tableNumber} cartItems={cartItems} onSendOrder={onSendOrder} onRemoveItem={onRemoveItem} />
          </div>
        </div>
      )}
    </>
  );
}
export default CartBottomBar;
