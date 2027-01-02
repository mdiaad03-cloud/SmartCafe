import { Link, Outlet, useLocation } from "react-router-dom";
import BrandMark from "../components/BrandMark/BrandMark";
import LanguageButton from "../components/LanguageButton/LanguageButton";
import { useI18n } from "../i18n";
import { isStaffPath, readStoredSession } from "../utils/guestSession";

const pill = "inline-flex items-center justify-center min-h-[44px] rounded-full text-xs font-semibold px-3 md:px-4 whitespace-nowrap";

// Marketing, login and platform pages, and the staff dashboard. No guest cart or table here.
function SiteLayout() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const staff = isStaffPath(pathname);
  // The dashboard has the cafe's own header, so on a phone only the language button is kept beside it.
  const dashboard = staff && pathname.startsWith("/dashboard");
  const home = !staff ? "/" : dashboard ? "/dashboard" : "/super";
  const hasTable = !staff && Boolean(readStoredSession());

  return (
    <div className={`min-h-screen flex flex-col bg-cream ${dashboard ? "dashboard-shell relative" : ""}`}>
      <header className={`bg-cream py-2.5 print:hidden ${dashboard ? "max-md:absolute max-md:top-0 max-md:end-0 max-md:z-10 max-md:bg-transparent" : ""}`}>
        <div className="container max-md:!px-4 flex items-center justify-between gap-2">
          <Link to={home} aria-label={t(staff ? "site.dashboard" : "site.home")} className={`${dashboard ? "max-md:hidden" : "inline-flex"} md:inline-flex items-center justify-center gap-2.5 min-h-[44px] min-w-[44px]`}>
            <BrandMark />
            <span dir="ltr" className="hidden sm:inline font-display text-xl font-extrabold tracking-tight text-ink">
              smart<span className="text-coral">cafe</span>
            </span>
          </Link>
          <div className="flex items-center gap-1.5 md:gap-2 ms-auto">
            <LanguageButton />
            {!staff && (
              <>
                <Link to="/login" className={`${pill} border border-line bg-white text-ink`}>{t("site.signIn")}</Link>
                <Link to="/signup" className={`${pill} bg-coral text-white`}>{t("site.signUp")}</Link>
              </>
            )}
          </div>
        </div>
      </header>
      {hasTable && (
        <div className="container mb-2">
          <Link to="/menu" className="flex items-center justify-center min-h-[44px] rounded-2xl bg-ink text-white text-sm font-semibold px-4">
            {t("site.backToTable")}
          </Link>
        </div>
      )}
      <main className="flex-1">
        <Outlet />
      </main>
      {!staff && (
        <footer className="border-t border-line mt-16 py-4 print:hidden">
          <div className="container flex items-center justify-center gap-6 text-xs text-muted">
            <Link to="/privacy" className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] underline">{t("footer.privacy")}</Link>
            <Link to="/terms" className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] underline">{t("footer.terms")}</Link>
          </div>
        </footer>
      )}
    </div>
  );
}

export default SiteLayout;
