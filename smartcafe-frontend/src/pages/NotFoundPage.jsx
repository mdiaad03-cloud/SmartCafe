import { Link } from "react-router-dom";
import { useI18n } from "../i18n";

function NotFoundPage() {
  const { t } = useI18n();
  return (
    <div className="container py-20 text-center">
      <p className="text-6xl mb-4" aria-hidden="true">☕</p>
      <h1 className="font-display text-3xl font-extrabold text-ink mb-2">{t("notFound.title")}</h1>
      <p className="text-sm text-muted mb-6">{t("notFound.text")}</p>
      <Link
        to="/menu"
        className="inline-flex items-center justify-center min-h-[44px] rounded-full bg-coral text-white text-sm font-semibold px-5"
      >
        {t("order.back")}
      </Link>
    </div>
  );
}

export default NotFoundPage;
