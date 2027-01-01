import { useState } from "react";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import { resolveDrinkImage } from "../../data/drinkImages";
import { useI18n } from "../../i18n";
import { autoDir } from "../../utils/dir";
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
  const { t, itemName } = useI18n();
  const name = itemName(item);
  const soldOut = item.available === false;
  const canOrder = Boolean(onAddToCart) && !soldOut;
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState("");

  function handleAdd() {
    onAddToCart(item, note.trim());
    setNote("");
    setNoteOpen(false);
  }

  return (
    <div className="flex flex-col">
      <div className={`relative rounded-[24px] ${tileBg} h-52 sm:h-48 lg:h-52 w-full overflow-hidden`}>
        {item.badge && (
          <Badge variant="dark" className="absolute top-3 start-3 z-20 text-[11px] shadow-sm">
            {item.badge}
          </Badge>
        )}
        {soldOut && (
          <Badge variant="light" className="absolute top-3 end-3 z-20 text-[11px] shadow-sm">
            {t("product.soldOut")}
          </Badge>
        )}
        <img loading={colorIndex < 3 ? "eager" : "lazy"} decoding="async" src={photo} alt={name} className={`w-full h-full object-cover rounded-[24px] ${soldOut ? "opacity-40 grayscale" : ""}`} />
        <div className={`absolute inset-0 ${tileBg} opacity-20 mix-blend-multiply pointer-events-none`} />
        <Button disabled={!canOrder} variant="icon" onClick={handleAdd} aria-label={t("product.add", { name })} className={`disabled:opacity-50 ${soldOut ? "disabled:cursor-not-allowed" : "disabled:cursor-wait"} absolute bottom-3 end-3 z-20 min-w-[44px] min-h-[44px]`}>
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </Button>
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2 px-1">
        <span className="font-display text-sm font-bold text-ink">{name}</span>
        <span className="font-display text-sm font-bold text-ink whitespace-nowrap">
          {item.price} <span className="font-body text-[11px] font-normal text-muted">{t("common.egp")}</span>
        </span>
      </div>
      {canOrder &&
        (noteOpen ? (
          <input
            type="text"
            autoFocus
            value={note}
            dir={autoDir(note)}
            onChange={(e) => setNote(e.target.value)}
            aria-label={t("product.noteFor", { name })}
            maxLength={200}
            placeholder={t("product.notePlaceholder")}
            className="mt-1 mx-1 min-h-[44px] rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-ink"
          />
        ) : (
          <button type="button" onClick={() => setNoteOpen(true)} className="self-start min-h-[44px] px-1 text-xs font-semibold text-muted underline cursor-pointer">
            {t("product.addNote")}
          </button>
        ))}
    </div>
  );
}
export default ProductCard;
