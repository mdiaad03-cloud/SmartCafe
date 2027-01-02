import { useI18n } from "../../i18n";

function LanguageButton() {
  const { lang, setLang, t } = useI18n();
  const otherLang = lang === "ar" ? "en" : "ar";

  return (
    <button
      type="button"
      lang={otherLang}
      onClick={() => setLang(otherLang)}
      aria-label={t("nav.otherLang")}
      className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-full border border-line bg-white text-ink text-xs font-semibold px-2.5 md:px-3.5 cursor-pointer"
    >
      <span aria-hidden="true" className="md:hidden">{otherLang === "en" ? "EN" : "ع"}</span>
      <span className="hidden md:inline">{t("nav.otherLang")}</span>
    </button>
  );
}

export default LanguageButton;
