function CategoryPills({ categories, activeCategory, onSelectCategory }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => onSelectCategory("All")} className={`rounded-full text-xs font-semibold px-4 py-2 border cursor-pointer transition ${activeCategory === "All" ? "bg-ink text-white border-ink" : "bg-white text-ink border-line hover:border-ink/40"}`}>
        All
      </button>
      {categories.map((category) => (
        <button key={category.id} type="button" onClick={() => onSelectCategory(category.name)} className={`rounded-full text-xs font-medium px-4 py-2 border cursor-pointer transition ${activeCategory === category.name ? "bg-ink text-white border-ink font-semibold" : "bg-white text-ink border-line hover:border-ink/40"}`}>
          {category.name}
        </button>
      ))}
    </div>
  );
}
export default CategoryPills;
