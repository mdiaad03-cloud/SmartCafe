import { useI18n } from "../../i18n";

// The sizes and extras chosen for a cart, order or bill line.
function OptionsLine({ options, className = "" }) {
  const { lang, itemName } = useI18n();
  if (!options?.length) {
    return null;
  }
  return <span className={`block text-[11px] text-muted break-words ${className}`}>{options.map(itemName).join(lang === "ar" ? "، " : ", ")}</span>;
}

export default OptionsLine;
