import { Link, NavLink } from "react-router-dom";
import { useI18n } from "../../i18n";

const linkClass = ({ isActive }) =>
  `inline-flex items-center min-h-[44px] px-3 ${
    isActive ? "text-ink border-b-2 border-coral" : "text-muted hover:text-ink transition"
  }`;

function Navbar({ tableNumber, cartCount = 0, onScanClick }) {
  const { lang, setLang, t } = useI18n();
  const otherLang = lang === "ar" ? "en" : "ar";

  return (
    <header className="bg-cream py-2.5">
      {/* Below md everything here has to fit one 360px row. */}
      <div className="container max-md:!px-4 flex md:flex-wrap items-center justify-between gap-1.5 md:gap-2">
        <div className="flex items-center gap-4 md:gap-6">
          <Link to="/" aria-label="smartcafe" className="inline-flex items-center justify-center gap-2.5 min-h-[44px] min-w-[44px]">
            <span className="w-9 h-9 rounded-xl bg-coral flex items-center justify-center text-white">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
                <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
                <line x1="6" y1="2" x2="6" y2="4" />
                <line x1="10" y1="2" x2="10" y2="4" />
                <line x1="14" y1="2" x2="14" y2="4" />
              </svg>
            </span>
            <span className="hidden md:inline font-display text-xl font-extrabold tracking-tight text-ink">
              smart<span className="text-coral">cafe</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-2 text-sm font-medium">
            <NavLink to="/" end className={linkClass}>{t("nav.menu")}</NavLink>
            <NavLink to="/booking" className={linkClass}>{t("nav.bookTable")}</NavLink>
            <NavLink to="/dashboard" className={linkClass}>{t("nav.dashboard")}</NavLink>
          </nav>
        </div>

        <div className="flex md:flex-wrap items-center justify-end gap-1.5 md:gap-2 whitespace-nowrap">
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
          {onScanClick && (
            <button
              type="button"
              onClick={onScanClick}
              className="inline-flex items-center min-h-[44px] rounded-full border border-line bg-white text-ink text-xs font-semibold px-2.5 md:px-3.5 cursor-pointer"
            >
              {t("nav.scan")}
            </button>
          )}
          <div className={`${tableNumber ? "inline-flex" : "hidden md:inline-flex"} items-center gap-1.5 md:gap-2 min-h-[44px] rounded-full bg-ink text-white text-xs font-medium px-2.5 md:px-3.5`}>
            <span className="w-2 h-2 rounded-full bg-live" />
            {tableNumber ? (
              <span>
                {t("order.table", { n: tableNumber })}
                <span className="hidden md:inline"> {t("nav.live")}</span>
              </span>
            ) : (
              <span>{t("nav.noTable")}</span>
            )}
          </div>

          <div className="inline-flex items-center justify-center gap-1.5 md:gap-2 min-h-[44px] min-w-[44px] rounded-full bg-ink text-white text-xs font-medium px-2.5 md:px-3.5">
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
              <path d="M3 6h18" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
            <span aria-hidden="true" className="md:hidden">{cartCount}</span>
            <span className="sr-only md:not-sr-only">{t("nav.tableOrder", { n: cartCount })}</span>
          </div>
        </div>
      </div>

      <nav className="container flex md:hidden items-center gap-1 text-xs font-semibold pt-1">
        <NavLink to="/" end className={linkClass}>{t("nav.menu")}</NavLink>
        <NavLink to="/booking" className={linkClass}>{t("nav.book")}</NavLink>
        <NavLink to="/dashboard" className={linkClass}>{t("nav.dashboard")}</NavLink>
      </nav>
    </header>
  );
}

export default Navbar;