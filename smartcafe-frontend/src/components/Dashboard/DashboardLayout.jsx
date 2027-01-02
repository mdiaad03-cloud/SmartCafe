import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ADMIN_ROLES, BOOKING_ROLES, fetchMe, getCafeStatus, getRole, getUserName, isSupport, leaveSupport, logout, STAFF_ROLES } from "../../services/authService";
import { getCafe } from "../../services/settingsService";
import { assetUrl } from "../../utils/assets";
import { useI18n } from "../../i18n";
import Banner, { isLocked } from "./Banner";
import ServiceStrip from "./ServiceStrip";
import { DashboardContext } from "./context";
import { useLiveOrders } from "./useLiveOrders";
import { rememberSound, soundReady, soundWanted, unlockSound, chime } from "./sound";
import { secondaryButton } from "./ui";

export const NAV_ITEMS = [
  { to: "/dashboard", key: "orders", roles: STAFF_ROLES },
  { to: "/dashboard/tables", key: "tables", roles: STAFF_ROLES },
  { to: "/dashboard/bookings", key: "bookings", roles: BOOKING_ROLES },
  { to: "/dashboard/menu", key: "menu", roles: ADMIN_ROLES },
  { to: "/dashboard/reports", key: "reports", roles: ADMIN_ROLES },
  { to: "/dashboard/staff", key: "staff", roles: ADMIN_ROLES },
  { to: "/dashboard/qr", key: "qr", roles: ADMIN_ROLES },
  { to: "/dashboard/settings", key: "settings", roles: STAFF_ROLES },
];

// Browsers block audio until the user touches the page, so sound starts with a button
// and, once chosen, resumes on the first tap after a reload.
function SoundButton() {
  const { t } = useI18n();
  const [on, setOn] = useState(() => soundWanted() && soundReady());

  useEffect(() => {
    if (!soundWanted() || soundReady()) return undefined;
    const resume = () => unlockSound().then((ok) => ok && setOn(true));
    window.addEventListener("pointerdown", resume, { once: true });
    return () => window.removeEventListener("pointerdown", resume);
  }, []);

  async function toggle(event) {
    event.stopPropagation();
    if (on) {
      rememberSound(false);
      setOn(false);
      return;
    }
    rememberSound(true);
    const ok = await unlockSound();
    setOn(ok);
    if (ok) chime();
  }

  // The first-tap listener must not undo a tap on this button.
  return (
    <button
      type="button"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={toggle}
      className={on ? secondaryButton : `${secondaryButton} !bg-brand !border-brand`}
    >
      {t(on ? "own.sound.off" : "own.sound.on")}
    </button>
  );
}

function DashboardLayout() {
  const navigate = useNavigate();
  const { t, lang } = useI18n();
  const role = getRole();
  const support = isSupport();
  const userName = getUserName();
  const [status, setStatus] = useState(getCafeStatus);
  const [cafe, setCafe] = useState(null);
  const live = useLiveOrders();
  const tabs = useRef(null);
  const { pathname } = useLocation();

  // On a phone the tabs scroll sideways, so the current one is brought into view.
  useEffect(() => {
    tabs.current?.querySelector("[aria-current='page']")?.scrollIntoView?.({ inline: "center", block: "nearest" });
  }, [pathname, lang]);

  const reloadCafe = useCallback(async () => {
    const [me, info] = await Promise.allSettled([fetchMe(), getCafe()]);
    if (me.status === "fulfilled" && me.value?.cafe) setStatus(me.value.cafe);
    if (info.status === "fulfilled" && info.value) setCafe(info.value);
  }, []);

  useEffect(() => {
    reloadCafe();
  }, [reloadCafe]);

  const value = useMemo(
    () => ({ cafe, status, orders: live.orders, loading: live.loading, failed: live.failed, updateOrder: live.updateOrder, reloadCafe }),
    [cafe, status, live.orders, live.loading, live.failed, live.updateOrder, reloadCafe]
  );

  const locked = !support && isLocked(status, role, pathname);
  const brand = cafe || status;
  const cafeName = brand ? (lang === "ar" ? brand.nameAr || brand.name : brand.name || brand.nameAr) : t("own.brand");

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  function handleLeaveSupport() {
    leaveSupport();
    navigate("/super", { replace: true });
  }

  return (
    <div className="print:bg-white">
      <div className="print:hidden border-b border-line">
        {/* Inside the header block, so the phone layout rules in index.css still match the row below. */}
        {support && (
          <div role="status" className="bg-ink text-white">
            {/* On a phone the language button floats over the end of this bar. */}
            <div className="container max-md:!px-4 max-md:!pe-20 flex flex-wrap items-center justify-between gap-2 py-2.5">
              <p className="min-w-0 text-sm font-semibold break-words">{t("own.support.bar", { cafe: cafeName })}</p>
              <button type="button" onClick={handleLeaveSupport} className={secondaryButton}>
                {t("own.support.back")}
              </button>
            </div>
          </div>
        )}
        <div className={`container max-md:!px-4 flex flex-wrap items-center justify-between gap-2 pb-2.5 ${support ? "md:pt-2.5" : ""}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            {cafe?.logo ? (
              <img src={assetUrl(cafe.logo)} alt="" className="w-11 h-11 rounded-xl object-cover bg-white border border-line" />
            ) : (
              <span aria-hidden="true" className="w-11 h-11 rounded-xl bg-coral text-white font-display text-lg font-extrabold flex items-center justify-center">
                {cafeName.trim().charAt(0)}
              </span>
            )}
            <div className="min-w-0">
              <p className="font-display font-extrabold text-ink truncate"><bdi>{cafeName}</bdi></p>
              <p className="text-[11px] text-muted">
                {userName && <><bdi>{userName}</bdi> · </>}
                {t(support ? "own.support.role" : `own.role.${role}`)}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {role === "SUPER_ADMIN" && (
              <Link to="/super" className={secondaryButton}>{t("own.nav.platform")}</Link>
            )}
            <SoundButton />
            <button type="button" onClick={handleLogout} className={secondaryButton}>
              {t("own.nav.logout")}
            </button>
          </div>
        </div>
      </div>

      {/* Fixed at the bottom on phones, within thumb reach. */}
      <nav
        aria-label={t("own.nav.label")}
        className="print:hidden z-40 max-md:fixed max-md:bottom-0 max-md:inset-x-0 max-md:border-t md:sticky md:top-0 md:border-b border-line bg-white"
      >
        <ul ref={tabs} className="container max-md:!px-2 flex gap-1 overflow-x-auto py-1.5">
          {NAV_ITEMS.filter((item) => item.roles.includes(role)).map((item) => (
            <li key={item.key} className="shrink-0">
              <NavLink
                to={item.to}
                end={item.to === "/dashboard"}
                className={({ isActive }) =>
                  `inline-flex items-center min-h-[44px] rounded-full px-4 text-sm font-semibold whitespace-nowrap ${isActive ? "bg-ink text-white" : "text-ink hover:bg-cream"}`
                }
              >
                {t(`own.nav.${item.key}`)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="container max-md:!px-4 pt-4 pb-28 md:pb-10 print:p-0">
        <div className="print:hidden">
          <Banner status={status} locked={locked} />
          <ServiceStrip requests={live.requests} ringing={live.ringing} onSilence={live.silence} onDone={live.removeRequest} />
        </div>
        <DashboardContext.Provider value={value}>
          {!locked && <Outlet />}
        </DashboardContext.Provider>
      </div>
    </div>
  );
}

export default DashboardLayout;
