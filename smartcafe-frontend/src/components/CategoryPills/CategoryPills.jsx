import { useI18n } from "../../i18n";
function CategoryPills({ categories, activeCategory, onSelectCategory }) {
  const { t, itemName } = useI18n();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => onSelectCategory("All")} className={`min-h-[44px] rounded-full text-xs font-semibold px-4 py-2 border cursor-pointer transition ${activeCategory === "All" ? "bg-ink text-white border-ink" : "bg-white text-ink border-line hover:border-ink/40"}`}>
        {t("menu.all")}
      </button>
      {categories.map((category) => (
        <button key={category.id} type="button" onClick={() => onSelectCategory(category.name)} className={`min-h-[44px] rounded-full text-xs font-medium px-4 py-2 border cursor-pointer transition ${activeCategory === category.name ? "bg-ink text-white border-ink font-semibold" : "bg-white text-ink border-line hover:border-ink/40"}`}>
          {itemName(category)}
        </button>
      ))}
    </div>
  );
}
export default CategoryPills;
