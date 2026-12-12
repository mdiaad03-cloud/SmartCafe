import ProductCard from "../ProductCard/ProductCard";
function MenuGrid({ menuItems, onAddToCart }) {
  if (menuItems.length === 0) {
    return (
      <div className="rounded-3xl bg-white border border-line p-10 text-center text-sm text-muted">
        No drinks found in this category.
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {menuItems.map((item, idx) => (
        <ProductCard key={item.id} item={item} colorIndex={idx} onAddToCart={onAddToCart} />
      ))}
    </div>
  );
}
export default MenuGrid;
