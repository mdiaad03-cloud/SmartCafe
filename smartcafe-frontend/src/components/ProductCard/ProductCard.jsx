import { useState } from "react";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import DrinkPhoto from "../DrinkPhoto/DrinkPhoto";
import { useI18n } from "../../i18n";
import { autoDir } from "../../utils/dir";
import ItemSheet from "../ItemSheet/ItemSheet";
const TILE_COLORS = [
  "bg-peach",
  "bg-sand",
  "bg-pink",
  "bg-lavender",
  "bg-sky",
  "bg-mint",
];
// readOnly: a menu that can not order at all has no add button.
function ProductCard({ item, colorIndex = 0, onAddToCart, readOnly = false }) {
  const tileBg = TILE_COLORS[colorIndex % TILE_COLORS.length];
  const { t, itemName } = useI18n();
  const name = itemName(item);
  const soldOut = item.available === false;
  const canOrder = !readOnly && Boolean(onAddToCart) && !soldOut;
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const hasOptions = Boolean(item.options?.length);

  function handleAdd() {
    if (hasOptions) {
      setSheetOpen(true);
      return;
    }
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
        <DrinkPhoto item={item} tile={tileBg} loading={colorIndex < 3 ? "eager" : "lazy"} decoding="async" alt={name} className={`w-full h-full rounded-[24px] ${soldOut ? "opacity-40 grayscale" : ""}`} />
        <div className={`absolute inset-0 ${tileBg} opacity-20 mix-blend-multiply pointer-events-none`} />
        {!readOnly && (
          <Button disabled={!canOrder} variant="icon" onClick={handleAdd} aria-label={t("product.add", { name })} aria-haspopup={hasOptions ? "dialog" : undefined} className="disabled:opacity-50 disabled:cursor-not-allowed absolute bottom-3 end-3 z-20 min-w-[44px] min-h-[44px]">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </Button>
        )}
      </div>
      <div className="mt-2.5 flex items-baseline justify-between gap-2 px-1">
        <span className="font-display text-sm font-bold text-ink">{name}</span>
        <span className="font-display text-sm font-bold text-ink whitespace-nowrap">
          {item.price} <span className="font-body text-[11px] font-normal text-muted">{t("common.egp")}</span>
        </span>
      </div>
      {canOrder && !hasOptions &&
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
      {sheetOpen && canOrder && (
        <ItemSheet item={item} onClose={() => setSheetOpen(false)} onAdd={(sheetNote, extra) => onAddToCart(item, sheetNote, extra)} />
      )}
    </div>
  );
}
export default ProductCard;
