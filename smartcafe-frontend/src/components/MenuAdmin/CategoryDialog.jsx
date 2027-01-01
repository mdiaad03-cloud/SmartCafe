import { useState } from "react";
import Modal from "./Modal";
import NameFields from "./NameFields";
import DialogActions from "./DialogActions";
import { initialNames, namesPayload } from "./fields";
import { useSave } from "./useSave";
import { addCategory, updateCategory } from "../../services/menuAdminService";
import { useI18n } from "../../i18n";

function CategoryDialog({ category, onClose, onSaved }) {
  const { t, errorText } = useI18n();
  const [names, setNames] = useState(() => initialNames(category));
  const { saving, error, setError, save } = useSave(onSaved);

  function handleSubmit(event) {
    event.preventDefault();
    const payload = namesPayload(names);

    if (!payload) {
      setError({ key: "admin.errName" });
      return;
    }

    save(() => (category ? updateCategory(category.id, payload) : addCategory(payload)));
  }

  return (
    <Modal title={t(category ? "admin.editCategory" : "admin.newCategory")} onClose={() => !saving && onClose()}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <NameFields names={names} onChange={setNames} />
        {error && (
          <p role="alert" className="text-xs text-coral">
            {errorText(error.raw, error.key)}
          </p>
        )}
        <DialogActions saving={saving} onCancel={onClose} />
      </form>
    </Modal>
  );
}

export default CategoryDialog;
