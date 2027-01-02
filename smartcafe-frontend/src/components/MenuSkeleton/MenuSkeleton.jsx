import { useI18n } from "../../i18n";

function MenuSkeleton() {
  const { t } = useI18n();
  return (
    <div role="status">
      <span className="sr-only">{t("menu.loading")}</span>
      <div aria-hidden="true" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 motion-safe:animate-pulse">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i}>
            <div className="h-52 rounded-[24px] bg-line" />
            <div className="mt-3 h-4 w-2/3 rounded-full bg-line" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default MenuSkeleton;
