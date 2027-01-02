import { useI18n } from "../../i18n";
import { inputClass } from "./fields";
import { autoDir } from "../../utils/dir";

function NameFields({ names, onChange }) {
  const { t } = useI18n();

  return (
    <>
      <label className="block text-xs font-semibold text-ink">
        {t("admin.nameAr")}
        <input
          dir={autoDir(names.nameAr)}
          maxLength={80}
          value={names.nameAr}
          onChange={(e) => onChange({ ...names, nameAr: e.target.value })}
          className={`${inputClass} mt-1 font-normal`}
        />
      </label>
      <label className="block text-xs font-semibold text-ink">
        {t("admin.nameEn")}
        <input
          dir={autoDir(names.nameEn)}
          maxLength={80}
          value={names.nameEn}
          onChange={(e) => onChange({ ...names, nameEn: e.target.value })}
          className={`${inputClass} mt-1 font-normal`}
        />
      </label>
    </>
  );
}

export default NameFields;
