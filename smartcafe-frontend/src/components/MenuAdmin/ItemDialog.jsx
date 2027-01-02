import { useEffect, useRef, useState } from "react";
import Modal from "./Modal";
import NameFields from "./NameFields";
import DialogActions from "./DialogActions";
import OptionsEditor from "./OptionsEditor";
import { toForm, toPayload } from "./options";
import { initialNames, inputClass, namesPayload, secondaryButton } from "./fields";
import { useSave } from "./useSave";
import { addItem, updateItem, uploadImage } from "../../services/menuAdminService";
import { getDrinkImage, resolveDrinkImage } from "../../data/drinkImages";
import DrinkPhoto from "../DrinkPhoto/DrinkPhoto";
import { preparePhoto } from "../../utils/image";
import { parsePrice } from "../../utils/price";
import { useI18n } from "../../i18n";

// `cost` is undefined when the costs could not be loaded: the field is hidden and nothing is sent, so nothing is wiped.
function ItemDialog({ item, cost, categories, onClose, onSaved }) {
  const { t, itemName, errorText } = useI18n();
  const [names, setNames] = useState(() => initialNames(item));
  const [price, setPrice] = useState(() => (item ? String(item.price) : ""));
  const [costText, setCostText] = useState(() => String(cost || ""));
  const [categoryId, setCategoryId] = useState(() => String(item?.category?.id ?? ""));
  const [available, setAvailable] = useState(() => item?.available !== false);
  const [options, setOptions] = useState(() => toForm(item?.options));
  // The saved photo path, and a newly picked photo that still has to be uploaded.
  const [image, setImage] = useState(item?.image || "");
  const [photo, setPhoto] = useState(null);
  const [preparing, setPreparing] = useState(false);
  const pickRef = useRef(0);
  // Remembers the upload so retrying a failed save doesn't send the photo again.
  const uploadedRef = useRef(null);
  const { saving, error, setError, save } = useSave(onSaved);

  const previewUrl = photo?.previewUrl;
  useEffect(() => () => previewUrl && URL.revokeObjectURL?.(previewUrl), [previewUrl]);

  const preview = photo ? previewUrl : image && resolveDrinkImage({ ...item, image });
  const hasPhoto = Boolean(photo || image);
  // Without a photo of their own, guests see the bundled one for the English name or a plain cup.
  const shown = preview || (!hasPhoto && getDrinkImage(names.nameEn));

  async function handlePick(event) {
    const file = event.target.files[0];
    // Cleared so the same file can be picked again.
    event.target.value = "";
    if (!file) return;

    const pick = ++pickRef.current;
    setPreparing(true);
    setError(null);

    try {
      const blob = await preparePhoto(file);
      if (pick !== pickRef.current) return;
      uploadedRef.current = null;
      setPhoto({ blob, previewUrl: URL.createObjectURL?.(blob) });
    } catch {
      if (pick === pickRef.current) setError({ key: "admin.photoUnreadable" });
    } finally {
      if (pick === pickRef.current) setPreparing(false);
    }
  }

  function handleRemovePhoto() {
    pickRef.current += 1;
    uploadedRef.current = null;
    setPreparing(false);
    setPhoto(null);
    setImage("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (preparing) return;

    const payloadNames = namesPayload(names);
    const parsed = parsePrice(price);
    // An empty or zero cost clears it.
    const parsedCost = costText.trim() ? parsePrice(costText) : { value: 0 };
    if (parsedCost.error === "admin.errPriceZero") parsedCost.value = 0;
    const costProblem = parsedCost.value === undefined && "admin.errCost";
    const problem = !payloadNames ? "admin.errName" : parsed.error || costProblem || (!categoryId && "admin.errCategory");

    const parsedOptions = toPayload(options);

    if (problem || parsedOptions.error) {
      setError({ key: problem || parsedOptions.error });
      return;
    }

    save(async () => {
      let url = image;
      if (photo) {
        if (!uploadedRef.current) {
          uploadedRef.current = (await uploadImage(photo.blob)).url;
        }
        url = uploadedRef.current;
      }

      const payload = { ...payloadNames, price: parsed.value, image: url, available, category: { id: Number(categoryId) }, options: parsedOptions.options };
      if (cost !== undefined) payload.cost = parsedCost.value;
      await (item ? updateItem(item.id, payload) : addItem(payload));
    });
  }

  return (
    <Modal title={t(item ? "admin.editItem" : "admin.newItem")} onClose={() => !saving && onClose()}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <NameFields names={names} onChange={setNames} />

        <label className="block text-xs font-semibold text-ink">
          {t("admin.price")}
          <input
            dir="ltr"
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className={`${inputClass} mt-1 font-normal rtl:text-right`}
          />
        </label>

        {cost !== undefined && (
          <label className="block text-xs font-semibold text-ink">
            {t("admin.cost")}
            <input
              dir="ltr"
              inputMode="decimal"
              value={costText}
              onChange={(e) => setCostText(e.target.value)}
              className={`${inputClass} mt-1 font-normal rtl:text-right`}
            />
            <span className="block mt-1 text-[11px] font-normal text-muted">{t("admin.costHelp")}</span>
          </label>
        )}

        <label className="block text-xs font-semibold text-ink">
          {t("admin.category")}
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={`${inputClass} mt-1 font-normal`}>
            <option value="">{t("admin.chooseCategory")}</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {itemName(category)}
              </option>
            ))}
          </select>
        </label>

        <OptionsEditor groups={options} onChange={setOptions} />

        <div>
          <p className="text-xs font-semibold text-ink mb-1">{t("admin.photo")}</p>
          <div className="flex flex-wrap items-center gap-2">
            <DrinkPhoto src={shown || ""} alt={preview ? t("admin.photoPreview") : ""} className="w-20 h-20 rounded-xl shrink-0" />
            <label className={`${secondaryButton} focus-within:ring-2 focus-within:ring-coral`}>
              {t(hasPhoto ? "admin.replacePhoto" : "admin.addPhoto")}
              <input type="file" accept="image/*" onChange={handlePick} aria-label={t("admin.photo")} className="sr-only" />
            </label>
            {hasPhoto && (
              <button type="button" onClick={handleRemovePhoto} className={secondaryButton}>
                {t("admin.removePhoto")}
              </button>
            )}
          </div>
          {preparing && (
            <p role="status" className="mt-1 text-xs text-muted">
              {t("admin.preparingPhoto")}
            </p>
          )}
        </div>

        <label className="flex items-center gap-3 min-h-[44px] text-sm text-ink cursor-pointer">
          <input type="checkbox" checked={available} onChange={(e) => setAvailable(e.target.checked)} className="w-4 h-4 accent-coral" />
          {t("admin.available")}
        </label>

        {error && (
          <p role="alert" className="text-xs text-coral">
            {errorText(error.raw, error.key)}
          </p>
        )}
        <DialogActions saving={saving} disabled={preparing} onCancel={onClose} />
      </form>
    </Modal>
  );
}

export default ItemDialog;
