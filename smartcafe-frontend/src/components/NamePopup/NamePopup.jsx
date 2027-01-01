import { useEffect, useRef, useState } from "react";
import Button from "../ui/Button";
import { useI18n } from "../../i18n";
import { autoDir } from "../../utils/dir";
function NamePopup({ isOpen, onSave, onClose }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const inputRef = useRef(null);
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);
  if (!isOpen) {
    return null;
  }
  function handleSubmit(event) {
    event.preventDefault();
    if (!name.trim()) {
      return;
    }
    onSave(name.trim());
    setName("");
  }
  return (
    <div className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm rounded-[28px] bg-white border border-line p-6 shadow-xl">
        <h3 className="font-display text-xl font-extrabold text-ink mb-1">{t("name.title")}</h3>
        <p className="text-xs text-muted mb-4">{t("name.hint")}</p>
        <input
          ref={inputRef}
          type="text"
          value={name}
          dir={autoDir(name)}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("name.placeholder")}
          maxLength={40}
          className="w-full min-h-[44px] rounded-2xl border border-line bg-cream px-4 py-2.5 text-sm text-ink outline-none focus:border-ink mb-4"
        />
        <div className="flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="min-h-[44px] text-xs font-medium text-muted px-3 py-2 cursor-pointer">
            {t("common.cancel")}
          </button>
          <Button type="submit" variant="primary" className="min-h-[44px] px-5 py-2.5 text-xs">
            {t("name.save")}
          </Button>
        </div>
      </form>
    </div>
  );
}
export default NamePopup;
