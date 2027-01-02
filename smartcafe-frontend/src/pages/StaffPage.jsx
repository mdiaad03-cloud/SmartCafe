import { useCallback, useEffect, useState } from "react";
import { useDashboard } from "../components/Dashboard/context";
import { errorKey, needsUpgrade } from "../components/Dashboard/errors";
import { cardClass, ConfirmDialog, ErrorNote, inputClass, Modal, PageHead, PasswordField, primaryButton, secondaryButton, TextField, UpgradeCard } from "../components/Dashboard/ui";
import { createStaff, getStaff, updateStaff } from "../services/staffService";
import { getEmail } from "../services/authService";
import { autoDir } from "../utils/dir";
import { useI18n } from "../i18n";

const ROLES = ["ADMIN", "CASHIER", "BARISTA"];
const validPassword = (value) => value.length >= 8 && value.length <= 72;

const toUpdate = (person, patch) => ({ name: person.name, role: person.role, active: person.active, ...patch });

// mode: "add" | "edit" | "reset"
function StaffDialog({ mode, person, self, onClose, onSaved }) {
  const { t } = useI18n();
  const [form, setForm] = useState({ name: person?.name || "", email: "", password: "", role: person?.role || "BARISTA" });
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  function problem() {
    if (mode === "reset") return validPassword(form.password) ? null : "own.staff.passwordShort";
    if (mode === "edit") return form.name.trim() ? null : "own.staff.invalid";
    return form.name.trim() && /^\S+@\S+\.\S+$/.test(form.email.trim()) && validPassword(form.password) ? null : "own.staff.invalid";
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const invalid = problem();
    if (invalid) {
      setError(invalid);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (mode === "add") await createStaff({ ...form, name: form.name.trim(), email: form.email.trim() });
      else if (mode === "edit") await updateStaff(person.id, toUpdate(person, { name: form.name.trim(), role: form.role }));
      else await updateStaff(person.id, toUpdate(person, { password: form.password }));
      onSaved();
    } catch (err) {
      setError(errorKey(err));
      setSaving(false);
    }
  }

  const title =
    mode === "add" ? t("own.staff.addTitle") : t(mode === "edit" ? "own.staff.editTitle" : "own.staff.resetTitle", { name: person.name });

  return (
    <Modal title={title} onClose={() => !saving && onClose()}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {mode !== "reset" && <TextField label={t("own.staff.name")} value={form.name} dir={autoDir(form.name)} maxLength={80} onChange={set("name")} />}
        {mode === "add" && <TextField label={t("own.staff.email")} type="email" dir="ltr" autoComplete="off" value={form.email} onChange={set("email")} />}
        {mode !== "edit" && (
          <PasswordField
            id="staff-password"
            label={t(mode === "add" ? "own.staff.password" : "own.staff.newPassword")}
            help={mode === "reset" ? t("own.staff.resetHelp") : t("own.signup.passwordHelp")}
            autoComplete="new-password"
            maxLength={72}
            value={form.password}
            onChange={set("password")}
          />
        )}
        {mode !== "reset" && !self && (
          <label className="block text-xs font-semibold text-ink">
            {t("own.staff.role")}
            <select value={form.role} onChange={set("role")} className={`${inputClass} mt-1 font-normal`}>
              {ROLES.map((role) => (
                <option key={role} value={role}>{t(`own.role.${role}`)}</option>
              ))}
            </select>
            <span className="block mt-1 text-[11px] font-normal text-muted">{t(`own.roleHelp.${form.role}`)}</span>
          </label>
        )}
        <ErrorNote>{error && t(error)}</ErrorNote>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={secondaryButton}>{t("own.cancelBtn")}</button>
          <button type="submit" disabled={saving} className={primaryButton}>{t(saving ? "own.saving" : "own.save")}</button>
        </div>
      </form>
    </Modal>
  );
}

function StaffPage() {
  const { t } = useI18n();
  const { cafe } = useDashboard();
  const [staff, setStaff] = useState([]);
  const [status, setStatus] = useState("loading");
  const [dialog, setDialog] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const email = getEmail();

  const load = useCallback(async (signal) => {
    try {
      setStaff(await getStaff(signal));
      setStatus("ready");
    } catch (err) {
      if (!signal?.aborted) setStatus(needsUpgrade(err) ? "upgrade" : "error");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  function done() {
    setDialog(null);
    load();
  }

  async function setActive(person, active) {
    setBusy(true);
    setError(null);
    try {
      await updateStaff(person.id, toUpdate(person, { active }));
      done();
    } catch (err) {
      setError(errorKey(err));
    } finally {
      setBusy(false);
    }
  }

  if (status === "upgrade") {
    return (
      <div>
        <PageHead title={t("own.staff.title")} />
        <UpgradeCard cafeName={cafe?.name} />
      </div>
    );
  }

  return (
    <div>
      <PageHead title={t("own.staff.title")} subtitle={t("own.staff.subtitle")}>
        <button type="button" onClick={() => setDialog({ mode: "add" })} className={primaryButton}>{t("own.staff.add")}</button>
      </PageHead>
      <ErrorNote>{!dialog && error ? t(error) : status === "error" && t("own.staff.loadError")}</ErrorNote>
      {status === "loading" && <p className="text-sm text-muted">{t("own.loading")}</p>}
      {status === "ready" && staff.length === 0 && <p className="text-sm text-muted">{t("own.staff.empty")}</p>}

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr] lg:items-start">
        <ul className="grid gap-3">
          {staff.map((person) => {
            const self = person.email === email;
            return (
              <li key={person.id} className={`${cardClass} ${person.active ? "" : "opacity-70"}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-ink break-words">
                      <bdi>{person.name}</bdi>
                      {self && <span className="ms-2 rounded-full bg-sand px-2 py-0.5 text-[11px]">{t("own.staff.you")}</span>}
                    </p>
                    <p className="text-xs text-muted break-all"><bdi dir="ltr">{person.email}</bdi></p>
                  </div>
                  <div className="flex gap-1.5">
                    <span className="rounded-full bg-lavender px-2.5 py-1 text-[11px] font-semibold text-ink">{t(`own.role.${person.role}`)}</span>
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold text-ink ${person.active ? "bg-mint" : "bg-line"}`}>
                      {t(person.active ? "own.staff.active" : "own.staff.inactive")}
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setDialog({ mode: "edit", person })} aria-label={t("own.staff.editName", { name: person.name })} className={secondaryButton}>
                    {t("own.edit")}
                  </button>
                  <button type="button" onClick={() => setDialog({ mode: "reset", person })} aria-label={t("own.staff.resetName", { name: person.name })} className={secondaryButton}>
                    {t("own.staff.reset")}
                  </button>
                  {!self &&
                    (person.active ? (
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          setDialog({ mode: "deactivate", person });
                        }}
                        aria-label={t("own.staff.deactivateName", { name: person.name })}
                        className={`${secondaryButton} !text-coral`}
                      >
                        {t("own.staff.deactivate")}
                      </button>
                    ) : (
                      <button type="button" disabled={busy} onClick={() => setActive(person, true)} aria-label={t("own.staff.activateName", { name: person.name })} className={secondaryButton}>
                        {t("own.staff.activate")}
                      </button>
                    ))}
                </div>
              </li>
            );
          })}
        </ul>
        <aside className={`${cardClass} !bg-sand`}>
          <h2 className="font-display font-extrabold text-ink mb-2">{t("own.staff.roles")}</h2>
          <dl className="space-y-2 text-sm">
            {ROLES.map((role) => (
              <div key={role}>
                <dt className="font-bold text-ink">{t(`own.role.${role}`)}</dt>
                <dd className="text-muted">{t(`own.roleHelp.${role}`)}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>

      {dialog?.mode === "deactivate" && (
        <ConfirmDialog
          title={t("own.staff.deactivateName", { name: dialog.person.name })}
          text={t("own.staff.deactivateConfirm", { name: dialog.person.name })}
          confirmLabel={t("own.staff.deactivate")}
          busy={busy}
          error={error && t(error)}
          onClose={() => setDialog(null)}
          onConfirm={() => setActive(dialog.person, false)}
        />
      )}
      {dialog && dialog.mode !== "deactivate" && (
        <StaffDialog mode={dialog.mode} person={dialog.person} self={dialog.person?.email === email} onClose={() => setDialog(null)} onSaved={done} />
      )}
    </div>
  );
}

export default StaffPage;
