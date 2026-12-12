import { resolveDrinkImage } from "../../data/drinkImages";
function CartRow({ item, onRemoveItem }) {
  const photo = resolveDrinkImage(item.menuItem);
  return (
    <div className="flex items-center justify-between gap-2.5">
      <div className="flex items-center gap-2.5 min-w-0">
        <img src={photo} alt={item.menuItem.name} className="w-9 h-9 rounded-lg object-cover bg-cream shrink-0" />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-ink truncate">{item.menuItem.name}</p>
          {item.note && (
            <p className="text-[11px] text-muted truncate">{item.note}</p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0 text-xs">
        <span className="text-muted">x{item.quantity}</span>
        <span className="font-bold text-ink">{item.quantity * item.menuItem.price}</span>
        {onRemoveItem && (
          <button type="button" onClick={() => onRemoveItem(item.id)} aria-label={`Remove ${item.menuItem.name}`} className="text-muted hover:text-coral text-xs px-1 cursor-pointer">
            ✕
          </button>
        )}
      </div>
    </div>
  );
}
export default CartRow;
