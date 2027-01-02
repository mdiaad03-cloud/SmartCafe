import { useOutletContext, useParams } from "react-router-dom";
import Hero from "../components/Hero/Hero";
import MenuSection from "../components/MenuSection/MenuSection";
import CartPanel from "../components/CartPanel/CartPanel";
import CartBottomBar from "../components/CartBottomBar/CartBottomBar";
import NamePopup from "../components/NamePopup/NamePopup";
import TableActions from "../components/TableActions/TableActions";
import MenuSkeleton from "../components/MenuSkeleton/MenuSkeleton";
import Section from "../components/ui/Section";
import { useTableMenu } from "../hooks/useTableMenu";
import { useCafe } from "../context/cafe";
import { resolveDrinkImage } from "../data/drinkImages";
import { useI18n } from "../i18n";

function MenuPage({
  session,
  onSaveSession,
  onClearSession,
  customerName,
  onSaveCustomerName,
  onCartCountChange,
  activeCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
}) {
  const { qrToken, slug } = useParams();
  const outlet = useOutletContext() || {};
  const { t } = useI18n();
  const { missing, closed } = useCafe();
  const {
    status,
    categories,
    menuItems,
    cartItems,
    errorMessage,
    namePopupOpen,
    setNamePopupOpen,
    sending,
    handleAddToCart,
    handleSaveName,
    handleUpdateQuantity,
    handleRemoveItem,
    handleSendOrder,
  } = useTableMenu({ qrToken, slug, session, onSaveSession, onClearSession, customerName, onSaveCustomerName, onCartCountChange });

  // /c/:slug only shows the menu, even with a table session.
  const table = slug ? null : session;
  const tableNumber = table ? table.tableNumber : null;
  const ready = status === "success";

  if (status === "not-found") {
    return <div className="container py-16 text-sm text-coral">{t("menu.qrNotFound")}</div>;
  }
  if (missing && !table && !qrToken) {
    return <div className="container py-16 text-center text-sm text-muted">{t(slug ? "menu.cafeNotFound" : "menu.noCafe")}</div>;
  }

  const [first, second] = menuItems;
  const cart = { tableNumber, cartItems, onSendOrder: handleSendOrder, onRemoveItem: handleRemoveItem, onUpdateQuantity: handleUpdateQuantity, sending };

  return (
    <div className={table ? "pb-24 lg:pb-0" : undefined}>
      <Hero leftDrinkImage={first && resolveDrinkImage(first)} rightDrinkImage={second && resolveDrinkImage(second)} />
      <div className={`container grid grid-cols-1 gap-8 items-start ${table ? "lg:grid-cols-[1fr_340px]" : ""}`}>
        <div className="min-w-0">
          {slug === "demo" && !closed && outlet.onStartDemo ? (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand bg-white px-4 py-3 shadow-sm">
              <p className="text-sm font-semibold text-ink">{t("demo.tryTableHint")}</p>
              <button
                type="button"
                onClick={outlet.onStartDemo}
                disabled={outlet.demoBusy}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-coral px-5 text-sm font-bold text-white cursor-pointer disabled:opacity-60"
              >
                {t(outlet.demoBusy ? "demo.opening" : "demo.tryTableBtn")}
              </button>
            </div>
          ) : (
            slug && !closed && <p className="mb-3 text-sm text-muted">{t("menu.readOnly")}</p>
          )}
          {ready && table && <TableActions sessionToken={table.sessionToken} className="mb-4" />}
          {ready ? (
            <MenuSection
              categories={categories}
              activeCategory={activeCategory}
              onSelectCategory={onSelectCategory}
              searchQuery={searchQuery}
              onSearchChange={onSearchChange}
              menuItems={menuItems}
              errorMessage={errorMessage}
              onAddToCart={closed ? null : handleAddToCart}
              readOnly={Boolean(slug)}
            />
          ) : status === "error" ? (
            <div role="alert" className="rounded-3xl bg-white border border-line p-10 text-center text-sm text-muted">
              <p>{errorMessage}</p>
              <button type="button" className="min-h-[44px] underline font-semibold text-ink cursor-pointer" onClick={() => window.location.reload()}>
                {t("common.retry")}
              </button>
            </div>
          ) : (
            <MenuSkeleton />
          )}
        </div>
        {ready && table && (
          <Section className="hidden lg:block">
            <CartPanel {...cart} />
          </Section>
        )}
      </div>
      {ready && table && <CartBottomBar {...cart} />}
      <NamePopup isOpen={namePopupOpen} onSave={handleSaveName} onClose={() => setNamePopupOpen(false)} />
    </div>
  );
}

export default MenuPage;
