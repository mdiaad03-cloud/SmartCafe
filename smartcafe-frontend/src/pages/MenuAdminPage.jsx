import { useCallback, useEffect, useState } from "react";
import Button from "../components/ui/Button";
import ItemDialog from "../components/MenuAdmin/ItemDialog";
import CategoryDialog from "../components/MenuAdmin/CategoryDialog";
import { inputClass, secondaryButton } from "../components/MenuAdmin/fields";
import { getCategories, getMenuItems } from "../services/menuService";
import { deleteCategory, deleteItem, getItemCosts, updateAvailability } from "../services/menuAdminService";
import DrinkPhoto from "../components/DrinkPhoto/DrinkPhoto";
import { useI18n } from "../i18n";
import { autoDir } from "../utils/dir";

const FEEDBACK_MS = 3000;

function ItemRow({ item, busy, onToggle, onEdit, onDelete }) {
  const { lang, t, itemName } = useI18n();
  const name = itemName(item);
  const otherName = lang === "ar" ? item.name : item.nameAr;
  const available = item.available !== false;

  return (
    <li className="py-3 border-t border-dashed border-line">
      <div className="flex items-center gap-3">
        <DrinkPhoto item={item} loading="lazy" className="w-14 h-14 rounded-xl shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink break-words">
            <bdi>{name}</bdi>
          </p>
          {otherName && otherName !== name && (
            <p className="text-xs text-muted break-words">
              <bdi>{otherName}</bdi>
            </p>
          )}
        </div>
        <span className="font-display text-sm font-bold text-ink whitespace-nowrap">
          {item.price} {t("common.egp")}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          role="switch"
          aria-checked={available}
          aria-label={t("admin.availabilityFor", { name })}
          onClick={() => onToggle(item)}
          disabled={busy}
          className="inline-flex items-center gap-2 min-h-[44px] text-xs font-semibold text-ink cursor-pointer disabled:opacity-60"
        >
          <span className={`flex w-11 h-6 rounded-full p-0.5 ${available ? "bg-live justify-end" : "bg-line justify-start"}`}>
            <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
          </span>
          {t(available ? "admin.available" : "admin.soldOut")}
        </button>
        <div className="flex gap-2">
          <button type="button" onClick={() => onEdit(item)} aria-label={t("admin.editName", { name })} className={secondaryButton}>
            {t("admin.edit")}
          </button>
          <button
            type="button"
            onClick={() => onDelete(item)}
            aria-label={t("admin.deleteName", { name })}
            className={`${secondaryButton} !text-coral`}
          >
            {t("admin.delete")}
          </button>
        </div>
      </div>
    </li>
  );
}

function MenuAdminPage() {
  const { t, itemName, errorText } = useI18n();
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  // null when the costs could not be loaded.
  const [costs, setCosts] = useState(null);
  const [status, setStatus] = useState("loading");
  const [search, setSearch] = useState("");
  // {type: "item" | "category", record} while a dialog is open.
  const [dialog, setDialog] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [busyIds, setBusyIds] = useState([]);

  const load = useCallback(async () => {
    try {
      const [cats, list, costMap] = await Promise.all([getCategories(), getMenuItems(), getItemCosts().catch(() => null)]);
      setCategories(cats);
      setItems(list);
      setCosts(costMap);
      setStatus("ready");
    } catch {
      // A failed refresh keeps what is already on screen.
      setStatus((previous) => (previous === "ready" ? previous : "error"));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (feedback?.type !== "saved") return undefined;
    const timer = setTimeout(() => setFeedback(null), FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [feedback]);

  const saved = () => setFeedback({ type: "saved" });
  const failed = (err, key) => setFeedback({ type: "error", key, raw: err?.response?.data?.error });

  function retry() {
    setStatus("loading");
    load();
  }

  function handleSaved() {
    setDialog(null);
    saved();
    load();
  }

  // The switch moves at once and moves back if the server refuses.
  async function handleToggle(item) {
    const next = item.available === false;
    const apply = (available) => setItems((list) => list.map((i) => (i.id === item.id ? { ...i, available } : i)));

    apply(next);
    setBusyIds((ids) => [...ids, item.id]);
    setFeedback(null);

    try {
      await updateAvailability(item.id, next);
      saved();
    } catch (err) {
      apply(!next);
      failed(err, "admin.availabilityError");
    } finally {
      setBusyIds((ids) => ids.filter((id) => id !== item.id));
    }
  }

  async function remove(question, request, drop) {
    if (!window.confirm(question)) return;
    setFeedback(null);

    try {
      await request();
      drop();
      saved();
    } catch (err) {
      failed(err, "admin.deleteError");
    }
  }

  const handleDeleteItem = (item) =>
    remove(
      t("admin.deleteConfirm", { name: itemName(item) }),
      () => deleteItem(item.id),
      () => setItems((list) => list.filter((i) => i.id !== item.id))
    );

  const handleDeleteCategory = (category) =>
    remove(
      t("admin.deleteCategoryConfirm", { name: itemName(category) }),
      () => deleteCategory(category.id),
      () => setCategories((list) => list.filter((c) => c.id !== category.id))
    );

  const query = search.trim().toLowerCase();
  const matches = items.filter((i) => !query || [i.name, i.nameAr].some((n) => (n || "").toLowerCase().includes(query)));
  const known = new Set(categories.map((c) => c.id));
  const orphans = matches.filter((i) => !known.has(i.category?.id));
  const groups = [
    ...categories.map((category) => ({ category, list: matches.filter((i) => i.category?.id === category.id) })),
    ...(orphans.length ? [{ category: null, list: orphans }] : []),
  ].filter((group) => !query || group.list.length > 0);

  return (
    <div className="pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-ink">{t("admin.title")}</h1>
          <p className="text-xs text-muted">{t("admin.subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setDialog({ type: "item" })} disabled={status !== "ready"} className="min-h-[44px] disabled:opacity-60">
            {t("admin.addItem")}
          </Button>
          <button type="button" onClick={() => setDialog({ type: "category" })} disabled={status !== "ready"} className={secondaryButton}>
            {t("admin.addCategory")}
          </button>
        </div>
      </div>

      <input
        type="search"
        dir={autoDir(search)}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={t("admin.search")}
        aria-label={t("admin.search")}
        className={`${inputClass} mb-5 sm:max-w-sm`}
      />

      {status === "loading" && <p className="text-sm text-muted">{t("admin.loading")}</p>}
      {status === "error" && (
        <div role="alert" className="text-sm text-coral">
          {t("admin.loadError")}{" "}
          <button type="button" onClick={retry} className="min-h-[44px] underline font-semibold cursor-pointer">
            {t("common.retry")}
          </button>
        </div>
      )}

      {status === "ready" && (
        <div className="space-y-4">
          {categories.length === 0 && <p className="text-sm text-muted">{t("admin.noCategories")}</p>}
          {query && groups.length === 0 && <p className="text-sm text-muted">{t("admin.noMatches")}</p>}
          {groups.map(({ category, list }) => {
            const title = category ? itemName(category) : t("admin.uncategorized");
            return (
              <section key={category?.id ?? "none"} aria-label={title} className="rounded-[28px] bg-white border border-line p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-lg font-extrabold text-ink break-words">
                      <bdi>{title}</bdi>
                    </h2>
                    <p className="text-xs text-muted">{t("admin.count", { n: list.length })}</p>
                  </div>
                  {category && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setDialog({ type: "category", record: category })}
                        aria-label={t("admin.editName", { name: title })}
                        className={secondaryButton}
                      >
                        {t("admin.edit")}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(category)}
                        aria-label={t("admin.deleteName", { name: title })}
                        className={`${secondaryButton} !text-coral`}
                      >
                        {t("admin.delete")}
                      </button>
                    </div>
                  )}
                </div>
                {list.length === 0 ? (
                  <p className="py-3 border-t border-dashed border-line text-sm text-muted">{t("admin.noItems")}</p>
                ) : (
                  <ul>
                    {list.map((item) => (
                      <ItemRow
                        key={item.id}
                        item={item}
                        busy={busyIds.includes(item.id)}
                        onToggle={handleToggle}
                        onEdit={(record) => setDialog({ type: "item", record })}
                        onDelete={handleDeleteItem}
                      />
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Fixed to the bottom so it is seen wherever the owner has scrolled to. */}
      {feedback && (
        <p
          role={feedback.type === "error" ? "alert" : "status"}
          className={`fixed bottom-20 md:bottom-4 inset-x-4 z-40 mx-auto max-w-sm rounded-2xl border border-line px-4 py-3 text-center text-sm font-semibold text-ink shadow-lg ${
            feedback.type === "error" ? "bg-pink" : "bg-mint"
          }`}
        >
          {feedback.type === "error" ? errorText(feedback.raw, feedback.key) : t("admin.saved")}
        </p>
      )}

      {dialog?.type === "item" && (
        <ItemDialog item={dialog.record} cost={costs ? costs[dialog.record?.id] ?? "" : undefined} categories={categories} onClose={() => setDialog(null)} onSaved={handleSaved} />
      )}
      {dialog?.type === "category" && (
        <CategoryDialog category={dialog.record} onClose={() => setDialog(null)} onSaved={handleSaved} />
      )}
    </div>
  );
}

export default MenuAdminPage;
