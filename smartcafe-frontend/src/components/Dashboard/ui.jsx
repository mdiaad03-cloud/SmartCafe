import { useState } from "react";
import Modal from "../MenuAdmin/Modal";
import { inputClass, secondaryButton } from "../MenuAdmin/fields";
import { useI18n } from "../../i18n";
import { supportLink } from "./format";

export { Modal, inputClass, secondaryButton };

export const primaryButton =
  "inline-flex items-center justify-center min-h-[44px] rounded-full bg-coral text-white text-sm font-semibold px-5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";

export const darkButton =
  "inline-flex items-center justify-center min-h-[44px] rounded-full bg-ink text-white text-sm font-semibold px-5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";

export const cardClass = "rounded-[24px] bg-white border border-line p-4 sm:p-5";

export function PageHead({ title, subtitle, children }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-extrabold text-ink">{title}</h1>
        {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function ErrorNote({ children }) {
  return children ? (
    <p role="alert" className="mb-3 rounded-xl bg-pink px-3 py-2 text-sm text-ink">
      {children}
    </p>
  ) : null;
}

export function ConfirmDialog({ title, text, confirmLabel, busy = false, error, onConfirm, onClose }) {
  const { t } = useI18n();

  return (
    <Modal title={title} onClose={() => !busy && onClose()}>
      {text && <p className="text-sm text-ink mb-4">{text}</p>}
      <ErrorNote>{error}</ErrorNote>
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} disabled={busy} className={secondaryButton}>
          {t("own.cancelBtn")}
        </button>
        <button type="button" onClick={onConfirm} disabled={busy} className={primaryButton}>
          {confirmLabel || t("own.confirm")}
        </button>
      </div>
    </Modal>
  );
}

export function TextField({ label, className = "", help, ...props }) {
  return (
    <label className={`block text-xs font-semibold text-ink ${className}`}>
      {label}
      <input {...props} className={`${inputClass} mt-1 font-normal`} />
      {help && <span className="block mt-1 text-[11px] font-normal text-muted">{help}</span>}
    </label>
  );
}

export function PasswordField({ label, help, ...props }) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  const id = props.id;

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-ink mb-1">
        {label}
      </label>
      <div className="flex gap-2">
        <input {...props} type={shown ? "text" : "password"} dir="ltr" className={`${inputClass} rtl:text-right`} />
        <button
          type="button"
          onClick={() => setShown(!shown)}
          aria-pressed={shown}
          aria-label={t(shown ? "own.auth.hidePassword" : "own.auth.showPassword")}
          className={`${secondaryButton} shrink-0 min-w-[64px]`}
        >
          {t(shown ? "own.auth.hide" : "own.auth.show")}
        </button>
      </div>
      {help && <p className="mt-1 text-[11px] text-muted">{help}</p>}
    </div>
  );
}

// Shown when the plan does not include a page (403 "upgrade your plan").
export function UpgradeCard({ cafeName = "" }) {
  const { t } = useI18n();
  const link = supportLink(t("own.upgrade.message", { cafe: cafeName }));

  return (
    <div className="rounded-[24px] bg-ink text-white p-6 max-w-xl">
      <h2 className="font-display text-xl font-extrabold">{t("own.upgrade.title")}</h2>
      <p className="mt-2 text-sm text-white/80">{t("own.upgrade.text")}</p>
      {link && (
        <a href={link} target="_blank" rel="noreferrer" className={`${primaryButton} mt-4 !bg-brand !text-ink`}>
          {t("own.upgrade.cta")}
        </a>
      )}
    </div>
  );
}
