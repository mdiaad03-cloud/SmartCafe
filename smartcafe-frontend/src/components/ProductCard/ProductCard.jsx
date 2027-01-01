import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { resolveDrinkImage } from "../../data/drinkImages";
const TILE_COLORS = [
  "bg-peach",
  "bg-sand",
  "bg-pink",
  "bg-lavender",
  "bg-sky",
  "bg-mint",
];
function ProductCard({ item, colorIndex = 0, onAddToCart }) {
  const tileBg = TILE_COLORS[colorIndex % TILE_COLORS.length];
  const photo = resolveDrinkImage(item);
  return (
    <div className="flex flex-col">
      <div className={`relative rounded-[24px] ${tileBg} h-52 sm:h-48 lg:h-52 w-full overflow-hidden`}>
        {item.badge && (
          <Badge variant="dark" className="absolute top-3 left-3 z-20 text-[11px] shadow-sm">
            {item.badge}
          </Badge>
        )}
        <img loading={colorIndex < 3 ? "eager" : "lazy"} decoding="async" src={photo} alt={item.name} className="w-full h-full object-cover rounded-[24px]" />
        <div className={`absolute inset-0 ${tileBg} opacity-20 mix-blend-multiply pointer-events-none`} />
        <Button disabled={!onAddToCart} variant="icon" onClick={() => onAddToCart(item)} aria-label={`Add ${item.name}`} className="disabled:opacity-50 disabled:cursor-wait absolute bottom-3 right-3 z-20 min-w-[44px] min-h-[44px]">
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </Button>
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2 px-1">
        <span className="font-display text-sm font-bold text-ink">{item.name}</span>
        <span className="font-display text-sm font-bold text-ink whitespace-nowrap">
          {item.price} <span className="font-body text-[11px] font-normal text-muted">EGP</span>
        </span>
      </div>
    </div>
  );
}
export default ProductCard;
