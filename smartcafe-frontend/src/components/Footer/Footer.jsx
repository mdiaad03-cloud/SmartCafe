import { Link } from "react-router-dom";
import { useI18n } from "../../i18n";
import { useCafe } from "../../context/cafe";

// Guest pages carry the cafe's name; the platform is only credited.
function Footer() {
  const { t, itemName } = useI18n();
  const { cafe } = useCafe();
  return (
    <footer className="border-t border-line mt-16 py-4">
      <div className="container flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted">
        <span>
          {cafe ? `${itemName(cafe)} · ` : ""}
          {t("footer.motto")}
        </span>
        <Link to="/" className="inline-flex items-center min-h-[44px] underline">{t("footer.powered")}</Link>
      </div>
    </footer>
  );
}

export default Footer;
