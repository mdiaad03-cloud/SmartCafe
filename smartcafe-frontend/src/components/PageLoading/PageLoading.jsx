import { useI18n } from "../../i18n";

// Shown while a lazy page downloads. It stays invisible for 300 ms (see index.css),
// so a fast connection never sees it flash.
function PageLoading({ className = "py-16" }) {
  const { t } = useI18n();
  return (
    <p role="status" className={`appear-late text-center text-sm text-muted ${className}`}>
      {t("common.loading")}
    </p>
  );
}

export default PageLoading;
