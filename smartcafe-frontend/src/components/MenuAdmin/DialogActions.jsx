import Button from "../ui/Button";
import { useI18n } from "../../i18n";
import { secondaryButton } from "./fields";

function DialogActions({ saving, disabled = false, onCancel }) {
  const { t } = useI18n();

  return (
    <div className="flex items-center justify-end gap-2 pt-2">
      <button type="button" onClick={onCancel} disabled={saving} className={secondaryButton}>
        {t("common.cancel")}
      </button>
      <Button type="submit" disabled={saving || disabled} className="min-h-[44px] disabled:opacity-60">
        {saving ? t("admin.saving") : t("admin.save")}
      </Button>
    </div>
  );
}

export default DialogActions;
