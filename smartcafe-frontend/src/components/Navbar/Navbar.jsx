import { Link, NavLink, useLocation } from "react-router-dom";
import { useI18n } from "../../i18n";
import { useCafe } from "../../context/cafe";
import { assetUrl } from "../../utils/assets";
import { getCafeSlug } from "../../utils/guestSession";
import BrandMark from "../BrandMark/BrandMark";
import LanguageButton from "../LanguageButton/LanguageButton";

const linkClass = ({ isActive }) =>
  `inline-flex items-center justify-center min-h-[44px] min-w-[44px] px-3 ${
    isActive ? "text-ink border-b-2 border-coral" : "text-muted hover:text-ink transition"
  }`;

function Navbar({ tableNumber, cartCount = 0, onScanClick }) {
  const { t, itemName } = useI18n();
  const { cafe } = useCafe();
  const { pathname } = useLocation();
  const isDemoPreview = /^\/c\/demo(\/|$)/.test(pathname);
  const name = cafe ? itemName(cafe) : "";
  const slug = cafe?.slug || getCafeSlug();
  const bookingPath = slug ? `/c/${slug}/booking` : "/booking";

  const links = (
    <>
      <NavLink to={isDemoPreview ? "/c/demo" : "/menu"} className={linkClass}>{t("nav.menu")}</NavLink>
      <NavLink to={bookingPath} className={linkClass}>
        <span className="md:hidden">{t("nav.book")}</span>
        <span className="hidden md:inline">{t("nav.bookTable")}</span>
      </NavLink>
      {tableNumber ? <NavLink to="/bill" className={linkClass}>{t("nav.bill")}</NavLink> : null}
    </>
  );

  return (
    <header className="bg-cream py-2.5">
      {/* Below md everything here has to fit one 360px row. */}
      <div className="container max-md:!px-4 flex md:flex-wrap items-center justify-between gap-1.5 md:gap-2">
        <div className="flex items-center gap-4 md:gap-6">
          <Link to={isDemoPreview ? "/" : "/menu"} aria-label={name || t("nav.menu")} className="inline-flex items-center justify-center gap-2.5 min-h-[44px] min-w-[44px]">
            <BrandMark logo={assetUrl(cafe?.logo)} />
            {name && (
              <span className="hidden md:inline font-display text-xl font-extrabold tracking-tight text-ink max-w-56 xl:max-w-md truncate">
                {name}
              </span>
            )}
          </Link>

          <nav className="hidden md:flex items-center gap-2 text-sm font-medium">{links}</nav>
        </div>

        <div className="flex md:flex-wrap items-center justify-end gap-1.5 md:gap-2 whitespace-nowrap">
          <LanguageButton />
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
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
              <path d="M3 6h18" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
            <span aria-hidden="true" className="md:hidden">{cartCount}</span>
            <span className="sr-only md:not-sr-only">{t("nav.tableOrder", { n: cartCount })}</span>
          </div>
        </div>
      </div>

      <nav className="container flex md:hidden items-center gap-1 text-xs font-semibold pt-1">{links}</nav>
    </header>
  );
}

export default Navbar;
