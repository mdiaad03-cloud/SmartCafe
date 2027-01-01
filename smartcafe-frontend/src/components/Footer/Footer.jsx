import { useI18n } from "../../i18n";
function Footer() {
  const { t } = useI18n();
  return (
    <footer className="border-t border-line mt-16 py-6">
      <div className="container flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted">
        <span>{t("footer.tagline")}</span>
        <span>{t("footer.motto")}</span>
      </div>
    </footer>
  );
}
export default Footer;
