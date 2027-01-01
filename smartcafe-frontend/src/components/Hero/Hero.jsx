import Badge from "../ui/Badge";
import { useI18n } from "../../i18n";
import { useCafe } from "../../context/cafe";
function Hero({ leftDrinkImage, rightDrinkImage }) {
  const { t, itemName } = useI18n();
  const { cafe } = useCafe();
  return (
    <div className="container mt-1 mb-5">
      <div className="relative rounded-[28px] bg-brand px-6 py-4 sm:px-8 sm:py-5 md:px-10 md:py-5 overflow-hidden">
        <div className="max-w-xl relative z-10">
          <Badge variant="dark" className="text-[10px] tracking-[0.14em] uppercase px-3 py-1 mb-2.5">
            {t("hero.badge")}
          </Badge>
          <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-extrabold leading-[1.02] rtl:leading-snug tracking-tight text-ink uppercase mb-2">
            {cafe ? itemName(cafe) : t("hero.title")}<span className="text-coral">.</span>
          </h1>
          <p className="text-xs sm:text-sm text-ink/80 max-w-md leading-relaxed">
            {t("hero.text")}
          </p>
        </div>
        {rightDrinkImage && (
          <img src={rightDrinkImage} alt={t("hero.altBerry")} className="hidden md:block absolute -top-4 end-10 w-28 aspect-[4/5] object-cover rotate-6 rounded-2xl shadow-xl pointer-events-none" />
        )}
        {leftDrinkImage && (
          <img src={leftDrinkImage} alt={t("hero.altCoffee")} className="hidden md:block absolute -bottom-5 end-40 w-28 aspect-[4/5] object-cover -rotate-6 rounded-2xl shadow-xl pointer-events-none" />
        )}
      </div>
    </div>
  );
}
export default Hero;
