import { useParams } from "react-router-dom";
import Hero from "../components/Hero/Hero";
import MenuSection from "../components/MenuSection/MenuSection";
import CartPanel from "../components/CartPanel/CartPanel";
import CartBottomBar from "../components/CartBottomBar/CartBottomBar";
import NamePopup from "../components/NamePopup/NamePopup";
import Section from "../components/ui/Section";
import { useTableMenu } from "../hooks/useTableMenu";
import { getDrinkImage } from "../data/drinkImages";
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
  const { qrToken } = useParams();
  const { t } = useI18n();
  const tableNumber = session ? session.tableNumber : null;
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
    handleRemoveItem,
    handleSendOrder,
  } = useTableMenu({ qrToken, session, onSaveSession, onClearSession, customerName, onSaveCustomerName, onCartCountChange });
  const ready = status === "success";
  if (status === "not-found") {
    return <div className="container py-16 text-sm text-coral">{t("menu.qrNotFound")}</div>;
  }
  return (
    <div className="pb-24 lg:pb-0">
      <Hero leftDrinkImage={getDrinkImage("V60 · Ethiopian Guji")} rightDrinkImage={getDrinkImage("Karkadeh Berry Cooler")} />
      <div className="container grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-8 items-start">
        <div>
          {!ready && (
            <div role="status" className="mb-3 text-sm text-muted">
              {status === "error" ? (
                <>{t("menu.previewOnly")}{" "}
                  <button className="underline" onClick={() => window.location.reload()}>{t("common.retry")}</button>
                </>
              ) : t("menu.checking")}
            </div>
          )}
        <MenuSection
          categories={categories}
          activeCategory={activeCategory}
          onSelectCategory={onSelectCategory}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          menuItems={menuItems}
          errorMessage={ready ? errorMessage : ""}
          onAddToCart={ready ? handleAddToCart : null}
        />
        </div>
        {ready && <Section className="hidden lg:block">
          <CartPanel tableNumber={tableNumber} cartItems={cartItems} onSendOrder={handleSendOrder} onRemoveItem={handleRemoveItem} sending={sending} />
        </Section>}
      </div>
      {ready && <CartBottomBar tableNumber={tableNumber} cartItems={cartItems} onSendOrder={handleSendOrder} onRemoveItem={handleRemoveItem} />}
      <NamePopup isOpen={namePopupOpen} onSave={handleSaveName} onClose={() => setNamePopupOpen(false)} />
    </div>
  );
}
export default MenuPage;
