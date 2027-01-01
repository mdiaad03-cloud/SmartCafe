import { useRef } from "react";
import CategoryPills from "../CategoryPills/CategoryPills";
import MenuGrid from "../MenuGrid/MenuGrid";
import Section from "../ui/Section";
import { useI18n } from "../../i18n";
import { autoDir } from "../../utils/dir";
function MenuSection({
  categories,
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  menuItems,
  errorMessage,
  onAddToCart,
  readOnly,
}) {
  const { t } = useI18n();
  const searchInputRef = useRef(null);
  const filteredDrinks = menuItems.filter((drink) => {
    const categoryName = drink.category ? drink.category.name : "";
    const matchesCategory = activeCategory === "All" || categoryName === activeCategory;
    const matchesSearch = !searchQuery.trim() || [drink.name, drink.nameAr].some((name) => (name || "").toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });
  return (
    <Section>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
        <CategoryPills
          categories={categories}
          activeCategory={activeCategory}
          onSelectCategory={onSelectCategory}
        />
        <input
          ref={searchInputRef}
          type="search"
          dir={autoDir(searchQuery)}
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t("menu.searchPlaceholder")}
          aria-label={t("menu.search")}
          className="min-h-[44px] rounded-full bg-white border border-line px-4 py-2 text-xs text-ink outline-none focus:border-ink w-full sm:w-48 shrink-0"
        />
      </div>
      {errorMessage && (
        <p role="alert" className="text-xs text-coral mb-4">{errorMessage}</p>
      )}
      <MenuGrid menuItems={filteredDrinks} onAddToCart={onAddToCart} readOnly={readOnly} />
    </Section>
  );
}
export default MenuSection;
