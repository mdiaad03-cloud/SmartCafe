import ProductCard from "../ProductCard/ProductCard";
import { useI18n } from "../../i18n";
function MenuGrid({ menuItems, onAddToCart, readOnly }) {
  const { t } = useI18n();
  if (menuItems.length === 0) {
    return (
      <div className="rounded-3xl bg-white border border-line p-10 text-center text-sm text-muted">
        {t("menu.empty")}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {menuItems.map((item, idx) => (
        <ProductCard key={item.id} item={item} colorIndex={idx} onAddToCart={onAddToCart} readOnly={readOnly} />
      ))}
    </div>
  );
}
export default MenuGrid;
