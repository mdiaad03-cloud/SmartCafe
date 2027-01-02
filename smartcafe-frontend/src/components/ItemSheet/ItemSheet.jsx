import { useState } from "react";
import Button from "../ui/Button";
import Sheet from "../ui/Sheet";
import QuantityStepper from "../QuantityStepper/QuantityStepper";
import { roundMoney } from "../../utils/pricing";
import { autoDir } from "../../utils/dir";
import { useI18n } from "../../i18n";

// Sizes and extras of one menu item. `onAdd` gets (note, {quantity, choiceIds}).
function ItemSheet({ item, onAdd, onClose }) {
  const { t, itemName } = useI18n();
  const groups = item.options || [];
  // A required single choice starts on the first one, so the price shown is orderable.
  const [chosen, setChosen] = useState(() =>
    Object.fromEntries(groups.map((g) => [g.id, g.required && !g.multiple ? [g.choices[0].id] : []]))
  );
  const [note, setNote] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [missing, setMissing] = useState(null);
  const name = itemName(item);

  const picked = groups.flatMap((g) => g.choices.filter((c) => chosen[g.id].includes(c.id)));
  const price = roundMoney((item.price + picked.reduce((sum, c) => sum + c.price, 0)) * quantity);

  function choose(group, id) {
    setMissing(null);
    setChosen((prev) => {
      const current = prev[group.id];
      let next = id === null ? [] : [id];
      if (group.multiple) {
        next = current.includes(id) ? current.filter((c) => c !== id) : [...current, id];
      }
      return { ...prev, [group.id]: next };
    });
  }

  function handleSubmit(event) {
    event.preventDefault();
    const unmet = groups.find((g) => g.required && chosen[g.id].length === 0);
    if (unmet) {
      setMissing(unmet);
      return;
    }
    onAdd(note.trim(), { quantity, choiceIds: picked.map((c) => c.id) });
    onClose();
  }

  const row = "flex items-center gap-3 min-h-[44px] cursor-pointer text-sm text-ink";

  return (
    <Sheet label={name} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 className="font-display text-lg font-extrabold text-ink">{name}</h2>
          <button type="button" onClick={onClose} aria-label={t("sheet.close")} className="min-w-[44px] min-h-[44px] text-muted cursor-pointer">
            ✕
          </button>
        </div>

        {groups.map((group) => (
          <fieldset key={group.id} className="mb-3 border-t border-line pt-2">
            <legend className="float-start w-full font-display text-sm font-bold text-ink py-1">
              {itemName(group)}
              {group.required && <span className="ms-2 rounded-full bg-peach px-2 py-0.5 text-[11px] font-semibold">{t("sheet.required")}</span>}
            </legend>
            <div className="clear-both">
              {!group.multiple && !group.required && (
                <label className={row}>
                  <input type="radio" name={`option-${group.id}`} checked={chosen[group.id].length === 0} onChange={() => choose(group, null)} className="w-5 h-5 accent-coral" />
                  {t("sheet.none")}
                </label>
              )}
              {group.choices.map((choice) => (
                <label key={choice.id} className={row}>
                  <input
                    type={group.multiple ? "checkbox" : "radio"}
                    name={`option-${group.id}`}
                    checked={chosen[group.id].includes(choice.id)}
                    onChange={() => choose(group, choice.id)}
                    className="w-5 h-5 accent-coral"
                  />
                  <span className="flex-1">{itemName(choice)}</span>
                  {choice.price > 0 && (
                    <span className="text-xs text-muted">
                      <bdi dir="ltr">+{choice.price}</bdi> {t("common.egp")}
                    </span>
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        ))}

        <label className="block text-xs font-semibold text-ink mb-1" htmlFor="sheet-note">
          {t("sheet.note")}
        </label>
        <input
          id="sheet-note"
          type="text"
          value={note}
          dir={autoDir(note)}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          placeholder={t("product.notePlaceholder")}
          className="w-full min-h-[44px] rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none focus:border-ink mb-3"
        />

        {missing && (
          <p role="alert" className="text-xs text-coral mb-2">
            {t("sheet.missing", { name: itemName(missing) })}
          </p>
        )}

        <div className="flex items-center gap-3">
          <span className="sr-only">{t("sheet.quantity")}</span>
          <QuantityStepper value={quantity} onChange={setQuantity} lessLabel={t("sheet.less")} moreLabel={t("sheet.more")} />
          <Button type="submit" className="flex-1 min-h-[44px]">
            {t("sheet.add", { price })}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

export default ItemSheet;
