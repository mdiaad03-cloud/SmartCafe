import { resolveDrinkImage } from "../../data/drinkImages";

// The item's photo. Without an uploaded or bundled one: a plain cup on a soft tile,
// hidden from screen readers since the name is always written beside it.
function DrinkPhoto({ item, src = resolveDrinkImage(item), tile = "bg-sand", alt = "", className = "", ...props }) {
  if (src) {
    return <img src={src} alt={alt} className={`object-cover ${className}`} {...props} />;
  }
  return (
    <span aria-hidden="true" data-testid="drink-placeholder" className={`inline-flex items-center justify-center text-ink/35 ${tile} ${className}`}>
      <svg className="w-1/2 h-1/2 max-w-20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
        <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
        <path d="M6 2v2M10 2v2M14 2v2" />
      </svg>
    </span>
  );
}

export default DrinkPhoto;
