import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ErrorNote, Modal, primaryButton, secondaryButton, TextField } from "../Dashboard/ui";
import { errorKey } from "../Dashboard/errors";
import { getEmail, getUserName, logout, updateProfile } from "../../services/authService";
import { autoDir } from "../../utils/dir";
import { useI18n } from "../../i18n";
import { LetterAvatar } from "./parts";

function NameDialog({ name, onClose, onSaved }) {
  const { t } = useI18n();
  const [value, setValue] = useState(name);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const next = value.trim();
    if (!next) {
      setError("own.signup.errOwner");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateProfile(next);
      onSaved();
    } catch (err) {
      setError(errorKey(err, "own.super.actionError"));
      setSaving(false);
    }
  }

  return (
    <Modal title={t("own.super.editName")} onClose={() => !saving && onClose()}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <TextField label={t("own.signup.owner")} value={value} dir={autoDir(value)} maxLength={80} autoComplete="name" onChange={(e) => setValue(e.target.value)} />
        <ErrorNote>{error && t(error)}</ErrorNote>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving} className={secondaryButton}>{t("own.cancelBtn")}</button>
          <button type="submit" disabled={saving} className={primaryButton}>{t(saving ? "own.saving" : "own.save")}</button>
        </div>
      </form>
    </Modal>
  );
}

function PlatformHeader() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const [name, setName] = useState(getUserName);
  const [editing, setEditing] = useState(false);
  const email = getEmail() || "";
  const hello = name ? t("own.super.hello", { name }) : t("own.super.helloNoName");

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="mb-8 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b border-line pb-5">
      <div className="flex min-w-0 items-center gap-3">
        <LetterAvatar text={name || email || hello} className="bg-ink text-white" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2">
            <p className="font-display text-lg font-extrabold text-ink break-words">{hello}</p>
            {name ? (
              <button
                type="button"
                onClick={() => setEditing(true)}
                aria-label={t("own.super.editName")}
                className="-my-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-white hover:text-ink cursor-pointer"
              >
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              </button>
            ) : (
              <button type="button" onClick={() => setEditing(true)} className="-my-2 inline-flex min-h-[44px] min-w-[44px] items-center text-xs font-bold text-ink underline cursor-pointer">
                {t("own.super.writeName")}
              </button>
            )}
          </div>
          <p className="text-xs text-muted break-all">
            {t("own.role.SUPER_ADMIN")}
            {email && <> · <bdi dir="ltr">{email}</bdi></>}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link to="/dashboard" className={secondaryButton}>{t("own.super.demoCafe")}</Link>
        <button type="button" onClick={handleLogout} className={secondaryButton}>{t("own.nav.logout")}</button>
      </div>
      {editing && (
        <NameDialog
          name={name}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setName(getUserName());
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}

export default PlatformHeader;
